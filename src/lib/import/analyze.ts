import { safeFetch, FetchBlocked } from '../ssrf'
import { detectMarketplace, type Marketplace } from './marketplaces'
import { parseHtml, looksBlocked, type Extracted } from './parse'

export type AnalyzeResult =
  | { ok: true; marketplace: Marketplace; finalUrl: string; data: Extracted; missing: string[] }
  | { ok: false; marketplace: Marketplace; reason: string; code: 'invalid' | 'blocked' | 'not_found' | 'rate_limited' | 'network' | 'empty' }

export async function analyzeUrl(raw: string): Promise<AnalyzeResult> {
  let marketplace: Marketplace = 'other'
  try { marketplace = detectMarketplace(new URL(raw).hostname) } catch {}
  try {
    const r = await safeFetch(raw)
    marketplace = detectMarketplace(new URL(r.finalUrl).hostname) !== 'other' ? detectMarketplace(new URL(r.finalUrl).hostname) : marketplace
    if (r.status === 404 || r.status === 410) return { ok: false, marketplace, code: 'not_found', reason: 'The page was not found or the link has expired.' }
    if (r.status === 429) return { ok: false, marketplace, code: 'rate_limited', reason: 'The marketplace is rate limiting requests. Try again later or enter details manually.' }
    if (looksBlocked(r.status, r.html)) return { ok: false, marketplace, code: 'blocked', reason: `${marketplace === 'other' ? 'This site' : marketplace[0].toUpperCase() + marketplace.slice(1)} blocks automated access, so nothing could be extracted. Enter the details and upload images manually.` }
    if (!/html/i.test(r.contentType)) return { ok: false, marketplace, code: 'empty', reason: 'The URL did not return a web page.' }
    const data = parseHtml(r.html, r.finalUrl)
    const missing = (['title', 'description', 'price'] as const).filter(k => !data[k])
    if (!data.images.length) missing.push('images' as never)
    if (!data.title && !data.images.length) return { ok: false, marketplace, code: 'empty', reason: 'No usable product information was exposed by this page. Enter details manually.' }
    return { ok: true, marketplace, finalUrl: r.finalUrl, data, missing }
  } catch (e) {
    if (e instanceof FetchBlocked) return { ok: false, marketplace, code: 'invalid', reason: e.message }
    return { ok: false, marketplace, code: 'network', reason: `Could not reach the page (${(e as Error).message}).` }
  }
}
