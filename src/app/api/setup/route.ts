import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { rateLimit } from '@/lib/ratelimit'

// TEMPORARY one-time owner bootstrap. Requires SETUP_TOKEN; refuses once any OWNER exists.
export async function POST(req: NextRequest) {
  const expected = process.env.SETUP_TOKEN?.trim()
  if (!expected || expected.length < 24) return new NextResponse('Not found', { status: 404 })
  if (!rateLimit('setup', 5, 10 * 60_000)) return new NextResponse('Too many attempts', { status: 429 })
  let b: { token?: string; email?: string; name?: string; password?: string } = {}
  try { b = await req.json() } catch { return new NextResponse('Bad request', { status: 400 }) }
  const a = Buffer.from(String(b.token ?? '')), e = Buffer.from(expected)
  if (a.length !== e.length || !timingSafeEqual(a, e)) return new NextResponse('Forbidden', { status: 403 })
  if (await db.user.count({ where: { role: 'OWNER' } })) return NextResponse.json({ error: 'An owner already exists.' }, { status: 409 })
  const email = String(b.email ?? '').toLowerCase().trim(), name = String(b.name ?? 'Owner').trim(), password = String(b.password ?? '')
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 10) return NextResponse.json({ error: 'Invalid email or password too short.' }, { status: 400 })
  const u = await db.user.upsert({ where: { email }, update: { role: 'OWNER', active: true, name, passwordHash: await hashPassword(password) }, create: { email, name, role: 'OWNER', passwordHash: await hashPassword(password) } })
  await audit(u.id, 'owner.bootstrap', 'user', u.id)
  return NextResponse.json({ ok: true, email: u.email })
}
