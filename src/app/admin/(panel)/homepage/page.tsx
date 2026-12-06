import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { saveSection, sectionAction } from '../../actions'
import { Confirm } from '@/components/AdminUI'

export const metadata = { title: 'Homepage builder' }
const TYPES: Record<string, string> = { hero: 'Hero', products: 'Product row', categories: 'Category tiles', collections: 'Collections', banner: 'Promo banner', social: 'Social links' }
type Cfg = Record<string, any>

function SectionForm({ s, products }: { s?: { id: string; type: string; heading: string | null; visible: boolean; config: unknown }; products: { id: string; title: string }[] }) {
  const c = (s?.config ?? {}) as Cfg
  const t = s?.type
  const F = ({ k, label, ph }: { k: string; label: string; ph?: string }) => <div><label className="label">{label}</label><input name={k} defaultValue={c[k] ?? ''} placeholder={ph} className="input" /></div>
  return (
    <form action={saveSection} className="grid gap-3">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {s ? <input type="hidden" name="type" value={s.type} /> : <div><label className="label">Section type</label><select name="type" className="input">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}
        <div><label className="label">Heading</label><input name="heading" defaultValue={s?.heading ?? ''} className="input" /></div>
      </div>
      {(!s || t === 'hero') && <div className="grid gap-3 sm:grid-cols-2"><F k="eyebrow" label="Eyebrow (hero)" /><F k="subheading" label="Subheading (hero)" /><F k="ctaLabel" label="Button text (hero)" /><F k="ctaHref" label="Button link (hero)" ph="/products" /></div>}
      {(!s || t === 'hero' || t === 'banner') && <div className="grid gap-3 sm:grid-cols-2"><F k="imageUrl" label="Image URL (hero/banner)" /><F k="imageAlt" label="Image alt text" /></div>}
      {(!s || t === 'banner') && <div className="grid gap-3 sm:grid-cols-2"><F k="text" label="Banner text" /><F k="href" label="Banner link" ph="/category/…" /></div>}
      {(!s || t === 'products') && <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label">Product source</label><select name="mode" defaultValue={c.mode ?? 'recent'} className="input"><option value="recent">Recently added</option><option value="trending">Trending (by real views)</option><option value="featured">Featured</option><option value="manual">Hand-picked</option></select></div>
        <F k="limit" label="How many (1–24)" ph="8" />
        <div><label className="label">Hand-picked (if chosen)</label><select name="productIds" multiple defaultValue={c.productIds ?? []} className="input min-h-24">{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div></div>}
      {(!s || t === 'categories' || t === 'collections') && <F k="limit" label="How many to show (categories/collections)" ph="6" />}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="visible" defaultChecked={s?.visible ?? true} /> Visible on homepage</label>
      <div><button className="btn btn-primary">{s ? 'Save section' : 'Add section'}</button></div>
    </form>
  )
}
export default async function Homepage() {
  await requireUser('homepage.manage')
  const [sections, products] = await Promise.all([db.homeSection.findMany({ orderBy: { position: 'asc' } }), db.product.findMany({ where: { deletedAt: null, status: 'PUBLISHED' }, select: { id: true, title: true } })])
  const A = ({ id, op, children, c }: { id: string; op: string; children: React.ReactNode; c?: string }) => <form action={sectionAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /><button className={c ?? 'btn btn-sm'}>{children}</button></form>
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl">Homepage builder</h1>
      <p className="mt-2 text-sm text-mute">Sections appear on the homepage top to bottom. Reorder, hide or edit them — no code needed.</p>
      <ol className="mt-6 space-y-3">{sections.map((s, i) => (
        <li key={s.id} className="card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><p><span className="badge mr-2">{i + 1}</span><b>{TYPES[s.type] ?? s.type}</b> {s.heading && <span className="text-mute">— {s.heading}</span>} {!s.visible && <span className="badge ml-2">hidden</span>}</p>
            <div className="flex gap-1"><A id={s.id} op="up">↑</A><A id={s.id} op="down">↓</A><A id={s.id} op="toggle">{s.visible ? 'Hide' : 'Show'}</A></div></div>
          <details className="mt-3"><summary className="cursor-pointer text-sm underline">Edit</summary><div className="mt-3"><SectionForm s={s} products={products} />
            <div className="mt-3"><form action={sectionAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="delete" /><Confirm message="Remove this section?">Remove section</Confirm></form></div></div></details>
        </li>))}</ol>
      <div className="card mt-6 p-4"><h2 className="font-display text-xl">Add a section</h2><div className="mt-3"><SectionForm products={products} /></div></div>
    </div>
  )
}
