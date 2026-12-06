import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { liveWhere } from '@/lib/queries'

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 60)
  if (q.length < 2) return NextResponse.json({ items: [] })
  const rows = await db.product.findMany({
    where: { ...liveWhere(), OR: [{ title: { contains: q, mode: 'insensitive' } }, { tags: { has: q.toLowerCase() } }] },
    select: { slug: true, title: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } }, take: 6,
  })
  return NextResponse.json({ items: rows.map(r => ({ slug: r.slug, title: r.title, image: r.images[0]?.url ?? null })) })
}
