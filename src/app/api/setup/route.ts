import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { db } from '@/lib/db'
import { hashPassword, verifyPassword } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { rateLimit } from '@/lib/ratelimit'

// TEMPORARY maintenance endpoint (token-protected). Remove after use.
export async function POST(req: NextRequest) {
  const expected = process.env.SETUP_TOKEN?.trim()
  if (!expected || expected.length < 24) return new NextResponse('Not found', { status: 404 })
  if (!rateLimit('setup', 5, 10 * 60_000)) return new NextResponse('Too many attempts', { status: 429 })
  let b: any = {}
  try { b = await req.json() } catch { return new NextResponse('Bad request', { status: 400 }) }
  const a = Buffer.from(String(b.token ?? '')), e = Buffer.from(expected)
  if (a.length !== e.length || !timingSafeEqual(a, e)) return new NextResponse('Forbidden', { status: 403 })

  const out: Record<string, unknown> = {}
  const email = String(b.email ?? '').toLowerCase().trim()
  const owner = await db.user.findUnique({ where: { email } })
  out.owner = { exists: !!owner, role: owner?.role, active: owner?.active, deleted: !!owner?.deletedAt, oldPasswordMatches: owner && b.oldPassword ? await verifyPassword(String(b.oldPassword), owner.passwordHash) : null }
  if (owner && String(b.newPassword ?? '').length >= 10) {
    await db.user.update({ where: { id: owner.id }, data: { passwordHash: await hashPassword(String(b.newPassword)), active: true, deletedAt: null } })
    await audit(owner.id, 'owner.password.reset', 'user', owner.id); out.owner = { ...(out.owner as object), reset: true }
  }
  out.extra = []
  for (const x of Array.isArray(b.extra) ? b.extra : []) {
    const em = String(x.email ?? '').toLowerCase().trim(), role = x.role === 'STAFF' ? 'STAFF' : 'ADMIN'
    if (!/^\S+@\S+\.\S+$/.test(em) || String(x.password ?? '').length < 10) { (out.extra as unknown[]).push({ email: em, error: 'invalid' }); continue }
    const u = await db.user.upsert({ where: { email: em }, update: { role, active: true, name: String(x.name ?? em), passwordHash: await hashPassword(String(x.password)) }, create: { email: em, role, name: String(x.name ?? em), passwordHash: await hashPassword(String(x.password)) } })
    await audit(u.id, 'user.bootstrap', 'user', u.id, { role }); (out.extra as unknown[]).push({ email: em, role, ok: true })
  }
  return NextResponse.json(out)
}
