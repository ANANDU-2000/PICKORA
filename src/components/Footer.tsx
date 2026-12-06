import Link from 'next/link'
import { Logo, InstagramIcon, FacebookIcon, WhatsAppIcon } from './icons'
import type { SiteSettings } from '@/lib/queries'

export function Footer({ s, links }: { s: SiteSettings; links: { label: string; href: string }[] }) {
  return (
    <footer className="mt-24 border-t border-line bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="text-paper [&_svg_rect]:fill-paper [&_svg_path]:stroke-ink"><Logo /></div>
          <p className="mt-3 max-w-xs text-sm text-paper/70">{s.tagline}</p>
          <div className="mt-5 flex gap-3">
            {s.instagram && <a href={s.instagram} aria-label="Instagram" className="grid h-10 w-10 place-items-center border border-paper/30 hover:bg-lime hover:text-ink"><InstagramIcon /></a>}
            {s.facebook && <a href={s.facebook} aria-label="Facebook" className="grid h-10 w-10 place-items-center border border-paper/30 hover:bg-lime hover:text-ink"><FacebookIcon /></a>}
            {s.whatsapp && <a href={s.whatsapp} aria-label="WhatsApp" className="grid h-10 w-10 place-items-center border border-paper/30 hover:bg-lime hover:text-ink"><WhatsAppIcon /></a>}
          </div>
        </div>
        <nav aria-label="Footer" className="grid content-start gap-2 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-paper/50">Explore</p>
          {links.map(l => <Link key={l.href + l.label} href={l.href} className="hover:underline">{l.label}</Link>)}
        </nav>
        <div className="text-sm text-paper/70">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-paper/50">Affiliate disclosure</p>
          Pickora earns a commission from qualifying purchases made through links on this site, at no extra cost to you. Prices and availability are set by the marketplace and may change. <Link href="/affiliate-disclosure" className="underline">Read more</Link>.
        </div>
      </div>
      <div className="border-t border-paper/15 py-4 text-center text-xs text-paper/50">© {new Date().getFullYear()} Pickora</div>
    </footer>
  )
}
