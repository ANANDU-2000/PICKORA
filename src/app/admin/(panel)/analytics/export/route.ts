import { NextRequest, NextResponse } from 'next/server'
import { getUser, can } from '@/lib/auth'
import { parseRange, getStats } from '@/lib/stats'

const esc = (v: string | number) => { const s = String(v); return /^[=+\-@]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export async function GET(req: NextRequest) {
  const u = await getUser()
  if (!u || !(await can(u, 'analytics.view'))) return new NextResponse('Forbidden', { status: 403 })
  const sp = req.nextUrl.searchParams
  const r = parseRange({ range: sp.get('range') ?? undefined, from: sp.get('from') ?? undefined, to: sp.get('to') ?? undefined })
  const st = await getStats(r)
  const lines = ['section,label,value', ...st.series.flatMap(d => [`daily_visitors,${d.day},${d.visitors}`, `daily_product_views,${d.day},${d.views}`, `daily_outbound_clicks,${d.day},${d.clicks}`]),
    ...st.topViewed.map(x => `top_viewed,${esc(x.title)},${x.count}`), ...st.topClicked.map(x => `top_clicked,${esc(x.title)},${x.count}`),
    ...st.sources.map(x => `source,${esc(x.label)},${x.count}`), ...st.devices.map(x => `device,${esc(x.label)},${x.count}`), ...st.referrers.map(x => `referrer,${esc(x.label)},${x.count}`)]
  return new NextResponse(lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="pickora-analytics-${r.key}.csv"` } })
}
