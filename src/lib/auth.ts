import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import { db } from './db'
import { DEFAULTS, type Permission } from './permissions'

const COOKIE = 'pk_session'
function key() {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (32+ chars)')
  return new TextEncoder().encode(s)
}
export const hashPassword = (p: string) => bcrypt.hash(p, 11)
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h)

export async function createSession(userId: string) {
  const token = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt().setExpirationTime('7d').sign(key())
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 7 })
}
export async function destroySession() { (await cookies()).delete(COOKIE) }

export async function getUser() {
  const t = (await cookies()).get(COOKIE)?.value
  if (!t) return null
  try {
    const { payload } = await jwtVerify(t, key())
    const u = await db.user.findUnique({ where: { id: String(payload.uid) } })
    if (!u || !u.active || u.deletedAt) return null
    return u
  } catch { return null }
}

export async function permissionsFor(role: string): Promise<Set<string>> {
  if (role === 'OWNER') return new Set(['*'])
  const rows = await db.rolePermission.findMany({ where: { role: role as 'ADMIN' | 'STAFF' } })
  if (rows.length) return new Set(rows.map(r => r.permission))
  return new Set(DEFAULTS[role as 'ADMIN' | 'STAFF'] ?? [])
}
export async function can(user: { role: string }, p: Permission) {
  const s = await permissionsFor(user.role)
  return s.has('*') || s.has(p)
}
/** Use at the top of every admin page and server action. */
export async function requireUser(p?: Permission) {
  const u = await getUser()
  if (!u) redirect('/admin/login')
  if (p && !(await can(u, p))) redirect('/admin?denied=1')
  return u
}
