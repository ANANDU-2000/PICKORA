import { requireUser } from '@/lib/auth'
import { parseRange, getStats } from '@/lib/stats'

export const metadata = { title: 'Analytics' }
type SP = { range?: string; from?: string; to?: string }
const RANGES: [string, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days']]

function Bars({ data, keyName, label }: { data: { day: string; [k: string]: number | string }[]; keyName: string; label: string }) {
  const max = Math.max(1, ...data.map(d => Number(d[keyName])))
  const total = data.reduce((a, d) => a + Number(d[keyName]), 0)
  return (
    <figure className="card p-4"><figcaption className="flex justify-between text-sm"><b>{label}</b><span className="text-mute">{total} total</span></figcaption>
      <div className="mt-4 flex h-32 items-end gap-[2px]" role="img" aria-label={`${label} by day, total ${total}`}>
        {data.map(d => <div key={d.day} title={`${d.day}: ${d[keyName]}`} className="min-w-[3px] flex-1 bg-ink" style={{ height: `${Math.max(2, (Number(d[keyName]) / max) * 100)}%` }} />)}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-mute"><span>{data[0]?.day}</span><span>{data.at(-1)?.day}</span></div></figure>
  )
}
function Table({ title, rows }: { title: string; rows: { label?: string; title?: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map(r => r.count))
  return (<div className="card p-4"><h2 className="font-semibold">{title}</h2>
    {rows.length ? <ul className="mt-3 space-y-2 text-sm">{rows.map((r, i) => <li key={i}><div className="flex justify-between gap-3"><span className="line-clamp-1">{r.label ?? r.title}</span><b>{r.count}</b></div><div className="mt-1 h-1 bg-sand"><div className="h-1 bg-ink" style={{ width: `${(r.count / max) * 100}%` }} /></div></li>)}</ul> : <p className="mt-3 text-sm text-mute">No data in this period yet.</p>}</div>)
}
export default async function Analytics({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser('analytics.view'); const sp = await searchParams
  const r = parseRange(sp); const st = await getStats(r)
  const qs = new URLSearchParams({ range: r.key, ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) })
  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="font-display text-3xl">Analytics</h1>
        <a href={`/admin/analytics/export?${qs}`} className="btn btn-sm">Export CSV</a></div>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        {RANGES.map(([k, l]) => <a key={k} href={`?range=${k}`} className={`btn btn-sm ${r.key === k ? 'btn-primary' : ''}`}>{l}</a>)}
        <form className="flex items-end gap-2"><input type="hidden" name="range" value="custom" />
          <div><label className="label" htmlFor="from">From</label><input id="from" type="date" name="from" defaultValue={sp.from} className="input h-[34px] min-h-0 py-0" /></div>
          <div><label className="label" htmlFor="to">To</label><input id="to" type="date" name="to" defaultValue={sp.to} className="input h-[34px] min-h-0 py-0" /></div><button className="btn btn-sm">Apply</button></form></div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {([['Unique visitors', st.visitors], ['Product views', st.views], ['Outbound clicks', st.clicks], ['Click-through rate', st.ctr == null ? '—' : st.ctr.toFixed(1) + '%'], ['Published products', st.published]] as [string, string | number][]).map(([l, v]) => <div key={l} className="card p-4"><p className="label">{l}</p><p className="text-3xl font-semibold">{v}</p></div>)}
      </div>
      <p className="mt-2 text-xs text-mute">“Outbound clicks” count Buy-button clicks recorded by Pickora (repeat clicks by the same visitor within 30 seconds are ignored). They are <b>not</b> confirmed purchases or commission — those come from your affiliate network’s own reports.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3"><Bars data={st.series} keyName="visitors" label="Daily visitors" /><Bars data={st.series} keyName="views" label="Daily product views" /><Bars data={st.series} keyName="clicks" label="Daily outbound clicks" /></div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Table title="Most viewed products" rows={st.topViewed} /><Table title="Most clicked products" rows={st.topClicked} /><Table title="Traffic sources" rows={st.sources} />
        <Table title="Devices" rows={st.devices} /><Table title="Referrers" rows={st.referrers} /></div>
    </div>
  )
}
