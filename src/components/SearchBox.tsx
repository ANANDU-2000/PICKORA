'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SearchIcon } from './icons'

type S = { slug: string; title: string; image?: string | null }
export function SearchBox({ onDone }: { onDone?: () => void }) {
  const [q, setQ] = useState(''); const [items, setItems] = useState<S[]>([]); const [open, setOpen] = useState(false)
  const r = useRouter(); const t = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    clearTimeout(t.current)
    if (q.trim().length < 2) { setItems([]); return }
    t.current = setTimeout(async () => {
      try { const res = await fetch('/api/suggest?q=' + encodeURIComponent(q)); setItems((await res.json()).items ?? []) } catch { setItems([]) }
    }, 200)
    return () => clearTimeout(t.current)
  }, [q])
  const go = (e: React.FormEvent) => { e.preventDefault(); if (q.trim()) { setOpen(false); onDone?.(); r.push('/search?q=' + encodeURIComponent(q.trim())) } }
  return (
    <form onSubmit={go} role="search" className="relative w-full">
      <label htmlFor="sq" className="sr-only">Search products</label>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute"><SearchIcon /></span>
      <input id="sq" value={q} onChange={e => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search products" autoComplete="off" className="input pl-10" />
      {open && items.length > 0 && (
        <ul className="card absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-auto shadow-sm">
          {items.map(i => (
            <li key={i.slug}><a href={`/product/${i.slug}`} onClick={onDone} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-sand">
              {i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" className="h-10 w-10 object-cover" />}
              <span className="line-clamp-1">{i.title}</span></a></li>
          ))}
          <li><button type="submit" className="w-full px-3 py-2 text-left text-sm font-semibold hover:bg-sand">See all results for “{q}”</button></li>
        </ul>
      )}
    </form>
  )
}
