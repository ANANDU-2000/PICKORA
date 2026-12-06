import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { saveSocial, saveDM, deleteDM } from '../../actions'
import { generateCaption } from '@/lib/import/gemini'
import { siteUrl, inr } from '@/lib/util'
import { CopyButton } from '@/components/CopyButton'

export const metadata = { title: 'Social & DMs' }
export default async function Social({ searchParams }: { searchParams: Promise<{ product?: string; campaign?: string }> }) {
  await requireUser('social.manage'); const sp = await searchParams
  const [accounts, templates, logs, products, campaigns] = await Promise.all([
    db.socialAccount.findMany(), db.dMTemplate.findMany({ orderBy: { createdAt: 'desc' } }), db.dMLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    db.product.findMany({ where: { status: 'PUBLISHED', deletedAt: null }, select: { id: true, title: true, slug: true, price: true, currency: true }, orderBy: { title: 'asc' } }),
    db.campaign.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
  ])
  const sel = products.find(p => p.id === sp.product)
  const camp = campaigns.find(c => c.slug === sp.campaign)
  const share = sel ? `${siteUrl()}/product/${sel.slug}${camp ? `?c=${camp.slug}` : ''}` : null
  const gen = sel && share ? generateCaption({ title: sel.title, price: inr(sel.price, sel.currency), url: share }) : null
  const connected = !!process.env.META_PAGE_ACCESS_TOKEN && !!process.env.META_VERIFY_TOKEN
  return (
    <div className="max-w-4xl space-y-10">
      <h1 className="font-display text-3xl">Social &amp; DMs</h1>

      <section><h2 className="font-display text-xl">Share a product</h2>
        <form className="mt-3 flex flex-wrap items-end gap-2"><div><label className="label">Product</label><select name="product" defaultValue={sp.product} className="input"><option value="">Choose…</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
          <div><label className="label">Campaign (optional)</label><select name="campaign" defaultValue={sp.campaign} className="input"><option value="">None</option>{campaigns.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></div><button className="btn btn-primary">Generate</button></form>
        {share && gen && <div className="card mt-4 space-y-3 p-4 text-sm">
          <div><p className="label">Share link{camp && ' (campaign tracked)'}</p><p className="break-all">{share}</p><CopyButton text={share} label="Copy link" /></div>
          <div><p className="label">Caption</p><pre className="whitespace-pre-wrap font-sans">{gen.caption}</pre><CopyButton text={gen.caption} label="Copy caption" /></div>
          <div><p className="label">Hashtags</p><p>{gen.hashtags.join(' ')}</p><CopyButton text={gen.hashtags.join(' ')} label="Copy hashtags" /></div>
          <p className="text-xs text-mute">Captions are template-based. Edit freely before posting, and keep the affiliate disclosure.</p></div>}
      </section>

      <section><h2 className="font-display text-xl">Social profiles</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">{(['instagram', 'facebook', 'whatsapp'] as const).map(pl => { const a = accounts.find(x => x.platform === pl); return (
          <form key={pl} action={saveSocial} className="card space-y-2 p-4"><input type="hidden" name="platform" value={pl} />
            <p className="font-semibold capitalize">{pl} {a && <span className="badge">saved</span>}</p>
            <input name="handle" required placeholder="@handle or number" defaultValue={a?.handle} className="input" /><input name="url" type="url" placeholder="https://…" defaultValue={a?.url ?? ''} className="input" />
            {pl !== 'whatsapp' && <input name="externalId" placeholder="Meta account ID (for DMs)" defaultValue={a?.externalId ?? ''} className="input" />}
            <button className="btn btn-sm">Save</button></form>) })}</div>
      </section>

      <section><h2 className="font-display text-xl">Instagram DM auto-replies</h2>
        <p className={`mt-2 border p-3 text-sm ${connected ? 'border-ink bg-lime' : 'border-line bg-sand'}`}>{connected ? 'Meta credentials are configured. Replies are sent only for approved keyword rules, to people who messaged you first.' : 'Not connected. Rules are saved but nothing is sent until META_PAGE_ACCESS_TOKEN and META_VERIFY_TOKEN are set and your Meta app has Instagram messaging permission approved. Webhook URL: '}{!connected && <code>{siteUrl()}/api/meta/webhook</code>}</p>
        <div className="mt-4 space-y-3">{[...templates, null].map(t => (
          <form key={t?.id ?? 'new'} action={saveDM} className="card grid gap-3 p-4 sm:grid-cols-2">{t && <input type="hidden" name="id" value={t.id} />}
            <div><label className="label">Rule name</label><input name="name" required defaultValue={t?.name} className="input" placeholder="Price question" /></div>
            <div><label className="label">Keywords (comma separated)</label><input name="keywords" defaultValue={t?.keywords.join(', ')} className="input" placeholder="price, link, where to buy" /></div>
            <div className="sm:col-span-2"><label className="label">Reply — use {'{product_url}'}</label><textarea name="reply" required defaultValue={t?.reply ?? 'Hey! Here’s the product link: {product_url}'} className="input min-h-20" /></div>
            <div><label className="label">Product for {'{product_url}'}</label><select name="productId" defaultValue={t?.productId ?? ''} className="input"><option value="">Store homepage</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
            <div className="flex flex-wrap items-center gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={t?.enabled ?? true} /> Enabled</label><label className="flex items-center gap-2"><input type="checkbox" name="isWelcome" defaultChecked={t?.isWelcome} /> Welcome message</label></div>
            <div className="flex gap-2 sm:col-span-2"><button className="btn btn-sm btn-primary">{t ? 'Save rule' : 'Add rule'}</button>
              {t && <button formAction={deleteDM} formNoValidate className="btn btn-sm btn-danger">Delete</button>}</div></form>))}</div>
        <h3 className="mt-6 font-semibold">Message log</h3>
        {logs.length ? <table className="card mt-2 w-full text-left text-xs"><thead className="border-b border-line text-mute"><tr><th className="p-2">Time</th><th>Incoming</th><th>Status</th><th>Detail</th></tr></thead>
          <tbody>{logs.map(l => <tr key={l.id} className="border-b border-line"><td className="p-2">{l.createdAt.toLocaleString('en-IN')}</td><td className="line-clamp-1">{l.incoming}</td><td>{l.status}</td><td>{l.error ?? l.reply}</td></tr>)}</tbody></table>
          : <p className="mt-2 text-sm text-mute">No messages yet.</p>}
      </section>
    </div>
  )
}
