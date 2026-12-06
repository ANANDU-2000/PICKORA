'use client'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'

export function Filters({ categories, marketplaces, showCategory }: { categories: { slug: string; name: string }[]; marketplaces: string[]; showCategory: boolean }) {
  const r = useRouter(); const path = usePathname(); const sp = useSearchParams()
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp.toString()); v ? n.set(k, v) : n.delete(k); n.delete('page'); r.push(`${path}?${n}`) }
  return (
    <div className="flex flex-wrap gap-3">
      {showCategory && <div><label className="label" htmlFor="f-cat">Category</label>
        <select id="f-cat" className="input" value={sp.get('category') ?? ''} onChange={e => set('category', e.target.value)}><option value="">All</option>{categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>}
      {marketplaces.length > 1 && <div><label className="label" htmlFor="f-mk">Marketplace</label>
        <select id="f-mk" className="input" value={sp.get('marketplace') ?? ''} onChange={e => set('marketplace', e.target.value)}><option value="">All</option>{marketplaces.map(m => <option key={m} value={m}>{m}</option>)}</select></div>}
      <div><label className="label" htmlFor="f-sort">Sort</label>
        <select id="f-sort" className="input" value={sp.get('sort') ?? 'featured'} onChange={e => set('sort', e.target.value)}>
          <option value="featured">Featured</option><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></div>
    </div>
  )
}
