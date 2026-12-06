import Link from 'next/link'
import Image from 'next/image'
import type { Card } from '@/lib/queries'
import { inr, discountPct } from '@/lib/util'
import { MARKETPLACE_LABEL } from '@/lib/import/marketplaces'

export function ProductCard({ p, priority }: { p: Card; priority?: boolean }) {
  const img = p.images[0]?.url, img2 = p.images[1]?.url
  const off = discountPct(p)
  return (
    <Link href={`/product/${p.slug}`} className="pcard group block">
      <div className="relative aspect-square overflow-hidden bg-sand">
        {img ? <Image src={img} alt={p.images[0]?.alt || p.title} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw" className="object-cover" priority={priority} />
          : <div className="grid h-full place-items-center text-xs text-mute">No image</div>}
        {img2 && <Image src={img2} alt="" fill sizes="25vw" className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        {off != null && <span className="badge badge-lime absolute left-2 top-2">{off}% off</span>}
      </div>
      <div className="pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">{MARKETPLACE_LABEL[p.marketplace] ?? p.marketplace}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-snug">{p.title}</h3>
        {p.price != null && (
          <p className="mt-1 text-[15px] font-semibold">{inr(p.price, p.currency)}
            {off != null && <span className="ml-2 text-sm font-normal text-mute line-through">{inr(p.originalPrice, p.currency)}</span>}</p>
        )}
      </div>
    </Link>
  )
}
export function ProductGrid({ items }: { items: Card[] }) {
  return <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
}
export function Empty({ title, body, href, cta }: { title: string; body: string; href?: string; cta?: string }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <svg width="64" height="64" viewBox="0 0 64 64" className="mx-auto mb-5" aria-hidden><rect x="10" y="18" width="44" height="34" fill="none" stroke="#111" strokeWidth="2" /><path d="M20 18v-4a12 12 0 0 1 24 0v4" fill="none" stroke="#111" strokeWidth="2" /><circle cx="32" cy="35" r="5" fill="#d6ff3d" stroke="#111" strokeWidth="2" /></svg>
      <h2 className="font-display text-2xl">{title}</h2><p className="mt-2 text-mute">{body}</p>
      {href && <Link href={href} className="btn btn-primary mt-6">{cta ?? 'Browse products'}</Link>}
    </div>
  )
}
