import Link from 'next/link'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { parseRange, getStats } from '@/lib/stats'
import { aiConfigured } from '@/lib/import/gemini'

export const metadata = { title: 'Overview' }
export default async function Overview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser(); const sp = await searchParams
  const r = parseRange({ range: '7d' })
  const [st, drafts, broken] = await Promise.all([getStats(r), db.product.count({ where: { status: { in: ['DRAFT', 'PENDING'] }, deletedAt: null } }), db.affiliateLink.count({ where: { status: { in: ['EXPIRED', 'BROKEN'] } } })])
  const cards: [string, string | number, string?][] = [
    ['Published products', st.published], ['Unique visitors (7d)', st.visitors], ['Product views (7d)', st.views], ['Outbound clicks (7d)', st.clicks],
    ['Click-through rate', st.ctr == null ? '—' : st.ctr.toFixed(1) + '%', 'clicks ÷ product views'],
  ]
  return (
    <div className="max-w-6xl">
      <h1 className="font-display text-3xl">Welcome back, {user.name.split(' ')[0]}</h1>
      {sp.denied && <p role="alert" className="mt-4 border border-danger p-3 text-sm text-danger">You don’t have permission for that page.</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([l, v, h]) => <div key={l} className="card p-4"><p className="label">{l}</p><p className="text-3xl font-semibold">{v}</p>{h && <p className="text-xs text-mute">{h}</p>}</div>)}
      </div>
      <p className="mt-3 text-xs text-mute">Clicks are outbound clicks tracked on Pickora. They are not confirmed sales or commission — check your affiliate network reports for those.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Link href="/admin/import" className="card p-5 hover:bg-sand"><p className="font-display text-xl">Add a product →</p><p className="mt-1 text-sm text-mute">Paste an affiliate URL and review the result.</p></Link>
        <Link href="/admin/products?status=DRAFT" className="card p-5 hover:bg-sand"><p className="font-display text-xl">{drafts} drafts →</p><p className="mt-1 text-sm text-mute">Waiting for review or publishing.</p></Link>
        <Link href="/admin/links" className="card p-5 hover:bg-sand"><p className="font-display text-xl">{broken} link issues →</p><p className="mt-1 text-sm text-mute">Expired or broken affiliate links.</p></Link>
      </div>
      <section className="card mt-8 p-5"><h2 className="font-display text-xl">Integration status</h2>
        <ul className="mt-3 space-y-1 text-sm">
          <li>AI descriptions (Gemini): <b>{aiConfigured() ? 'key configured' : 'not configured'}</b></li>
          <li>Instagram DMs (Meta): <b>{process.env.META_PAGE_ACCESS_TOKEN ? 'token configured' : 'not connected'}</b></li>
          <li>Image uploads: <b>{process.env.BLOB_READ_WRITE_TOKEN ? 'enabled' : 'use image URLs'}</b></li>
        </ul></section>
    </div>
  )
}
