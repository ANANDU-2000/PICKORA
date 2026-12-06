import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'

export const metadata = { title: 'Activity log' }
export default async function Audit() {
  await requireUser('audit.view')
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { user: { select: { name: true } } } })
  return (
    <div><h1 className="font-display text-3xl">Activity log</h1>
      <div className="mt-5 overflow-x-auto"><table className="card w-full min-w-[600px] text-left text-sm"><thead className="border-b border-line text-xs uppercase text-mute"><tr><th className="p-3">Time</th><th>Who</th><th>Action</th><th>Target</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} className="border-b border-line"><td className="p-3 whitespace-nowrap">{r.createdAt.toLocaleString('en-IN')}</td><td>{r.user?.name ?? '—'}</td><td>{r.action}</td><td className="text-mute">{r.entity} {r.entityId?.slice(0, 8)}</td></tr>)}</tbody></table></div></div>
  )
}
