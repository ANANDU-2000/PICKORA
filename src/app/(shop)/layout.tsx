import { Suspense } from 'react'
import { db } from '@/lib/db'
import { getSettings } from '@/lib/queries'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { Tracker } from '@/components/Tracker'

export const dynamic = 'force-dynamic'
const H = [{ label: 'Shop all', href: '/products' }, { label: 'Collections', href: '/collections' }, { label: 'About', href: '/about' }]
const F = [{ label: 'All products', href: '/products' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }, { label: 'Privacy policy', href: '/privacy' }, { label: 'Affiliate disclosure', href: '/affiliate-disclosure' }]

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [s, nav, cats] = await Promise.all([
    getSettings(), db.navLink.findMany({ where: { visible: true }, orderBy: { position: 'asc' } }),
    db.category.findMany({ where: { enabled: true, deletedAt: null }, orderBy: { position: 'asc' }, take: 5 }),
  ])
  const header = nav.filter(n => n.area === 'header').map(n => ({ label: n.label, href: n.href }))
  const footer = nav.filter(n => n.area === 'footer').map(n => ({ label: n.label, href: n.href }))
  const hl = header.length ? header : [...H.slice(0, 1), ...cats.map(c => ({ label: c.name, href: `/category/${c.slug}` })), ...H.slice(1)]
  return (
    <>
      {s.announcement && <div className="bg-ink px-4 py-2 text-center text-xs font-medium tracking-wide text-paper">{s.announcement}</div>}
      <Header links={hl} />
      <main id="main">{children}</main>
      <Footer s={s} links={footer.length ? footer : F} />
      <Suspense><Tracker /></Suspense>
    </>
  )
}
