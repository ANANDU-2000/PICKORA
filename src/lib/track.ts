import { randomUUID } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'

export const VID = 'pk_vid'
export function visitorFrom(req: NextRequest) {
  const existing = req.cookies.get(VID)?.value
  return { id: existing ?? randomUUID(), isNew: !existing }
}
export function setVisitor(res: NextResponse, v: { id: string; isNew: boolean }) {
  if (v.isNew) res.cookies.set(VID, v.id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365, secure: process.env.NODE_ENV === 'production' })
  return res
}
export const countryOf = (req: NextRequest) => req.headers.get('x-vercel-ip-country') || req.headers.get('cf-ipcountry') || null
