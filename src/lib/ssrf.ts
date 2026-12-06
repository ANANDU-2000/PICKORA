import dns from 'node:dns/promises'
import net from 'node:net'

export class FetchBlocked extends Error {}

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase()
    if (l === '::1' || l === '::') return true
    if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7))
    return l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe8') || l.startsWith('fe9') || l.startsWith('fea') || l.startsWith('feb')
  }
  return true
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL
  try { u = new URL(raw) } catch { throw new FetchBlocked('That is not a valid URL.') }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new FetchBlocked('Only http(s) URLs are allowed.')
  if (u.username || u.password) throw new FetchBlocked('URLs with credentials are not allowed.')
  if (u.port && !['80', '443'].includes(u.port)) throw new FetchBlocked('Non-standard ports are not allowed.')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new FetchBlocked('Internal hosts are not allowed.')
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new FetchBlocked('Private addresses are not allowed.'); return u }
  let addrs: { address: string }[]
  try { addrs = await dns.lookup(host, { all: true }) } catch { throw new FetchBlocked('Could not resolve that hostname.') }
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new FetchBlocked('That host resolves to a private address.')
  return u
}

/** Fetch with manual redirect following; every hop is re-validated. Body capped at maxBytes. */
export async function safeFetch(raw: string, opts: { maxBytes?: number; timeoutMs?: number; maxRedirects?: number } = {}) {
  const { maxBytes = 1_500_000, timeoutMs = 10_000, maxRedirects = 5 } = opts
  let url = raw
  for (let i = 0; i <= maxRedirects; i++) {
    const u = await assertPublicUrl(url)
    const res = await fetch(u, {
      redirect: 'manual', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'PickoraBot/1.0 (+product metadata preview)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-IN,en;q=0.8' },
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, u).toString(); continue
    }
    const reader = res.body?.getReader()
    const chunks: Uint8Array[] = []; let total = 0
    if (reader) while (true) {
      const { done, value } = await reader.read(); if (done) break
      total += value.length; if (total > maxBytes) { await reader.cancel(); break }
      chunks.push(value)
    }
    return { status: res.status, finalUrl: u.toString(), contentType: res.headers.get('content-type') ?? '', html: Buffer.concat(chunks).toString('utf8') }
  }
  throw new FetchBlocked('Too many redirects.')
}
