export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80) || 'item'
}
export function inr(n: unknown, currency = 'INR') {
  if (n == null) return null
  const v = Number(n); if (!isFinite(v)) return null
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(v)
}
/** Discount only when both prices exist, were verified, and the original is higher. */
export function discountPct(p: { price: unknown; originalPrice: unknown; priceVerifiedAt: Date | null }) {
  if (!p.priceVerifiedAt || p.price == null || p.originalPrice == null) return null
  const a = Number(p.price), b = Number(p.originalPrice)
  if (!(b > a && a > 0)) return null
  return Math.round(((b - a) / b) * 100)
}
export function parseUA(ua: string | null) {
  const s = ua ?? ''
  const device = /ipad|tablet/i.test(s) ? 'tablet' : /mobi|android|iphone/i.test(s) ? 'mobile' : 'desktop'
  const browser = /edg\//i.test(s) ? 'Edge' : /chrome|crios/i.test(s) ? 'Chrome' : /firefox|fxios/i.test(s) ? 'Firefox' : /safari/i.test(s) ? 'Safari' : 'Other'
  const bot = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i.test(s)
  return { device, browser, bot }
}
export function classifySource(ref: string | null, utm?: string | null) {
  if (utm) return utm.toLowerCase()
  if (!ref) return 'direct'
  const r = ref.toLowerCase()
  if (r.includes('instagram')) return 'instagram'
  if (r.includes('facebook') || r.includes('fb.')) return 'facebook'
  if (r.includes('whatsapp') || r.includes('wa.me')) return 'whatsapp'
  if (/google|bing|duckduckgo|yahoo/.test(r)) return 'search'
  return 'other'
}
export const siteUrl = () => (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, '')
