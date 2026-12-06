import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { Listing, type SP } from '@/components/Listing'
type P = { params: Promise<{ slug: string }>; searchParams: Promise<SP> }
export default async function Page({ params, searchParams }: P) {
  const { slug } = await params
  const c = await db.collection.findFirst({ where: { slug, enabled: true, deletedAt: null } })
  if (!c) notFound()
  return <Listing sp={await searchParams} basePath={`/collections/${slug}`} collectionId={c.id} title={c.title} intro={c.subtitle ?? undefined} />
}
