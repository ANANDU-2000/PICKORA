// Simple in-memory limiter (per server instance). Fine for login/import throttling at this scale.
const hits = new Map<string, number[]>()
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now()
  const arr = (hits.get(key) ?? []).filter(t => now - t < windowMs)
  if (arr.length >= max) { hits.set(key, arr); return false }
  arr.push(now); hits.set(key, arr)
  if (hits.size > 5000) for (const k of hits.keys()) { if (!hits.get(k)!.some(t => now - t < windowMs)) hits.delete(k) }
  return true
}
