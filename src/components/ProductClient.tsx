'use client'
import Image from 'next/image'
import { useState } from 'react'
import { ShareIcon, LinkIcon, WhatsAppIcon, InstagramIcon, ArrowUpRight } from './icons'

export function Gallery({ images, title }: { images: { url: string; alt: string | null }[]; title: string }) {
  const [i, setI] = useState(0)
  if (!images.length) return <div className="grid aspect-square place-items-center bg-sand text-mute">No image available</div>
  return (
    <div className="grid gap-3 md:grid-cols-[72px_1fr]">
      <div className="order-2 flex gap-2 overflow-x-auto md:order-1 md:flex-col" role="tablist" aria-label="Product images">
        {images.map((im, k) => (
          <button key={im.url} role="tab" aria-selected={k === i} aria-label={`Image ${k + 1}`} onClick={() => setI(k)}
            className={`relative h-16 w-16 shrink-0 overflow-hidden border ${k === i ? 'border-ink' : 'border-line'}`}>
            <Image src={im.url} alt="" fill sizes="64px" className="object-cover" /></button>
        ))}
      </div>
      <div className="relative order-1 aspect-square overflow-hidden bg-sand md:order-2">
        <Image key={images[i].url} src={images[i].url} alt={images[i].alt || title} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" priority />
      </div>
    </div>
  )
}

export function Actions({ slug, title, url, marketplace, unavailable }: { slug: string; title: string; url: string; marketplace: string; unavailable?: boolean }) {
  const [copied, setCopied] = useState('')
  const flash = (m: string) => { setCopied(m); setTimeout(() => setCopied(''), 1800) }
  const copy = async (u: string, m: string) => { try { await navigator.clipboard.writeText(u); flash(m) } catch { flash('Copy failed') } }
  const log = (k: string) => { try { navigator.sendBeacon('/api/event', new Blob([JSON.stringify({ name: k, slug })], { type: 'application/json' })) } catch {} }
  const share = async () => {
    log('share')
    if (navigator.share) { try { await navigator.share({ title, url }); return } catch {} }
    copy(url, 'Link copied')
  }
  return (
    <>
      {unavailable
        ? <p className="border border-line bg-sand p-3 text-sm">This marketplace link is currently unavailable. Please check back soon.</p>
        : <a href={`/go/${slug}`} rel="sponsored nofollow noopener" target="_blank" className="btn btn-lime w-full py-4 text-base">Buy on {marketplace} <ArrowUpRight /></a>}
      <p className="mt-2 text-xs text-mute">You’ll complete your purchase on {marketplace}. Pickora earns a commission from qualifying purchases at no cost to you.</p>
      <div className="mt-5 flex flex-wrap gap-2" aria-live="polite">
        <button onClick={share} className="btn btn-sm"><ShareIcon /> Share</button>
        <a onClick={() => log('share_whatsapp')} href={`https://wa.me/?text=${encodeURIComponent(title + ' ' + url)}`} target="_blank" rel="noopener" className="btn btn-sm"><WhatsAppIcon /> WhatsApp</a>
        <button onClick={() => { copy(url, 'Link copied — paste it in Instagram') ; log('share_instagram') }} className="btn btn-sm"><InstagramIcon /> Instagram</button>
        <button onClick={() => copy(url, 'Link copied')} className="btn btn-sm"><LinkIcon /> Copy link</button>
        {copied && <span className="self-center text-xs font-semibold">{copied}</span>}
      </div>
    </>
  )
}

export function StickyBuy({ slug, marketplace, price }: { slug: string; marketplace: string; price: string | null }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-paper px-4 py-3 lg:hidden" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
      {price && <span className="text-lg font-semibold">{price}</span>}
      <a href={`/go/${slug}`} rel="sponsored nofollow noopener" target="_blank" className="btn btn-lime flex-1">Buy on {marketplace} <ArrowUpRight /></a>
    </div>
  )
}
