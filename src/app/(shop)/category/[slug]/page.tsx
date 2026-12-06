import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { Listing, type SP } from '@/components/Listing'
type P = { params: Promise<{ slug: string }>; searchParams: Promise<SP> }
export async function generateMetadata({ params }: P) { const c = await db.category.findUnique({ where: { slug: (await params).slug } }); return { title: c?.name ?? 'Category', alternates: { canonical: `/category/${(await params).slug}` } } }
export default async function Page({ params, searchParams }: P) {
  const { slug } = await params
  const c = await db.category.findFirst({ where: { slug, enabled: true, deletedAt: null } })
  if (!c) notFound()
  return <Listing sp={await searchParams} basePath={`/category/${slug}`} fixedCategory={slug} title={c.name} />
}
