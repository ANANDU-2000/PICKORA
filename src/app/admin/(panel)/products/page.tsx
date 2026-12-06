import Link from 'next/link'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { productAction } from '../../actions'
import { Confirm } from '@/components/AdminUI'
import { inr } from '@/lib/util'
import type { Prisma } from '@prisma/client'

export const metadata = { title: 'Products' }
const STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'ARCHIVED']
export default async function Products({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; published?: string; error?: string }> }) {
  await requireUser('products.view'); const sp = await searchParams
  const where: Prisma.ProductWhereInput = { deletedAt: null }
  if (sp.status && STATUSES.includes(sp.status)) where.status = sp.status as 'DRAFT'
  if (sp.q) where.title = { contains: sp.q, mode: 'insensitive' }
  const items = await db.product.findMany({ where, orderBy: [{ position: 'asc' }, { createdAt: 'desc' }], include: { images: { take: 1, orderBy: { position: 'asc' } }, category: true, _count: { select: { clicks: true, views: true } } }, take: 200 })
  const Btn = ({ id, op, children, c }: { id: string; op: string; children: React.ReactNode; c?: string }) => (
    <form action={productAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /><button className={c ?? 'btn btn-sm'}>{children}</button></form>)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl">Products</h1><Link href="/admin/import" className="btn btn-primary">Add product</Link></div>
      {sp.published && <p role="status" className="mt-4 border border-ink bg-lime p-3 text-sm">Published. <Link className="underline" href="/products">View the store</Link></p>}
      {sp.error && <p role="alert" className="mt-4 border border-danger p-3 text-sm text-danger">{sp.error}</p>}
      <form className="mt-5 flex flex-wrap gap-2"><input name="q" defaultValue={sp.q} placeholder="Search title" className="input max-w-xs" />
        <select name="status" defaultValue={sp.status ?? ''} className="input max-w-[11rem]"><option value="">All statuses</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select><button className="btn">Filter</button></form>
      <div className="mt-5 overflow-x-auto"><table className="card w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase text-mute"><tr><th className="p-3">Product</th><th>Status</th><th>Price</th><th>Views</th><th>Clicks</th><th className="pr-3 text-right">Actions</th></tr></thead>
        <tbody>{items.map(p => (
          <tr key={p.id} className="border-b border-line align-top">
            <td className="p-3"><div className="flex items-center gap-3">{p.images[0] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0].url} alt="" className="h-12 w-12 object-cover" /> : <div className="h-12 w-12 bg-sand" />}
              <div><Link href={`/admin/products/${p.id}`} className="font-semibold hover:underline">{p.title}</Link><p className="text-xs text-mute">{p.marketplace}{p.category && ` · ${p.category.name}`}{p.featured && ' · ★ featured'}</p></div></div></td>
            <td><span className={`badge ${p.status === 'PUBLISHED' ? 'badge-lime' : ''}`}>{p.status}</span></td>
            <td>{inr(p.price, p.currency) ?? '—'}</td><td>{p._count.views}</td><td>{p._count.clicks}</td>
            <td className="pr-3"><div className="flex flex-wrap justify-end gap-1">
              <Btn id={p.id} op="up">↑</Btn><Btn id={p.id} op="down">↓</Btn>
              {p.status === 'PUBLISHED' ? <Btn id={p.id} op="unpublish">Unpublish</Btn> : <Btn id={p.id} op="publish">Publish</Btn>}
              <Btn id={p.id} op="feature">{p.featured ? 'Unfeature' : 'Feature'}</Btn><Btn id={p.id} op="duplicate">Duplicate</Btn><Btn id={p.id} op="archive">Archive</Btn>
              <form action={productAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value="delete" /><Confirm message="Delete this product? It will be hidden from the store.">Delete</Confirm></form>
            </div></td></tr>))}
          {!items.length && <tr><td colSpan={6} className="p-8 text-center text-mute">No products yet. <Link className="underline" href="/admin/import">Add your first one.</Link></td></tr>}
        </tbody></table></div>
    </div>
  )
}
