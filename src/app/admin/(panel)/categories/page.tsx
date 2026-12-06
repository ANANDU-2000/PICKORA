import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { saveCategory, categoryAction } from '../../actions'
import { Confirm } from '@/components/AdminUI'

export const metadata = { title: 'Categories' }
export default async function Categories() {
  await requireUser('categories.manage')
  const cats = await db.category.findMany({ where: { deletedAt: null }, orderBy: { position: 'asc' }, include: { _count: { select: { products: true } } } })
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl">Categories</h1>
      <form action={saveCategory} className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
        <div><label className="label">Name</label><input name="name" required className="input" /></div>
        <div><label className="label">Image URL</label><input name="imageUrl" className="input" placeholder="https://…" /></div>
        <div className="self-end"><input type="hidden" name="enabled" value="on" /><button className="btn btn-primary">Add category</button></div>
      </form>
      <ul className="mt-6 space-y-3">{cats.map(c => (
        <li key={c.id} className="card p-4">
          <form action={saveCategory} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <input type="hidden" name="id" value={c.id} />
            <div><label className="label">Name</label><input name="name" defaultValue={c.name} className="input" /></div>
            <div><label className="label">Image URL</label><input name="imageUrl" defaultValue={c.imageUrl ?? ''} className="input" /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={c.enabled} /> Enabled</label>
            <button className="btn btn-sm">Save</button>
          </form>
          <div className="mt-3 flex items-center gap-2 text-xs text-mute"><span>{c._count.products} products · /category/{c.slug}</span>
            {(['up', 'down'] as const).map(op => <form key={op} action={categoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value={op} /><button className="btn btn-sm">{op === 'up' ? '↑' : '↓'}</button></form>)}
            <form action={categoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="delete" /><Confirm message="Delete this category? Products keep existing but become uncategorised.">Delete</Confirm></form></div>
        </li>))}
        {!cats.length && <p className="text-mute">No categories yet.</p>}
      </ul>
    </div>
  )
}
