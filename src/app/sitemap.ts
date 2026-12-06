import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'
import { liveWhere } from '@/lib/queries'
import { siteUrl } from '@/lib/util'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const b = siteUrl()
  const [p, c] = await Promise.all([db.product.findMany({ where: liveWhere(), select: { slug: true, updatedAt: true } }), db.category.findMany({ where: { enabled: true, deletedAt: null }, select: { slug: true } })])
  return [{ url: b }, { url: `${b}/products` }, ...c.map(x => ({ url: `${b}/category/${x.slug}` })), ...p.map(x => ({ url: `${b}/product/${x.slug}`, lastModified: x.updatedAt }))]
}
