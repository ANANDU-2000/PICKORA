import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { siteUrl } from '@/lib/util'

// Meta webhook verification handshake
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  if (sp.get('hub.mode') === 'subscribe' && process.env.META_VERIFY_TOKEN && sp.get('hub.verify_token') === process.env.META_VERIFY_TOKEN)
    return new NextResponse(sp.get('hub.challenge') ?? '', { status: 200 })
  return new NextResponse('Forbidden', { status: 403 })
}

function validSignature(raw: string, header: string | null) {
  const secret = process.env.META_APP_SECRET
  if (!secret || !header?.startsWith('sha256=')) return false
  const expected = createHmac('sha256', secret).update(raw).digest('hex')
  const got = header.slice(7)
  return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}

export async function POST(req: NextRequest) {
  const raw = await req.text()
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'))) return new NextResponse('Invalid signature', { status: 401 })
  let body: any; try { body = JSON.parse(raw) } catch { return NextResponse.json({ ok: true }) }
  const token = process.env.META_PAGE_ACCESS_TOKEN
  const templates = await db.dMTemplate.findMany({ where: { enabled: true } })
  for (const entry of body.entry ?? []) for (const m of entry.messaging ?? []) {
    const text: string | undefined = m.message?.text
    const sender: string | undefined = m.sender?.id
    if (!text || !sender || m.message?.is_echo) continue // only reply to people who messaged us first
    const lower = text.toLowerCase()
    const t = templates.find(x => !x.isWelcome && x.keywords.some(k => lower.includes(k)))
    if (!t) { await db.dMLog.create({ data: { senderId: sender, incoming: text.slice(0, 500), status: 'skipped', error: 'No matching keyword rule' } }); continue }
    const product = t.productId ? await db.product.findUnique({ where: { id: t.productId }, select: { slug: true } }) : null
    const reply = t.reply.replaceAll('{product_url}', product ? `${siteUrl()}/product/${product.slug}` : siteUrl())
    if (!token) { await db.dMLog.create({ data: { senderId: sender, incoming: text.slice(0, 500), matchedTemplateId: t.id, reply, status: 'not_configured', error: 'META_PAGE_ACCESS_TOKEN not set' } }); continue }
    try {
      const res = await fetch('https://graph.facebook.com/v21.0/me/messages', {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ recipient: { id: sender }, message: { text: reply }, messaging_type: 'RESPONSE' }), signal: AbortSignal.timeout(10000),
      })
      const j = await res.json().catch(() => ({}))
      await db.dMLog.create({ data: { senderId: sender, incoming: text.slice(0, 500), matchedTemplateId: t.id, reply, status: res.ok ? 'sent' : 'failed', error: res.ok ? null : j?.error?.message ?? `HTTP ${res.status}` } })
    } catch (e) {
      await db.dMLog.create({ data: { senderId: sender, incoming: text.slice(0, 500), matchedTemplateId: t.id, reply, status: 'failed', error: (e as Error).message } })
    }
  }
  return NextResponse.json({ ok: true })
}
