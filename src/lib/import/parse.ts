import * as cheerio from 'cheerio'

export type Extracted = {
  title?: string; description?: string; images: string[]; price?: number; originalPrice?: number
  currency?: string; brand?: string; availability?: string; specs: Record<string, string>
}

const num = (v: unknown) => { const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return isFinite(n) && n > 0 ? n : undefined }
const arr = <T,>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

/** Parses only publicly exposed metadata: JSON-LD Product, OpenGraph and meta tags. Never invents fields. */
export function parseHtml(html: string, baseUrl: string): Extracted {
  const $ = cheerio.load(html)
  const out: Extracted = { images: [], specs: {} }
  const meta = (n: string) => $(`meta[property="${n}"], meta[name="${n}"]`).first().attr('content')?.trim()
  const abs = (u: string) => { try { return new URL(u, baseUrl).toString() } catch { return undefined } }

  $('script[type="application/ld+json"]').each((_, el) => {
    let data: unknown
    try { data = JSON.parse($(el).contents().text()) } catch { return }
    const nodes: any[] = []
    const walk = (n: any) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); nodes.push(n); if (n['@graph']) walk(n['@graph']) }
    walk(data)
    for (const n of nodes) {
      const t = arr(n['@type']).join(',')
      if (!/Product/i.test(t)) continue
      out.title ??= n.name; out.description ??= typeof n.description === 'string' ? n.description : undefined
      for (const i of arr(n.image)) { const u = typeof i === 'string' ? i : i?.url; if (u) { const a = abs(u); if (a) out.images.push(a) } }
      out.brand ??= typeof n.brand === 'string' ? n.brand : n.brand?.name
      for (const o of arr(n.offers)) {
        const offers = o?.offers ? arr(o.offers) : [o]
        for (const of_ of offers) {
          out.price ??= num(of_?.price ?? of_?.lowPrice); out.currency ??= of_?.priceCurrency
          const av = String(of_?.availability ?? ''); if (av) out.availability ??= av.split('/').pop()
        }
      }
      if (n.color) out.specs['Color'] = String(n.color)
      if (n.material) out.specs['Material'] = String(n.material)
      if (n.sku) out.specs['SKU'] = String(n.sku)
    }
  })

  out.title ??= (meta('og:title') ?? ($('title').first().text().trim() || undefined))
  out.description ??= meta('og:description') ?? meta('description')
  const og = meta('og:image'); if (og) { const a = abs(og); if (a) out.images.push(a) }
  out.price ??= num(meta('product:price:amount') ?? meta('og:price:amount'))
  out.originalPrice ??= num(meta('product:original_price:amount'))
  out.currency ??= meta('product:price:currency') ?? meta('og:price:currency')
  out.brand ??= meta('product:brand')
  out.images = [...new Set(out.images)].slice(0, 10)
  if (out.title) out.title = out.title.replace(/\s+/g, ' ').slice(0, 200)
  if (out.description) out.description = out.description.replace(/\s+/g, ' ').slice(0, 2000)
  return out
}

const BLOCK_RX = /(captcha|access denied|are you a robot|unusual traffic|request blocked|enable javascript)/i
export function looksBlocked(status: number, html: string) {
  if (status === 403 || status === 429 || status === 503) return true
  return html.length < 3000 && BLOCK_RX.test(html)
}
