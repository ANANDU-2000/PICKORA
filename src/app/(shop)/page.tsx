import Link from 'next/link'
import Image from 'next/image'
import { db } from '@/lib/db'
import { listProducts, trendingProducts, productsByIds, getSettings } from '@/lib/queries'
import { ProductGrid, Empty } from '@/components/ProductCard'
import { InstagramIcon, FacebookIcon, WhatsAppIcon, ArrowUpRight } from '@/components/icons'

type Cfg = Record<string, any>
export default async function Home() {
  const [sections, settings] = await Promise.all([db.homeSection.findMany({ where: { visible: true }, orderBy: { position: 'asc' } }), getSettings()])
  if (!sections.length) return <Empty title="Welcome to Pickora" body="The store owner hasn't set up the homepage yet." href="/products" />
  return (
    <>{await Promise.all(sections.map(async s => {
      const c = s.config as Cfg
      switch (s.type) {
        case 'hero': return (
          <section key={s.id} className="border-b border-line bg-sand">
            <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
              <div>
                {c.eyebrow && <p className="label">{c.eyebrow}</p>}
                <h1 className="font-display text-5xl leading-[1.02] sm:text-6xl">{s.heading || settings.tagline}</h1>
                {c.subheading && <p className="mt-5 max-w-md text-lg text-mute">{c.subheading}</p>}
                <Link href={c.ctaHref || '/products'} className="btn btn-primary mt-8">{c.ctaLabel || 'Shop the edit'} <ArrowUpRight /></Link>
              </div>
              <div className="relative aspect-[4/5] bg-paper md:aspect-square">
                {c.imageUrl ? <Image src={c.imageUrl} alt={c.imageAlt || ''} fill priority sizes="(min-width:768px) 50vw, 100vw" className="object-cover" />
                  : <div className="grid h-full place-items-center bg-lime font-display text-6xl">P</div>}
              </div>
            </div>
          </section>)
        case 'products': {
          const items = c.mode === 'manual' ? await productsByIds(c.productIds ?? [])
            : c.mode === 'trending' ? await trendingProducts(c.limit ?? 8)
            : c.mode === 'featured' ? (await listProducts({ sort: 'featured', take: c.limit ?? 8 })).items.filter(p => p.featured).concat([]).slice(0, c.limit ?? 8)
            : (await listProducts({ sort: 'newest', take: c.limit ?? 8 })).items
          if (!items.length) return null
          return (<section key={s.id} className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
            <div className="mb-6 flex items-end justify-between"><h2 className="font-display text-3xl">{s.heading}</h2><Link href="/products" className="text-sm font-semibold underline underline-offset-4">View all</Link></div>
            <ProductGrid items={items} /></section>)
        }
        case 'categories': {
          const cats = await db.category.findMany({ where: { enabled: true, deletedAt: null }, orderBy: { position: 'asc' }, take: c.limit ?? 6 })
          if (!cats.length) return null
          return (<section key={s.id} className="mx-auto max-w-7xl px-4 pt-16 sm:px-6"><h2 className="mb-6 font-display text-3xl">{s.heading}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{cats.map(k => (
              <Link key={k.id} href={`/category/${k.slug}`} className="pcard group relative block aspect-[4/5] overflow-hidden bg-sand">
                {k.imageUrl && <Image src={k.imageUrl} alt="" fill sizes="(min-width:1024px) 16vw, 50vw" className="object-cover" />}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 pt-10 text-sm font-semibold text-white">{k.name}</span></Link>))}</div></section>)
        }
        case 'collections': {
          const cols = await db.collection.findMany({ where: { enabled: true, deletedAt: null }, orderBy: { position: 'asc' }, take: c.limit ?? 3 })
          if (!cols.length) return null
          return (<section key={s.id} className="mx-auto max-w-7xl px-4 pt-16 sm:px-6"><h2 className="mb-6 font-display text-3xl">{s.heading}</h2>
            <div className="grid gap-4 md:grid-cols-3">{cols.map(k => (
              <Link key={k.id} href={`/collections/${k.slug}`} className="pcard group block"><div className="relative aspect-[4/3] overflow-hidden bg-sand">{k.imageUrl && <Image src={k.imageUrl} alt="" fill sizes="33vw" className="object-cover" />}</div>
                <h3 className="mt-3 font-display text-xl">{k.title}</h3>{k.subtitle && <p className="text-sm text-mute">{k.subtitle}</p>}</Link>))}</div></section>)
        }
        case 'banner': return (
          <section key={s.id} className="mx-auto mt-16 max-w-7xl px-4 sm:px-6"><Link href={c.href || '/products'} className="relative block overflow-hidden bg-ink text-paper">
            {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="100vw" className="object-cover opacity-50" />}
            <div className="relative px-6 py-14 sm:px-12"><h2 className="font-display text-3xl sm:text-4xl">{s.heading}</h2>{c.text && <p className="mt-2 max-w-lg text-paper/80">{c.text}</p>}</div></Link></section>)
        case 'social': {
          const links = [[settings.instagram, 'Instagram', <InstagramIcon key="i" />], [settings.facebook, 'Facebook', <FacebookIcon key="f" />], [settings.whatsapp, 'WhatsApp', <WhatsAppIcon key="w" />]] as const
          const on = links.filter(l => l[0])
          if (!on.length) return null
          return (<section key={s.id} className="mx-auto mt-16 max-w-7xl px-4 text-center sm:px-6"><h2 className="font-display text-3xl">{s.heading || 'Follow our finds'}</h2>
            <div className="mt-5 flex flex-wrap justify-center gap-3">{on.map(l => <a key={l[1]} href={l[0]} target="_blank" rel="noopener" className="btn">{l[2]} {l[1]}</a>)}</div></section>)
        }
        default: return null
      }
    }))}</>
  )
}
