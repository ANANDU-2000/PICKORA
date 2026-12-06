import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { liveWhere } from '@/lib/queries'
import { parseUA, classifySource } from '@/lib/util'
import { visitorFrom, setVisitor, countryOf } from '@/lib/track'

export const dynamic = 'force-dynamic'
const DEDUPE_MS = 30_000

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const back = (q: string) => NextResponse.redirect(new URL(`/product/${encodeURIComponent(slug)}?${q}`, req.url), 302)
  const product = await db.product.findFirst({ where: { slug, ...liveWhere() }, include: { links: { where: { isPrimary: true }, take: 1 } } })
  if (!product) return NextResponse.redirect(new URL('/products', req.url), 302)
  const link = product.links[0]
  if (!link || link.status === 'EXPIRED' || link.status === 'BROKEN') return back('unavailable=1')
  let dest: URL
  try { dest = new URL(link.affiliateUrl); if (!/^https?:$/.test(dest.protocol)) throw 0 } catch { return back('unavailable=1') }

  const ua = parseUA(req.headers.get('user-agent'))
  const v = visitorFrom(req)
  if (!ua.bot) {
    const campaignSlug = req.nextUrl.searchParams.get('c')
    const campaign = campaignSlug ? await db.campaign.findUnique({ where: { slug: campaignSlug }, select: { id: true, source: true } }) : null
    const dup = await db.clickEvent.findFirst({ where: { productId: product.id, visitorId: v.id, createdAt: { gt: new Date(Date.now() - DEDUPE_MS) } }, select: { id: true } })
    if (!dup) {
      const ref = req.headers.get('referer')
      await db.clickEvent.create({
        data: { productId: product.id, linkId: link.id, campaignId: campaign?.id, visitorId: v.id, referrer: ref?.slice(0, 300), source: classifySource(ref, campaign?.source), device: ua.device, browser: ua.browser, country: countryOf(req) },
      }).catch(e => console.error('click log failed', e))
    }
  }
  const res = NextResponse.redirect(dest, 302)
  res.headers.set('cache-control', 'no-store'); res.headers.set('referrer-policy', 'no-referrer-when-downgrade')
  return setVisitor(res, v)
}
