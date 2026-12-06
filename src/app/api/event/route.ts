import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { visitorFrom } from '@/lib/track'
import { parseUA } from '@/lib/util'
import { rateLimit } from '@/lib/ratelimit'

const ALLOWED = new Set(['share', 'share_whatsapp', 'share_instagram', 'copy_link'])
export async function POST(req: NextRequest) {
  const v = visitorFrom(req)
  if (parseUA(req.headers.get('user-agent')).bot || !rateLimit('ev:' + v.id, 30, 60_000)) return NextResponse.json({ ok: true })
  try {
    const b = await req.json()
    if (ALLOWED.has(b.name)) await db.analyticsEvent.create({ data: { name: b.name, visitorId: v.id, data: { slug: String(b.slug ?? '').slice(0, 120) } } })
  } catch {}
  return NextResponse.json({ ok: true })
}
