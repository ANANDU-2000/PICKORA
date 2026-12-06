import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { requireUser, can } from '@/lib/auth'
import { saveProduct, refreshFromSource, regenerateAi } from '../../../actions'
import { ActionForm, Submit } from '@/components/AdminUI'
import { aiConfigured } from '@/lib/import/gemini'
import { siteUrl } from '@/lib/util'

type SP = Record<string, string | undefined>
export const metadata = { title: 'Edit product' }

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const user = await requireUser('products.edit')
  const { id } = await params; const sp = await searchParams
  const isNew = id === 'new'
  const p = isNew ? null : await db.product.findFirst({ where: { id, deletedAt: null }, include: { images: { orderBy: { position: 'asc' } }, links: { where: { isPrimary: true } }, imports: { orderBy: { createdAt: 'desc' }, take: 1 } } })
  if (!isNew && !p) notFound()
  const cats = await db.category.findMany({ where: { deletedAt: null }, orderBy: { position: 'asc' } })
  const canPublish = await can(user, 'products.publish')
  const link = p?.links[0]
  const imp = p?.imports[0]
  const specsText = Object.entries((p?.specs ?? {}) as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join('\n')
  const inputDate = p?.publishAt ? new Date(p.publishAt.getTime() - p.publishAt.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
  const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (<div><label className="label">{label}</label>{children}{hint && <p className="mt-1 text-xs text-mute">{hint}</p>}</div>)
  return (
    <div className="max-w-5xl">
      <Link href="/admin/products" className="text-sm underline">← Products</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="font-display text-3xl">{isNew ? 'New product' : 'Edit product'}</h1>{p && <span className="badge">{p.status}</span>}</div>

      {sp.saved && <p role="status" className="mt-4 border border-ink bg-lime p-3 text-sm">Saved.</p>}
      {sp.imported === 'ok' && <p role="status" className="mt-4 border border-ink bg-lime p-3 text-sm">Imported from the page’s public details{sp.missing ? `. Not found: ${sp.missing}. Please fill these in.` : '.'} Review everything, then publish.</p>}
      {sp.imported === 'failed' && <p role="alert" className="mt-4 border border-danger p-3 text-sm text-danger"><b>Extraction failed.</b> {sp.reason} A blank draft was created with your link — fill in the details below.</p>}
      {sp.imported === 'manual' && <p role="status" className="mt-4 border border-line bg-sand p-3 text-sm">Manual entry: a draft was created with your link.</p>}
      {sp.ai && <p role="alert" className="mt-4 border border-line bg-sand p-3 text-sm">AI description unavailable: {sp.ai}</p>}
      {sp.aiok && <p role="status" className="mt-4 border border-ink bg-lime p-3 text-sm">AI suggestion updated below.</p>}
      {sp.refresh === 'ok' && <p role="status" className="mt-4 border border-ink bg-lime p-3 text-sm">Checked source. Filled empty fields: {sp.filled || 'none'}. {sp.differs ? `Source differs from your values for: ${sp.differs} (kept yours).` : ''}</p>}
      {sp.refresh === 'failed' && <p role="alert" className="mt-4 border border-danger p-3 text-sm text-danger">Could not re-check the source: {sp.reason}</p>}
      {imp && imp.status !== 'SUCCESS' && imp.error && !sp.imported && <p className="mt-4 text-xs text-mute">Last import: {imp.status} — {imp.error}</p>}
      {imp && <p className="mt-2 text-xs text-mute">Source: {imp.sourceUrl} · extracted {imp.extractedAt.toLocaleString('en-IN')}</p>}

      <ActionForm action={saveProduct} className="mt-6 grid gap-8 lg:grid-cols-[1fr_300px]">
        <input type="hidden" name="id" value={p?.id ?? ''} />
        <div className="space-y-5">
          <Field label="Title"><input name="title" required defaultValue={p?.title} className="input" /></Field>
          <Field label="Description" hint="Shown on the product page. Never state prices, ratings or claims you haven’t verified.">
            <textarea name="description" defaultValue={p?.description} className="input min-h-40" /></Field>
          {p?.aiDescription && <div className="border border-line bg-sand p-4 text-sm"><p className="label">AI suggestion (not published unless you copy it)</p><p className="whitespace-pre-line">{p.aiDescription}</p></div>}
          <Field label="Image URLs (one per line, first is the main image)"><textarea name="images" defaultValue={p?.images.map(i => i.url).join('\n')} className="input min-h-32 font-mono text-xs" placeholder="https://…" /></Field>
          {p && p.images.length > 0 && <div className="flex flex-wrap gap-2">{p.images.map(i => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i.id} src={i.url} alt="" className="h-20 w-20 object-cover" />)}</div>}
          <Field label="Specifications (Key: Value, one per line)"><textarea name="specs" defaultValue={specsText} className="input font-mono text-xs" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Marketplace"><select name="marketplace" defaultValue={p?.marketplace ?? 'meesho'} className="input"><option value="meesho">Meesho</option><option value="amazon">Amazon</option><option value="flipkart">Flipkart</option><option value="other">Other</option></select></Field>
            <Field label="Category"><select name="categoryId" defaultValue={p?.categoryId ?? ''} className="input"><option value="">— none —</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          </div>
          <Field label="Affiliate URL (used by the Buy button)"><input name="affiliateUrl" required defaultValue={link?.affiliateUrl} className="input" /></Field>
          {link && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirmLink" /> I confirm this is my affiliate link (required only if you changed it)</label>}
          <Field label="Original product URL (optional)"><input name="originalUrl" defaultValue={link?.originalUrl} className="input" /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price (₹)"><input name="price" inputMode="decimal" defaultValue={p?.price?.toString()} className="input" /></Field>
            <Field label="Original price (₹)" hint="Only if the marketplace shows a higher MRP."><input name="originalPrice" inputMode="decimal" defaultValue={p?.originalPrice?.toString()} className="input" /></Field>
            <Field label="Availability note"><input name="availability" defaultValue={p?.availability ?? ''} placeholder="In stock" className="input" /></Field>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="priceVerified" className="mt-1" defaultChecked={false} /> <span>I checked these prices on the marketplace today. <span className="text-mute">Discount badges only show for verified prices.{p?.priceVerifiedAt && ` Last verified ${p.priceVerifiedAt.toLocaleDateString('en-IN')}.`}</span></span></label>
          <Field label="Tags (comma separated)"><input name="tags" defaultValue={p?.tags.join(', ')} className="input" /></Field>
          <details className="card p-4"><summary className="cursor-pointer text-sm font-semibold">SEO</summary><div className="mt-4 space-y-4">
            <Field label="Slug"><input name="slug" defaultValue={p?.slug} className="input" /></Field>
            <Field label="SEO title"><input name="seoTitle" defaultValue={p?.seoTitle ?? ''} className="input" /></Field>
            <Field label="Meta description"><textarea name="seoDescription" defaultValue={p?.seoDescription ?? ''} className="input min-h-20" /></Field></div></details>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="card space-y-3 p-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={p?.featured} /> Featured</label>
            <Field label="Schedule (optional)" hint="Published products stay hidden until this time."><input type="datetime-local" name="publishAt" defaultValue={inputDate} className="input" /></Field>
            <Submit name="intent" value="draft" className="btn w-full">Save draft</Submit>
            {canPublish && <Submit name="intent" value="publish" className="btn btn-lime w-full">Approve &amp; publish</Submit>}
            {canPublish && p && <Submit name="intent" value="reject" className="btn btn-danger w-full">Reject</Submit>}
          </div>
          {p?.status === 'PUBLISHED' && <a className="btn w-full" target="_blank" href={`${siteUrl()}/product/${p.slug}`}>View live page ↗</a>}
        </aside>
      </ActionForm>

      {p && <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
        <form action={refreshFromSource}><input type="hidden" name="id" value={p.id} /><button className="btn btn-sm">Re-check source (fills empty fields only)</button></form>
        <form action={regenerateAi}><input type="hidden" name="id" value={p.id} /><button className="btn btn-sm" disabled={!aiConfigured()}>Regenerate AI description</button></form>
      </div>}
    </div>
  )
}
