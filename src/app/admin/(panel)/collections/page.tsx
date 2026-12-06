import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { saveCollection, deleteCollection } from '../../actions'
import { Confirm } from '@/components/AdminUI'

export const metadata = { title: 'Collections' }
function Form({ c, products }: { c?: { id: string; title: string; subtitle: string | null; imageUrl: string | null; enabled: boolean; products: { productId: string }[] }; products: { id: string; title: string }[] }) {
  return (
    <form action={saveCollection} className="grid gap-3">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label">Title</label><input name="title" required defaultValue={c?.title} className="input" /></div>
        <div><label className="label">Subtitle</label><input name="subtitle" defaultValue={c?.subtitle ?? ''} className="input" /></div>
        <div><label className="label">Cover image URL</label><input name="imageUrl" defaultValue={c?.imageUrl ?? ''} className="input" /></div>
      </div>
      <fieldset><legend className="label">Products in this collection</legend>
        <div className="grid max-h-56 gap-1 overflow-auto border border-line p-3 sm:grid-cols-2">{products.map(p => (
          <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="pid" value={p.id} defaultChecked={c?.products.some(x => x.productId === p.id)} /> <span className="line-clamp-1">{p.title}</span></label>))}
          {!products.length && <p className="text-sm text-mute">Add products first.</p>}</div></fieldset>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={c?.enabled ?? true} /> Enabled</label>
      <div><button className="btn btn-primary">{c ? 'Save collection' : 'Create collection'}</button></div>
    </form>
  )
}
export default async function Collections() {
  await requireUser('collections.manage')
  const [cols, products] = await Promise.all([db.collection.findMany({ where: { deletedAt: null }, orderBy: { position: 'asc' }, include: { products: { orderBy: { position: 'asc' } } } }), db.product.findMany({ where: { deletedAt: null }, select: { id: true, title: true }, orderBy: { title: 'asc' } })])
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl">Collections</h1>
      <div className="card mt-6 p-4"><Form products={products} /></div>
      <div className="mt-6 space-y-4">{cols.map(c => (<div key={c.id} className="card p-4"><Form c={c} products={products} />
        <form action={deleteCollection} className="mt-3"><input type="hidden" name="id" value={c.id} /><Confirm message="Delete this collection?">Delete</Confirm></form></div>))}</div>
    </div>
  )
}
