// End-to-end smoke test against a running server (BASE) and its DB. Usage: BASE=http://localhost:3100 node scripts/smoke.mjs
import { PrismaClient } from '@prisma/client'
const BASE = process.env.BASE ?? 'http://localhost:3000'
const db = new PrismaClient()
let fails = 0
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!cond) fails++ }
const UA = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Safari/604.1' }

async function main() {
  const slug = 'smoke-test-product'
  await db.product.deleteMany({ where: { slug } })
  const cat = await db.category.findFirst({ where: { slug: 'fashion' } })
  const p = await db.product.create({
    data: { slug, title: 'Smoke Test Product', description: 'Test', marketplace: 'meesho', status: 'PUBLISHED', publishedAt: new Date(), price: 499, categoryId: cat?.id,
      images: { create: [{ url: 'https://picsum.photos/seed/pk/800/800', position: 0 }] }, links: { create: { marketplace: 'meesho', originalUrl: 'https://example.com/p', affiliateUrl: 'https://example.com/aff?ref=abc', isPrimary: true } } },
  })
  const before = { c: await db.clickEvent.count({ where: { productId: p.id } }), v: await db.pageView.count({ where: { productId: p.id } }) }

  for (const path of ['/', '/products', `/product/${slug}`, '/category/fashion', '/search?q=smoke', '/about', '/privacy', '/affiliate-disclosure', '/contact', '/collections', '/sitemap.xml', '/robots.txt', '/admin/login'])
    { const r = await fetch(BASE + path, { headers: UA }); ok(`GET ${path}`, r.status === 200, r.status) }
  ok('unpublished/unknown product 404', (await fetch(`${BASE}/product/does-not-exist`)).status === 404)
  const html = await (await fetch(`${BASE}/product/${slug}`, { headers: UA })).text()
  ok('product page has Buy button via /go', html.includes(`/go/${slug}`))
  ok('no fake discount shown', !/% off/.test(html))
  ok('affiliate disclosure on page', /commission/i.test(html))
  ok('admin redirects when logged out', (await fetch(`${BASE}/admin/products`, { redirect: 'manual' })).status >= 300)
  ok('admin CSV forbidden when logged out', (await fetch(`${BASE}/admin/analytics/export`)).status === 403)

  // page view beacon
  const t = await fetch(`${BASE}/api/track`, { method: 'POST', headers: { ...UA, 'content-type': 'application/json' }, body: JSON.stringify({ path: `/product/${slug}`, referrer: 'https://l.instagram.com/' }) })
  const vid = /pk_vid=([^;]+)/.exec(t.headers.get('set-cookie') ?? '')?.[1]
  ok('track sets visitor cookie', !!vid)
  const bot = await fetch(`${BASE}/api/track`, { method: 'POST', headers: { 'user-agent': 'Googlebot/2.1', 'content-type': 'application/json' }, body: JSON.stringify({ path: `/product/${slug}` }) })
  ok('bot not counted', bot.ok)

  // tracked redirect, twice quickly -> deduped to one click
  const go1 = await fetch(`${BASE}/go/${slug}`, { redirect: 'manual', headers: { ...UA, cookie: `pk_vid=${vid}`, referer: `${BASE}/product/${slug}` } })
  ok('/go redirects to exact affiliate URL', go1.status === 302 && go1.headers.get('location') === 'https://example.com/aff?ref=abc', go1.headers.get('location'))
  await fetch(`${BASE}/go/${slug}`, { redirect: 'manual', headers: { ...UA, cookie: `pk_vid=${vid}` } })
  const after = { c: await db.clickEvent.count({ where: { productId: p.id } }), v: await db.pageView.count({ where: { productId: p.id } }) }
  ok('exactly 1 view recorded (bot excluded)', after.v - before.v === 1, `${after.v - before.v}`)
  ok('exactly 1 click recorded (duplicate debounced)', after.c - before.c === 1, `${after.c - before.c}`)
  const ev = await db.clickEvent.findFirst({ where: { productId: p.id }, orderBy: { createdAt: 'desc' } })
  ok('click has device/browser', ev?.device === 'mobile' && ev?.browser === 'Safari', `${ev?.device}/${ev?.browser}`)

  // expired link must not redirect out
  await db.affiliateLink.updateMany({ where: { productId: p.id }, data: { status: 'EXPIRED' } })
  const ex = await fetch(`${BASE}/go/${slug}`, { redirect: 'manual', headers: UA })
  ok('expired link stays on Pickora', (ex.headers.get('location') ?? '').includes(`/product/${slug}`), ex.headers.get('location'))

  // SSRF via suggest is n/a; unpublished product hidden
  await db.product.update({ where: { id: p.id }, data: { status: 'DRAFT' } })
  ok('draft product returns 404', (await fetch(`${BASE}/product/${slug}`)).status === 404)
  ok('draft product /go does not redirect to affiliate', !(await fetch(`${BASE}/go/${slug}`, { redirect: 'manual' })).headers.get('location')?.includes('example.com'))
  await db.product.delete({ where: { id: p.id } })
}
main().catch(e => { console.error(e); fails++ }).finally(async () => { await db.$disconnect(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0) })
