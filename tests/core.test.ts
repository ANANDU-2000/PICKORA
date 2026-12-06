import { describe, it, expect } from 'vitest'
import { isPrivateIp, assertPublicUrl } from '@/lib/ssrf'
import { parseHtml, looksBlocked } from '@/lib/import/parse'
import { detectMarketplace } from '@/lib/import/marketplaces'
import { discountPct, slugify, classifySource, parseUA } from '@/lib/util'
import { rateLimit } from '@/lib/ratelimit'

describe('SSRF guard', () => {
  it.each(['127.0.0.1', '10.1.2.3', '192.168.0.5', '172.16.0.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '100.64.0.1'])('blocks %s', ip => expect(isPrivateIp(ip)).toBe(true))
  it.each(['8.8.8.8', '1.1.1.1'])('allows %s', ip => expect(isPrivateIp(ip)).toBe(false))
  it.each(['http://localhost/x', 'http://127.0.0.1', 'http://169.254.169.254/latest', 'ftp://example.com', 'file:///etc/passwd', 'http://user:pw@example.com', 'https://example.com:8443', 'not a url', 'http://[::1]/'])('rejects %s', async u => {
    await expect(assertPublicUrl(u)).rejects.toThrow()
  })
})

describe('HTML parsing', () => {
  it('reads JSON-LD product data', () => {
    const html = `<html><head><title>x</title><script type="application/ld+json">{"@type":"Product","name":"Blue Kurti","description":"Soft cotton","image":["https://c.test/a.jpg","/b.jpg"],"offers":{"@type":"Offer","price":"499","priceCurrency":"INR"}}</script></head></html>`
    const d = parseHtml(html, 'https://shop.test/p/1')
    expect(d.title).toBe('Blue Kurti'); expect(d.price).toBe(499); expect(d.images).toEqual(['https://c.test/a.jpg', 'https://shop.test/b.jpg'])
  })
  it('falls back to OpenGraph and never invents prices', () => {
    const d = parseHtml('<meta property="og:title" content="Lamp"><meta property="og:image" content="https://c.test/l.jpg">', 'https://shop.test')
    expect(d.title).toBe('Lamp'); expect(d.price).toBeUndefined(); expect(d.originalPrice).toBeUndefined()
  })
  it('survives malformed JSON-LD', () => {
    expect(() => parseHtml('<script type="application/ld+json">{oops</script><title>T</title>', 'https://a.test')).not.toThrow()
  })
  it('detects blocked pages', () => {
    expect(looksBlocked(403, '')).toBe(true); expect(looksBlocked(200, '<html>Access Denied</html>')).toBe(true); expect(looksBlocked(200, 'x'.repeat(5000))).toBe(false)
  })
})

describe('marketplace detection', () => {
  it.each([['www.meesho.com', 'meesho'], ['www.amazon.in', 'amazon'], ['amzn.to', 'amazon'], ['dl.flipkart.com', 'flipkart'], ['example.com', 'other'], ['notmeesho.com', 'other']])('%s -> %s', (h, m) => expect(detectMarketplace(h)).toBe(m))
})

describe('pricing honesty', () => {
  const d = new Date()
  it('shows discount only when verified and consistent', () => {
    expect(discountPct({ price: 800, originalPrice: 1000, priceVerifiedAt: d })).toBe(20)
    expect(discountPct({ price: 800, originalPrice: 1000, priceVerifiedAt: null })).toBeNull()
    expect(discountPct({ price: 1200, originalPrice: 1000, priceVerifiedAt: d })).toBeNull()
    expect(discountPct({ price: null, originalPrice: 1000, priceVerifiedAt: d })).toBeNull()
  })
})

describe('utils', () => {
  it('slugifies', () => expect(slugify('Hello, World! 2024')).toBe('hello-world-2024'))
  it('classifies traffic', () => { expect(classifySource('https://l.instagram.com/x')).toBe('instagram'); expect(classifySource(null)).toBe('direct'); expect(classifySource('https://google.com', 'whatsapp')).toBe('whatsapp') })
  it('parses UA and flags bots', () => { expect(parseUA('Mozilla/5.0 (iPhone) Safari').device).toBe('mobile'); expect(parseUA('Googlebot/2.1').bot).toBe(true) })
  it('rate limits', () => { const k = 'k' + Math.random(); expect([1, 2, 3].map(() => rateLimit(k, 2, 1000))).toEqual([true, true, false]) })
})
