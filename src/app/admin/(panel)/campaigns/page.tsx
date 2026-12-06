import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { saveCampaign, toggleCampaign } from '../../actions'
import { siteUrl } from '@/lib/util'

export const metadata = { title: 'Campaigns' }
export default async function Campaigns() {
  await requireUser('campaigns.manage')
  const cs = await db.campaign.findMany({ orderBy: { createdAt: 'desc' }, include: { _count: { select: { clicks: true, views: true } } } })
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl">Campaigns</h1>
      <p className="mt-2 text-sm text-mute">Add <code>?c=campaign-slug</code> to any Pickora link. Visits and outbound clicks are then counted against the campaign.</p>
      <form action={saveCampaign} className="card mt-5 grid gap-3 p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <div><label className="label">Name</label><input name="name" required className="input" placeholder="Diwali reel" /></div>
        <div><label className="label">Source</label><select name="source" className="input"><option>instagram</option><option>facebook</option><option>whatsapp</option><option>other</option></select></div>
        <button className="btn btn-primary">Create</button></form>
      <div className="mt-5 space-y-3">{cs.map(c => (<div key={c.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <div><p className="font-semibold">{c.name} <span className="badge">{c.source}</span> {!c.active && <span className="badge">paused</span>}</p><p className="break-all text-xs text-mute">{siteUrl()}/?c={c.slug}</p></div>
        <div className="flex items-center gap-4"><span>{c._count.views} visits · {c._count.clicks} clicks</span><form action={toggleCampaign}><input type="hidden" name="id" value={c.id} /><button className="btn btn-sm">{c.active ? 'Pause' : 'Resume'}</button></form></div></div>))}
        {!cs.length && <p className="text-mute">No campaigns yet.</p>}</div>
    </div>
  )
}
