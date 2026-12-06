import { Prisma } from '@prisma/client'
import { db, dbSchema } from './db'

const T = (name: string) => Prisma.raw(`"${dbSchema}"."${name}"`)

export type Range = { from: Date; to: Date; key: string }
export function parseRange(sp: { range?: string; from?: string; to?: string }): Range {
  const day = 864e5
  const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
  const today = startOfDay(new Date())
  const k = sp.range ?? '7d'
  if (k === 'today') return { from: today, to: new Date(today.getTime() + day), key: k }
  if (k === 'yesterday') return { from: new Date(today.getTime() - day), to: today, key: k }
  if (k === '30d') return { from: new Date(today.getTime() - 29 * day), to: new Date(today.getTime() + day), key: k }
  if (k === 'custom' && sp.from && sp.to) {
    const f = new Date(sp.from), t = new Date(sp.to)
    if (!isNaN(+f) && !isNaN(+t) && f <= t) return { from: startOfDay(f), to: new Date(startOfDay(t).getTime() + day), key: k }
  }
  return { from: new Date(today.getTime() - 6 * day), to: new Date(today.getTime() + day), key: '7d' }
}

export async function getStats(r: Range) {
  const range = { gte: r.from, lt: r.to }
  const [views, clicks, visitors, published, topViewed, topClicked, sources, devices, dailyViews, dailyClicks] = await Promise.all([
    db.pageView.count({ where: { productId: { not: null }, createdAt: range } }),
    db.clickEvent.count({ where: { createdAt: range } }),
    db.pageView.findMany({ where: { createdAt: range }, distinct: ['visitorId'], select: { visitorId: true } }),
    db.product.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    db.pageView.groupBy({ by: ['productId'], where: { productId: { not: null }, createdAt: range }, _count: { _all: true }, orderBy: { _count: { productId: 'desc' } }, take: 10 }),
    db.clickEvent.groupBy({ by: ['productId'], where: { createdAt: range }, _count: { _all: true }, orderBy: { _count: { productId: 'desc' } }, take: 10 }),
    db.pageView.groupBy({ by: ['source'], where: { createdAt: range }, _count: { _all: true }, orderBy: { _count: { source: 'desc' } } }),
    db.pageView.groupBy({ by: ['device'], where: { createdAt: range }, _count: { _all: true } }),
    db.$queryRaw<{ d: Date; views: bigint; visitors: bigint; pv: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS d, COUNT(*) AS views, COUNT(DISTINCT "visitorId") AS visitors, COUNT(*) FILTER (WHERE "productId" IS NOT NULL) AS pv
      FROM ${T('PageView')} WHERE "createdAt" >= ${r.from} AND "createdAt" < ${r.to} GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ d: Date; clicks: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS d, COUNT(*) AS clicks FROM ${T('ClickEvent')} WHERE "createdAt" >= ${r.from} AND "createdAt" < ${r.to} GROUP BY 1 ORDER BY 1`,
  ])
  const ids = [...new Set([...topViewed.map(x => x.productId!), ...topClicked.map(x => x.productId)])]
  const names = new Map((await db.product.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, slug: true, category: { select: { name: true } } } })).map(p => [p.id, p]))
  const ref = await db.pageView.groupBy({ by: ['referrer'], where: { createdAt: range, referrer: { not: null } }, _count: { _all: true }, orderBy: { _count: { referrer: 'desc' } }, take: 8 })
  const clickMap = new Map(dailyClicks.map(x => [x.d.toISOString().slice(0, 10), Number(x.clicks)]))
  const viewMap = new Map(dailyViews.map(x => [x.d.toISOString().slice(0, 10), x]))
  const series: { day: string; visitors: number; views: number; clicks: number }[] = []
  for (let t = r.from.getTime(); t < r.to.getTime(); t += 864e5) {
    const k = new Date(t).toISOString().slice(0, 10); const v = viewMap.get(k)
    series.push({ day: k, visitors: Number(v?.visitors ?? 0), views: Number(v?.pv ?? 0), clicks: clickMap.get(k) ?? 0 })
  }
  return {
    views, clicks, visitors: visitors.length, published, ctr: views ? (clicks / views) * 100 : null, series,
    topViewed: topViewed.map(x => ({ id: x.productId!, title: names.get(x.productId!)?.title ?? '—', count: x._count._all })),
    topClicked: topClicked.map(x => ({ id: x.productId, title: names.get(x.productId)?.title ?? '—', count: x._count._all })),
    sources: sources.map(x => ({ label: x.source ?? 'unknown', count: x._count._all })),
    devices: devices.map(x => ({ label: x.device ?? 'unknown', count: x._count._all })),
    referrers: ref.map(x => ({ label: x.referrer!, count: x._count._all })),
  }
}
