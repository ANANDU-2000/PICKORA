import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getProductBySlug, listProducts } from '@/lib/queries'
import { inr, discountPct, siteUrl } from '@/lib/util'
import { MARKETPLACE_LABEL } from '@/lib/import/marketplaces'
import { Gallery, Actions, StickyBuy } from '@/components/ProductClient'
import { ProductGrid } from '@/components/ProductCard'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ unavailable?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug)
  if (!p) return { title: 'Product not found' }
  const desc = (p.seoDescription || p.description || p.title).slice(0, 160)
  return {
    title: p.seoTitle || p.title, description: desc, alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.seoTitle || p.title, description: desc, images: p.images[0] ? [p.images[0].url] : [], type: 'website', url: `/product/${p.slug}` },
  }
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params; const sp = await searchParams
  const p = await getProductBySlug(slug)
  if (!p) notFound()
  const mk = MARKETPLACE_LABEL[p.marketplace] ?? p.marketplace
  const off = discountPct(p)
  const link = p.links[0]
  const unavailable = !!sp.unavailable || !link || link.status === 'EXPIRED' || link.status === 'BROKEN'
  const related = (await listProducts({ category: p.category?.slug, take: 5 })).items.filter(x => x.id !== p.id).slice(0, 4)
  const specs = Object.entries((p.specs ?? {}) as Record<string, string>)
  const url = `${siteUrl()}/product/${p.slug}`
  // Structured data only from verified, stored facts
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.description || undefined,
    image: p.images.map(i => i.url), ...(p.price != null && p.priceVerifiedAt ? { offers: { '@type': 'Offer', price: String(p.price), priceCurrency: p.currency, url } } : {}),
  }
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="mb-5 text-xs text-mute"><Link href="/" className="hover:underline">Home</Link>
        {p.category && <> / <Link href={`/category/${p.category.slug}`} className="hover:underline">{p.category.name}</Link></>}</nav>
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
        <Gallery images={p.images.map(i => ({ url: i.url, alt: i.alt }))} title={p.title} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          <span className="badge">{mk}</span>
          <h1 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">{p.title}</h1>
          {p.price != null ? (
            <p className="mt-4 flex items-baseline gap-3 text-2xl font-semibold">{inr(p.price, p.currency)}
              {off != null && <><span className="text-base font-normal text-mute line-through">{inr(p.originalPrice, p.currency)}</span><span className="badge badge-lime">{off}% off</span></>}</p>
          ) : <p className="mt-4 text-mute">Check the current price on {mk}.</p>}
          {p.priceVerifiedAt && <p className="mt-1 text-xs text-mute">Price last checked {p.priceVerifiedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Final price is set by {mk}.</p>}
          {p.availability && <p className="mt-1 text-xs text-mute">Availability: {p.availability}{p.availabilityCheckedAt && ` (checked ${p.availabilityCheckedAt.toLocaleDateString('en-IN')})`}</p>}
          <div className="mt-6"><Actions slug={p.slug} title={p.title} url={url} marketplace={mk} unavailable={unavailable} /></div>
          {p.description && <section className="mt-8 border-t border-line pt-6"><h2 className="label">About this product</h2><p className="whitespace-pre-line leading-relaxed">{p.description}</p></section>}
          {specs.length > 0 && <section className="mt-6 border-t border-line pt-6"><h2 className="label">Specifications</h2>
            <dl className="divide-y divide-line text-sm">{specs.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-mute">{k}</dt><dd className="text-right">{String(v)}</dd></div>)}</dl></section>}
        </div>
      </div>
      {related.length > 0 && <section className="mt-20"><h2 className="font-display text-2xl">{p.category ? `More in ${p.category.name}` : 'You may also like'}</h2><div className="mt-6"><ProductGrid items={related} /></div></section>}
      {!unavailable && <StickyBuy slug={p.slug} marketplace={mk} price={p.price != null ? inr(p.price, p.currency) : null} />}
    </div>
  )
}
