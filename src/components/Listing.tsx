import Link from 'next/link'
import { Suspense } from 'react'
import { db } from '@/lib/db'
import { listProducts, getCategories } from '@/lib/queries'
import { ProductGrid, Empty } from './ProductCard'
import { Filters } from './Filters'

export type SP = { q?: string; category?: string; marketplace?: string; sort?: string; page?: string }
export async function Listing({ sp, basePath, fixedCategory, collectionId, title, intro }: { sp: SP; basePath: string; fixedCategory?: string; collectionId?: string; title: string; intro?: string }) {
  const page = Math.max(1, parseInt(sp.page ?? '1') || 1)
  const [res, cats, mk] = await Promise.all([
    listProducts({ q: sp.q, category: fixedCategory ?? sp.category, marketplace: sp.marketplace, sort: sp.sort, page, take: 12, collectionId }),
    getCategories(),
    db.product.findMany({ where: { status: 'PUBLISHED', deletedAt: null }, select: { marketplace: true }, distinct: ['marketplace'] }),
  ])
  const qs = (p: number) => { const n = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); n.set('page', String(p)); return `${basePath}?${n}` }
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="font-display text-4xl">{title}</h1>
      {intro && <p className="mt-2 max-w-xl text-mute">{intro}</p>}
      <div className="mt-6 border-y border-line py-4"><Suspense><Filters categories={cats} marketplaces={mk.map(m => m.marketplace)} showCategory={!fixedCategory} /></Suspense></div>
      <p className="mt-4 text-sm text-mute" aria-live="polite">{res.total} {res.total === 1 ? 'product' : 'products'}</p>
      <div className="mt-6">{res.items.length ? <ProductGrid items={res.items} /> : <Empty title="Nothing here yet" body="Try a different search or clear the filters." href="/products" cta="Clear filters" />}</div>
      {res.pages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-4" aria-label="Pagination">
          {page > 1 && <Link className="btn" href={qs(page - 1)}>Previous</Link>}
          <span className="text-sm text-mute">Page {page} of {res.pages}</span>
          {page < res.pages && <Link className="btn" href={qs(page + 1)}>Next</Link>}
        </nav>)}
    </div>
  )
}
