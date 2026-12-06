'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { db } from '@/lib/db'
import { createSession, destroySession, verifyPassword, hashPassword, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { rateLimit } from '@/lib/ratelimit'
import { slugify } from '@/lib/util'
import { analyzeUrl } from '@/lib/import/analyze'
import { enhanceWithGemini } from '@/lib/import/gemini'
import { detectMarketplace } from '@/lib/import/marketplaces'
import { PERMISSIONS } from '@/lib/permissions'
import { z } from 'zod'

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const n = (f: FormData, k: string) => { const v = s(f, k); if (!v) return null; const x = Number(v.replace(/,/g, '')); return isFinite(x) && x >= 0 ? x : null }
const rand = (len = 4) => Math.random().toString(36).slice(2, 2 + len)

/* ---------- auth ---------- */
export async function login(_: unknown, f: FormData) {
  const email = s(f, 'email').toLowerCase(), password = String(f.get('password') ?? '')
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0] ?? 'local'
  if (!rateLimit(`login:${ip}`, 10, 15 * 60_000) || !rateLimit(`login:${email}`, 6, 15 * 60_000)) return { error: 'Too many attempts. Try again in a few minutes.' }
  const u = await db.user.findUnique({ where: { email } })
  const ok = u && u.active && !u.deletedAt && (await verifyPassword(password, u.passwordHash))
  if (!ok) { await audit(u?.id ?? null, 'login.failed', 'user', u?.id, { email }); return { error: 'Incorrect email or password.' } }
  await createSession(u.id); await audit(u.id, 'login', 'user', u.id)
  redirect('/admin')
}
export async function logout() { await destroySession(); redirect('/admin/login') }

/* ---------- product import ---------- */
export async function analyzeProduct(_: unknown, f: FormData): Promise<{ error?: string; duplicateId?: string } | void> {
  const u = await requireUser('import.analyze')
  if (!rateLimit(`import:${u.id}`, 20, 10 * 60_000)) return { error: 'Slow down — too many imports. Try again shortly.' }
  const affiliateUrl = s(f, 'url')
  if (!z.string().url().safeParse(affiliateUrl).success || !/^https?:/.test(affiliateUrl)) return { error: 'Paste a full product URL starting with https://' }

  const dup = await db.affiliateLink.findFirst({ where: { OR: [{ affiliateUrl }, { originalUrl: affiliateUrl }], product: { deletedAt: null } }, include: { product: true } })
  if (dup && f.get('allowDuplicate') !== '1') return { error: `This URL is already in your catalogue as “${dup.product.title}”.`, duplicateId: dup.productId }

  const manual = f.get('manual') === '1'
  const r = manual ? null : await analyzeUrl(affiliateUrl)
  const marketplace = r?.marketplace ?? detectMarketplace(new URL(affiliateUrl).hostname)
  const data = r && r.ok ? r.data : null
  let ai: Awaited<ReturnType<typeof enhanceWithGemini>> | null = null
  const cats = await db.category.findMany({ where: { deletedAt: null }, select: { id: true, name: true } })
  if (data?.title) ai = await enhanceWithGemini({ title: data.title, description: data.description, specs: data.specs, categories: cats.map(c => c.name), marketplace })

  const title = data?.title ?? 'Untitled product (fill in details)'
  let slug = slugify(title); if (await db.product.findUnique({ where: { slug } })) slug += '-' + rand()
  const aiOk = ai && ai.ok ? ai : null
  const catId = aiOk?.category ? cats.find(c => c.name.toLowerCase() === aiOk.category!.toLowerCase())?.id : undefined
  const product = await db.product.create({
    data: {
      title, slug, marketplace, status: 'DRAFT', createdById: u.id,
      description: data?.description ?? '', aiDescription: aiOk?.description ?? null, tags: aiOk?.tags ?? [],
      specs: data?.specs ?? {}, price: data?.price, originalPrice: data?.originalPrice, currency: data?.currency ?? 'INR', categoryId: catId,
      images: { create: (data?.images ?? []).map((url, position) => ({ url, position, source: 'extracted' })) },
      links: { create: { marketplace, originalUrl: r && r.ok ? r.finalUrl : affiliateUrl, affiliateUrl, status: 'UNVERIFIED', isPrimary: true } },
    },
  })
  await db.productImport.create({
    data: {
      productId: product.id, sourceUrl: affiliateUrl, marketplace,
      status: manual ? 'FAILED' : r && r.ok ? (r.missing.length ? 'PARTIAL' : 'SUCCESS') : 'FAILED',
      extracted: data ? JSON.parse(JSON.stringify(data)) : {}, missingFields: r && r.ok ? r.missing : [], error: r && !r.ok ? r.reason : manual ? 'Manual entry' : null,
    },
  })
  await audit(u.id, 'product.import', 'product', product.id, { marketplace, ok: !!data })
  const q = new URLSearchParams({ imported: manual ? 'manual' : r && !r.ok ? 'failed' : 'ok' })
  if (r && !r.ok) q.set('reason', r.reason)
  if (ai && !ai.ok) q.set('ai', ai.reason)
  if (r && r.ok && r.missing.length) q.set('missing', r.missing.join(','))
  redirect(`/admin/products/${product.id}?${q}`)
}

/* ---------- product save ---------- */
const parseSpecs = (t: string) => Object.fromEntries(t.split('\n').map(l => l.split(':')).filter(a => a.length >= 2 && a[0].trim()).map(a => [a[0].trim(), a.slice(1).join(':').trim()]))

export async function saveProduct(_: unknown, f: FormData): Promise<{ error?: string } | void> {
  const u = await requireUser('products.edit')
  const id = s(f, 'id'); const intent = s(f, 'intent') // draft | publish | reject
  const existing = id ? await db.product.findUnique({ where: { id }, include: { links: { where: { isPrimary: true } }, images: true } }) : null
  const title = s(f, 'title')
  if (title.length < 3) return { error: 'Title is required.' }
  const affiliateUrl = s(f, 'affiliateUrl'), originalUrl = s(f, 'originalUrl') || affiliateUrl
  const imgs = s(f, 'images').split('\n').map(x => x.trim()).filter(x => /^https?:\/\//.test(x))
  if (intent === 'publish' || intent === 'reject') await requireUser('products.publish')
  if (intent === 'publish') {
    if (!/^https?:\/\//.test(affiliateUrl)) return { error: 'An affiliate URL is required to publish.' }
    if (!imgs.length) return { error: 'Add at least one image URL before publishing.' }
  }
  const old = existing?.links[0]
  if (old && affiliateUrl && old.affiliateUrl !== affiliateUrl && f.get('confirmLink') !== 'on') return { error: 'You changed the affiliate URL. Tick “I confirm this is my affiliate link” to save it.' }
  let slug = slugify(s(f, 'slug') || title)
  const clash = await db.product.findFirst({ where: { slug, NOT: id ? { id } : undefined } })
  if (clash) slug += '-' + rand(3)
  const price = n(f, 'price'), originalPrice = n(f, 'originalPrice')
  if (price != null && originalPrice != null && originalPrice < price) return { error: 'Original price must be higher than the selling price (or leave it blank).' }
  const marketplace = s(f, 'marketplace') || 'other'
  const publishAt = s(f, 'publishAt') ? new Date(s(f, 'publishAt')) : null
  const status = intent === 'publish' ? 'PUBLISHED' : intent === 'reject' ? 'REJECTED' : existing?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'
  const edited = new Set(existing?.manualFields ?? [])
  if (existing) { if (existing.title !== title) edited.add('title'); if (existing.description !== s(f, 'description')) edited.add('description'); if (price != null && Number(existing.price) !== price) edited.add('price') }
  const data = {
    title, slug, marketplace, description: s(f, 'description'), specs: parseSpecs(s(f, 'specs')),
    tags: s(f, 'tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean), price, originalPrice,
    priceVerifiedAt: f.get('priceVerified') === 'on' ? new Date() : existing?.priceVerifiedAt ?? null,
    availability: s(f, 'availability') || null, availabilityCheckedAt: s(f, 'availability') ? new Date() : null,
    categoryId: s(f, 'categoryId') || null, featured: f.get('featured') === 'on', seoTitle: s(f, 'seoTitle') || null, seoDescription: s(f, 'seoDescription') || null,
    publishAt, status: status as 'DRAFT' | 'PUBLISHED' | 'REJECTED', manualFields: [...edited],
    publishedAt: status === 'PUBLISHED' ? existing?.publishedAt ?? new Date() : existing?.publishedAt ?? null,
  }
  const p = existing ? await db.product.update({ where: { id }, data }) : await db.product.create({ data: { ...data, createdById: u.id } })
  await db.productImage.deleteMany({ where: { productId: p.id } })
  if (imgs.length) await db.productImage.createMany({ data: imgs.map((url, position) => ({ productId: p.id, url, position, source: existing?.images.find(i => i.url === url)?.source ?? 'manual' })) })
  if (affiliateUrl) {
    if (old) await db.affiliateLink.update({ where: { id: old.id }, data: { affiliateUrl, originalUrl, marketplace, ...(old.affiliateUrl !== affiliateUrl ? { status: 'UNVERIFIED' as const, lastVerifiedAt: null } : {}) } })
    else await db.affiliateLink.create({ data: { productId: p.id, marketplace, originalUrl, affiliateUrl, isPrimary: true } })
  }
  await audit(u.id, `product.${intent === 'publish' ? 'publish' : intent === 'reject' ? 'reject' : existing ? 'update' : 'create'}`, 'product', p.id, { title })
  revalidatePath('/', 'layout')
  if (intent === 'publish') redirect(`/admin/products?published=${p.id}`)
  redirect(`/admin/products/${p.id}?saved=1`)
}

export async function refreshFromSource(f: FormData) {
  const u = await requireUser('import.analyze'); const id = s(f, 'id')
  const p = await db.product.findUnique({ where: { id }, include: { links: { where: { isPrimary: true } }, images: true } })
  if (!p?.links[0]) redirect(`/admin/products/${id}?refresh=nolink`)
  const r = await analyzeUrl(p.links[0].originalUrl)
  if (!r.ok) redirect(`/admin/products/${id}?refresh=failed&reason=${encodeURIComponent(r.reason)}`)
  const d = r.data; const upd: Record<string, unknown> = {}; const differs: string[] = []
  const fill = (k: 'title' | 'description' | 'price' | 'originalPrice', v: unknown) => {
    if (v == null || v === '') return
    const cur = p[k]; if (cur == null || cur === '') upd[k] = v; else if (String(Number.isNaN(Number(cur)) ? cur : Number(cur)) !== String(v)) differs.push(k)
  }
  fill('title', d.title); fill('description', d.description); fill('price', d.price); fill('originalPrice', d.originalPrice)
  if (!p.images.length && d.images.length) await db.productImage.createMany({ data: d.images.map((url, position) => ({ productId: id, url, position, source: 'extracted' })) })
  if (Object.keys(upd).length) await db.product.update({ where: { id }, data: upd })
  await db.productImport.create({ data: { productId: id, sourceUrl: p.links[0].originalUrl, marketplace: p.marketplace, status: 'SUCCESS', extracted: JSON.parse(JSON.stringify(d)) } })
  await audit(u.id, 'product.refresh', 'product', id, { filled: Object.keys(upd), differs })
  redirect(`/admin/products/${id}?refresh=ok&filled=${Object.keys(upd).join(',')}&differs=${differs.join(',')}`)
}

export async function regenerateAi(f: FormData) {
  const u = await requireUser('import.analyze'); const id = s(f, 'id')
  const p = await db.product.findUnique({ where: { id } }); if (!p) redirect('/admin/products')
  const cats = await db.category.findMany({ where: { deletedAt: null }, select: { name: true } })
  const r = await enhanceWithGemini({ title: p.title, description: p.description, specs: p.specs as Record<string, string>, categories: cats.map(c => c.name), marketplace: p.marketplace })
  if (!r.ok) redirect(`/admin/products/${id}?ai=${encodeURIComponent(r.reason)}`)
  await db.product.update({ where: { id }, data: { aiDescription: r.description, tags: p.tags.length ? p.tags : r.tags } })
  await audit(u.id, 'product.ai', 'product', id)
  redirect(`/admin/products/${id}?aiok=1`)
}

/* ---------- product list actions ---------- */
export async function productAction(f: FormData) {
  const op = s(f, 'op'), id = s(f, 'id')
  const need = op === 'delete' ? 'products.delete' : op === 'publish' || op === 'unpublish' ? 'products.publish' : 'products.edit'
  const u = await requireUser(need)
  const p = await db.product.findUnique({ where: { id }, include: { images: true, links: true } }); if (!p) return
  if (op === 'publish') {
    if (!p.links.some(l => l.isPrimary) || !p.images.length) redirect('/admin/products?error=Add+an+image+and+affiliate+link+first')
    await db.product.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: p.publishedAt ?? new Date() } })
  } else if (op === 'unpublish') await db.product.update({ where: { id }, data: { status: 'DRAFT' } })
  else if (op === 'archive') await db.product.update({ where: { id }, data: { status: 'ARCHIVED' } })
  else if (op === 'feature') await db.product.update({ where: { id }, data: { featured: !p.featured } })
  else if (op === 'delete') await db.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  else if (op === 'up' || op === 'down') {
    const list = await db.product.findMany({ where: { deletedAt: null }, orderBy: [{ position: 'asc' }, { createdAt: 'desc' }], select: { id: true } })
    const i = list.findIndex(x => x.id === id), j = op === 'up' ? i - 1 : i + 1
    if (i >= 0 && j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; await db.$transaction(list.map((x, k) => db.product.update({ where: { id: x.id }, data: { position: k } }))) }
  } else if (op === 'duplicate') {
    const copy = await db.product.create({
      data: {
        title: p.title + ' (copy)', slug: p.slug + '-' + rand(), description: p.description, specs: p.specs ?? {}, tags: p.tags, price: p.price, originalPrice: p.originalPrice,
        marketplace: p.marketplace, categoryId: p.categoryId, status: 'DRAFT', createdById: u.id,
        images: { create: p.images.map(i => ({ url: i.url, position: i.position, source: i.source })) },
        links: { create: p.links.map(l => ({ marketplace: l.marketplace, originalUrl: l.originalUrl, affiliateUrl: l.affiliateUrl, isPrimary: l.isPrimary })) },
      },
    })
    await audit(u.id, 'product.duplicate', 'product', copy.id); revalidatePath('/admin/products'); redirect(`/admin/products/${copy.id}`)
  }
  await audit(u.id, `product.${op}`, 'product', id)
  revalidatePath('/', 'layout')
}

/* ---------- categories ---------- */
export async function saveCategory(f: FormData) {
  const u = await requireUser('categories.manage'); const id = s(f, 'id'), name = s(f, 'name')
  if (name.length < 2) return
  const data = { name, imageUrl: s(f, 'imageUrl') || null, enabled: f.get('enabled') === 'on' }
  if (id) await db.category.update({ where: { id }, data })
  else {
    let slug = slugify(name); if (await db.category.findUnique({ where: { slug } })) slug += '-' + rand(3)
    await db.category.create({ data: { ...data, slug, position: await db.category.count() } })
  }
  await audit(u.id, id ? 'category.update' : 'category.create', 'category', id || undefined, { name }); revalidatePath('/', 'layout')
}
export async function categoryAction(f: FormData) {
  const u = await requireUser('categories.manage'); const id = s(f, 'id'), op = s(f, 'op')
  if (op === 'delete') { await db.category.update({ where: { id }, data: { deletedAt: new Date(), enabled: false } }); await db.product.updateMany({ where: { categoryId: id }, data: { categoryId: null } }) }
  else {
    const list = await db.category.findMany({ where: { deletedAt: null }, orderBy: { position: 'asc' }, select: { id: true } })
    const i = list.findIndex(x => x.id === id), j = op === 'up' ? i - 1 : i + 1
    if (i >= 0 && j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; await db.$transaction(list.map((x, k) => db.category.update({ where: { id: x.id }, data: { position: k } }))) }
  }
  await audit(u.id, `category.${op}`, 'category', id); revalidatePath('/', 'layout')
}

/* ---------- collections ---------- */
export async function saveCollection(f: FormData) {
  const u = await requireUser('collections.manage'); const id = s(f, 'id'), title = s(f, 'title'); if (title.length < 2) return
  const data = { title, subtitle: s(f, 'subtitle') || null, imageUrl: s(f, 'imageUrl') || null, enabled: f.get('enabled') === 'on' }
  const ids = [...new Set(f.getAll('pid').map(String))]
  const valid = ids.length ? (await db.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(p => p.id) : []
  const c = id ? await db.collection.update({ where: { id }, data }) : await db.collection.create({ data: { ...data, slug: slugify(title) + '-' + rand(3), position: await db.collection.count() } })
  await db.collectionProduct.deleteMany({ where: { collectionId: c.id } })
  if (valid.length) await db.collectionProduct.createMany({ data: valid.map((productId, position) => ({ collectionId: c.id, productId, position })) })
  await audit(u.id, id ? 'collection.update' : 'collection.create', 'collection', c.id); revalidatePath('/', 'layout')
}
export async function deleteCollection(f: FormData) {
  const u = await requireUser('collections.manage'); const id = s(f, 'id')
  await db.collection.update({ where: { id }, data: { deletedAt: new Date(), enabled: false } }); await audit(u.id, 'collection.delete', 'collection', id); revalidatePath('/', 'layout')
}

/* ---------- homepage ---------- */
export async function saveSection(f: FormData) {
  const u = await requireUser('homepage.manage'); const id = s(f, 'id'), type = s(f, 'type')
  if (!['hero', 'products', 'categories', 'collections', 'banner', 'social'].includes(type)) return
  const config: Record<string, unknown> = {}
  for (const k of ['eyebrow', 'subheading', 'ctaLabel', 'ctaHref', 'imageUrl', 'imageAlt', 'mode', 'href', 'text']) if (s(f, k)) config[k] = s(f, k)
  if (s(f, 'limit')) config.limit = Math.min(24, Math.max(1, parseInt(s(f, 'limit')) || 8))
  const pids = f.getAll('productIds').map(String).filter(Boolean)
  if (pids.length) config.productIds = pids
  const data = { type, heading: s(f, 'heading') || null, config: config as object, visible: f.get('visible') === 'on' }
  if (id) await db.homeSection.update({ where: { id }, data })
  else await db.homeSection.create({ data: { ...data, position: await db.homeSection.count() } })
  await audit(u.id, 'homepage.save', 'section', id || undefined, { type }); revalidatePath('/')
}
export async function sectionAction(f: FormData) {
  const u = await requireUser('homepage.manage'); const id = s(f, 'id'), op = s(f, 'op')
  if (op === 'delete') await db.homeSection.delete({ where: { id } })
  else if (op === 'toggle') { const x = await db.homeSection.findUnique({ where: { id } }); if (x) await db.homeSection.update({ where: { id }, data: { visible: !x.visible } }) }
  else {
    const list = await db.homeSection.findMany({ orderBy: { position: 'asc' }, select: { id: true } })
    const i = list.findIndex(x => x.id === id), j = op === 'up' ? i - 1 : i + 1
    if (i >= 0 && j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; await db.$transaction(list.map((x, k) => db.homeSection.update({ where: { id: x.id }, data: { position: k } }))) }
  }
  await audit(u.id, `homepage.${op}`, 'section', id); revalidatePath('/')
}

/* ---------- affiliate links ---------- */
export async function updateLink(f: FormData) {
  const u = await requireUser('products.edit'); const id = s(f, 'id'), status = s(f, 'status')
  if (!['UNVERIFIED', 'ACTIVE', 'EXPIRED', 'BROKEN'].includes(status)) return
  await db.affiliateLink.update({ where: { id }, data: { status: status as 'ACTIVE', lastVerifiedAt: new Date(), campaignSource: s(f, 'campaignSource') || null } })
  await audit(u.id, 'link.update', 'link', id, { status }); revalidatePath('/admin/links')
}
export async function checkLink(f: FormData) {
  const u = await requireUser('products.edit'); const id = s(f, 'id')
  const l = await db.affiliateLink.findUnique({ where: { id } }); if (!l) return
  const { safeFetch } = await import('@/lib/ssrf')
  let status: 'ACTIVE' | 'EXPIRED' | 'BROKEN' | 'UNVERIFIED' = 'UNVERIFIED'
  try { const r = await safeFetch(l.affiliateUrl, { maxBytes: 20_000 }); status = r.status === 404 || r.status === 410 ? 'EXPIRED' : r.status >= 500 ? 'BROKEN' : r.status === 403 || r.status === 429 ? 'UNVERIFIED' : 'ACTIVE' } catch { status = 'BROKEN' }
  await db.affiliateLink.update({ where: { id }, data: { status, lastVerifiedAt: status === 'UNVERIFIED' ? l.lastVerifiedAt : new Date() } })
  await audit(u.id, 'link.check', 'link', id, { status }); revalidatePath('/admin/links')
}

/* ---------- campaigns / social ---------- */
export async function saveCampaign(f: FormData) {
  const u = await requireUser('campaigns.manage'); const name = s(f, 'name'); if (name.length < 2) return
  let slug = slugify(name); if (await db.campaign.findUnique({ where: { slug } })) slug += '-' + rand(2)
  await db.campaign.create({ data: { name, slug, source: s(f, 'source') || 'instagram', medium: 'social', createdById: u.id } })
  await audit(u.id, 'campaign.create', 'campaign', slug); revalidatePath('/admin/campaigns')
}
export async function toggleCampaign(f: FormData) {
  await requireUser('campaigns.manage'); const c = await db.campaign.findUnique({ where: { id: s(f, 'id') } })
  if (c) await db.campaign.update({ where: { id: c.id }, data: { active: !c.active } }); revalidatePath('/admin/campaigns')
}
export async function saveSocial(f: FormData) {
  const u = await requireUser('social.manage'); const platform = s(f, 'platform'), handle = s(f, 'handle')
  if (!['instagram', 'facebook', 'whatsapp'].includes(platform) || !handle) return
  const url = s(f, 'url') || null, externalId = s(f, 'externalId') || null
  await db.socialAccount.upsert({ where: { platform_handle: { platform, handle } }, update: { url, externalId }, create: { platform, handle, url, externalId } })
  if (url) {
    const cur = (await db.setting.findUnique({ where: { key: 'site' } }))?.value as Record<string, unknown> | null
    const value = { ...(cur ?? {}), [platform]: url } as Record<string, string>
    await db.setting.upsert({ where: { key: 'site' }, update: { value }, create: { key: 'site', value } })
  }
  await audit(u.id, 'social.save', 'social', platform); revalidatePath('/', 'layout')
}
export async function saveDM(f: FormData) {
  const u = await requireUser('social.manage'); const id = s(f, 'id'), reply = s(f, 'reply'), name = s(f, 'name')
  if (!reply || !name) return
  const data = { name, reply, keywords: s(f, 'keywords').split(',').map(k => k.trim().toLowerCase()).filter(Boolean), productId: s(f, 'productId') || null, enabled: f.get('enabled') === 'on', isWelcome: f.get('isWelcome') === 'on' }
  if (id) await db.dMTemplate.update({ where: { id }, data }); else await db.dMTemplate.create({ data })
  await audit(u.id, 'dm.save', 'dm', id || undefined); revalidatePath('/admin/social')
}
export async function deleteDM(f: FormData) { await requireUser('social.manage'); await db.dMTemplate.delete({ where: { id: s(f, 'id') } }); revalidatePath('/admin/social') }

/* ---------- team / settings ---------- */
export async function saveUser(_: unknown, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const me = await requireUser('team.manage'); const email = s(f, 'email').toLowerCase(), name = s(f, 'name'), role = s(f, 'role'), password = String(f.get('password') ?? '')
  if (!z.string().email().safeParse(email).success || name.length < 2) return { error: 'Enter a valid name and email.' }
  if (!['ADMIN', 'STAFF'].includes(role)) return { error: 'Choose a role.' }
  if (password.length < 10) return { error: 'Password must be at least 10 characters.' }
  if (await db.user.findUnique({ where: { email } })) return { error: 'That email already exists.' }
  const u = await db.user.create({ data: { email, name, role: role as 'ADMIN', passwordHash: await hashPassword(password) } })
  await audit(me.id, 'user.create', 'user', u.id, { email, role }); revalidatePath('/admin/team'); return { ok: true }
}
export async function userAction(f: FormData) {
  const me = await requireUser('team.manage'); const id = s(f, 'id'), op = s(f, 'op'); if (id === me.id) return
  const u = await db.user.findUnique({ where: { id } }); if (!u || u.role === 'OWNER') return
  if (op === 'toggle') await db.user.update({ where: { id }, data: { active: !u.active } })
  await audit(me.id, `user.${op}`, 'user', id); revalidatePath('/admin/team')
}
export async function savePermissions(f: FormData) {
  const me = await requireUser('team.manage')
  for (const role of ['ADMIN', 'STAFF'] as const) {
    await db.rolePermission.deleteMany({ where: { role } })
    const on = PERMISSIONS.filter(p => f.get(`${role}:${p}`) === 'on')
    await db.rolePermission.createMany({ data: (on.length ? on : ['products.view']).map(permission => ({ role, permission })) })
  }
  await audit(me.id, 'permissions.save'); revalidatePath('/admin/team')
}
export async function saveSettings(f: FormData) {
  const u = await requireUser('settings.manage')
  const keys = ['brandName', 'tagline', 'contactEmail', 'instagram', 'facebook', 'whatsapp', 'seoDescription', 'announcement']
  const value = Object.fromEntries(keys.map(k => [k, s(f, k)]))
  await db.setting.upsert({ where: { key: 'site' }, update: { value }, create: { key: 'site', value } })
  await audit(u.id, 'settings.save'); revalidatePath('/', 'layout')
}
export async function saveNav(f: FormData) {
  const u = await requireUser('settings.manage'); const area = s(f, 'area'), label = s(f, 'label'), href = s(f, 'href')
  if (!['header', 'footer'].includes(area) || !label || !/^(\/|https?:\/\/)/.test(href)) return
  await db.navLink.create({ data: { area, label, href, position: await db.navLink.count({ where: { area } }) } }); await audit(u.id, 'nav.add'); revalidatePath('/', 'layout')
}
export async function deleteNav(f: FormData) { const u = await requireUser('settings.manage'); await db.navLink.delete({ where: { id: s(f, 'id') } }); await audit(u.id, 'nav.delete'); revalidatePath('/', 'layout') }
