import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { parseUA, classifySource } from '@/lib/util'
import { visitorFrom, setVisitor, countryOf } from '@/lib/track'
import { rateLimit } from '@/lib/ratelimit'

export async function POST(req: NextRequest) {
  const ua = parseUA(req.headers.get('user-agent'))
  const v = visitorFrom(req)
  const ok = NextResponse.json({ ok: true })
  if (ua.bot) return ok
  if (!rateLimit('track:' + v.id, 60, 60_000)) return ok
  let b: { path?: string; campaign?: string | null; utm?: string | null; referrer?: string | null } = {}
  try { b = await req.json() } catch { return ok }
  const path = String(b.path ?? '/').slice(0, 300)
  if (path.startsWith('/admin')) return ok
  const slug = path.startsWith('/product/') ? decodeURIComponent(path.slice(9).split('/')[0]) : null
  const [product, campaign] = await Promise.all([
    slug ? db.product.findUnique({ where: { slug }, select: { id: true } }) : null,
    b.campaign ? db.campaign.findUnique({ where: { slug: String(b.campaign) }, select: { id: true, source: true } }) : null,
  ])
  const refHost = b.referrer ? (() => { try { const u = new URL(b.referrer!); return u.host === req.nextUrl.host ? null : b.referrer } catch { return null } })() : null
  await db.pageView.create({
    data: {
      path, productId: product?.id, campaignId: campaign?.id, visitorId: v.id, referrer: refHost?.slice(0, 300),
      source: classifySource(refHost ?? null, campaign?.source ?? b.utm ?? null), device: ua.device, browser: ua.browser, country: countryOf(req),
    },
  }).catch(e => console.error('pageview failed', e))
  return setVisitor(ok, v)
}
