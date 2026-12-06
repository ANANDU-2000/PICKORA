import { db } from './db'
import type { Prisma } from '@prisma/client'

export const liveWhere = (): Prisma.ProductWhereInput => ({
  status: 'PUBLISHED', deletedAt: null, OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }],
})
export const cardInclude = { images: { orderBy: { position: 'asc' as const }, take: 2 }, category: true }
export type Card = Prisma.ProductGetPayload<{ include: typeof cardInclude }>

export const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  featured: [{ featured: 'desc' }, { position: 'asc' }, { publishedAt: 'desc' }],
  newest: [{ publishedAt: 'desc' }],
  'price-asc': [{ price: { sort: 'asc', nulls: 'last' } }],
  'price-desc': [{ price: { sort: 'desc', nulls: 'last' } }],
}

export async function listProducts(o: { q?: string; category?: string; marketplace?: string; sort?: string; page?: number; take?: number; collectionId?: string }) {
  const take = o.take ?? 16, page = Math.max(1, o.page ?? 1)
  const where: Prisma.ProductWhereInput = { ...liveWhere() }
  const and: Prisma.ProductWhereInput[] = []
  if (o.q) and.push({ OR: [{ title: { contains: o.q, mode: 'insensitive' } }, { description: { contains: o.q, mode: 'insensitive' } }, { tags: { has: o.q.toLowerCase() } }] })
  if (o.category) and.push({ category: { slug: o.category } })
  if (o.marketplace) and.push({ marketplace: o.marketplace })
  if (o.collectionId) and.push({ collections: { some: { collectionId: o.collectionId } } })
  if (and.length) where.AND = and
  const [items, total] = await Promise.all([
    db.product.findMany({ where, include: cardInclude, orderBy: SORTS[o.sort ?? 'featured'] ?? SORTS.featured, skip: (page - 1) * take, take }),
    db.product.count({ where }),
  ])
  return { items, total, pages: Math.max(1, Math.ceil(total / take)), page }
}

export async function getProductBySlug(slug: string) {
  return db.product.findFirst({
    where: { slug, ...liveWhere() },
    include: { images: { orderBy: { position: 'asc' } }, category: true, links: { where: { isPrimary: true } } },
  })
}
export const getCategories = () => db.category.findMany({ where: { enabled: true, deletedAt: null }, orderBy: { position: 'asc' } })

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await db.setting.findUnique({ where: { key } })
  return (r?.value as T) ?? fallback
}
export type SiteSettings = { brandName: string; tagline: string; contactEmail: string; instagram: string; facebook: string; whatsapp: string; seoDescription: string; announcement: string; newsletterHeading: string }
export const DEFAULT_SETTINGS: SiteSettings = {
  brandName: 'Pickora', tagline: 'Discover it. Love it. Shop it.', contactEmail: '', instagram: '', facebook: '', whatsapp: '',
  seoDescription: 'Curated product discoveries from India’s top marketplaces.', announcement: 'Pickora is an affiliate store — you buy directly from the marketplace.', newsletterHeading: 'Get new finds first',
}
export const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await getSetting<Partial<SiteSettings>>('site', {})) })

export async function trendingProducts(take = 8) {
  const since = new Date(Date.now() - 14 * 864e5)
  const g = await db.pageView.groupBy({ by: ['productId'], where: { productId: { not: null }, createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { productId: 'desc' } }, take: take * 2 })
  const ids = g.map(x => x.productId!).filter(Boolean)
  const items = ids.length ? await db.product.findMany({ where: { ...liveWhere(), id: { in: ids } }, include: cardInclude }) : []
  items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  if (items.length >= Math.min(take, 4)) return items.slice(0, take)
  return (await listProducts({ sort: 'featured', take })).items
}
export async function productsByIds(ids: string[]) {
  if (!ids.length) return []
  const items = await db.product.findMany({ where: { ...liveWhere(), id: { in: ids } }, include: cardInclude })
  return ids.map(id => items.find(i => i.id === id)).filter(Boolean) as Card[]
}
