import Link from 'next/link'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { updateLink, checkLink } from '../../actions'
import { siteUrl } from '@/lib/util'

export const metadata = { title: 'Affiliate links' }
export default async function Links() {
  await requireUser('products.view')
  const links = await db.affiliateLink.findMany({ where: { product: { deletedAt: null } }, include: { product: { select: { title: true, slug: true } }, _count: { select: { clicks: true } } }, orderBy: { updatedAt: 'desc' }, take: 200 })
  return (
    <div>
      <h1 className="font-display text-3xl">Affiliate links</h1>
      <p className="mt-2 max-w-2xl text-sm text-mute">Buy buttons send people through the tracking URL first, then on to the affiliate URL. “Check now” only tests that the page still loads — some marketplaces block checks, in which case the status stays unverified.</p>
      <div className="mt-5 space-y-3">{links.map(l => (
        <div key={l.id} className="card p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/admin/products/${l.productId}`} className="font-semibold hover:underline">{l.product.title}</Link>
            <span className="text-mute">{l.marketplace} · {l._count.clicks} clicks · {l.lastVerifiedAt ? `verified ${l.lastVerifiedAt.toLocaleDateString('en-IN')}` : 'never verified'}</span></div>
          <p className="mt-2 break-all text-xs"><span className="text-mute">Tracking:</span> {siteUrl()}/go/{l.product.slug}</p>
          <p className="break-all text-xs"><span className="text-mute">Affiliate:</span> {l.affiliateUrl}</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <form action={updateLink} className="flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={l.id} />
              <select name="status" defaultValue={l.status} className="input w-auto"><option>UNVERIFIED</option><option>ACTIVE</option><option>EXPIRED</option><option>BROKEN</option></select>
              <input name="campaignSource" defaultValue={l.campaignSource ?? ''} placeholder="campaign source" className="input w-44" /><button className="btn btn-sm">Save</button></form>
            <form action={checkLink}><input type="hidden" name="id" value={l.id} /><button className="btn btn-sm">Check now</button></form>
          </div></div>))}
        {!links.length && <p className="text-mute">No links yet.</p>}</div>
    </div>
  )
}
