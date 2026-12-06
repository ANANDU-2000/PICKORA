import Link from 'next/link'
import Image from 'next/image'
import { db } from '@/lib/db'
import { Empty } from '@/components/ProductCard'
export const metadata = { title: 'Collections' }
export default async function Page() {
  const cols = await db.collection.findMany({ where: { enabled: true, deletedAt: null }, orderBy: { position: 'asc' } })
  return (<div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6"><h1 className="font-display text-4xl">Collections</h1>
    {cols.length ? <div className="mt-8 grid gap-5 md:grid-cols-3">{cols.map(k => (<Link key={k.id} href={`/collections/${k.slug}`} className="pcard block"><div className="relative aspect-[4/3] overflow-hidden bg-sand">{k.imageUrl && <Image src={k.imageUrl} alt="" fill sizes="33vw" className="object-cover" />}</div><h2 className="mt-3 font-display text-xl">{k.title}</h2>{k.subtitle && <p className="text-sm text-mute">{k.subtitle}</p>}</Link>))}</div>
      : <Empty title="No collections yet" body="Check back soon." href="/products" />}</div>)
}
