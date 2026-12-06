'use client'
import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

export function Tracker({ productId }: { productId?: string }) {
  const path = usePathname(); const sp = useSearchParams()
  const c = sp.get('c'), utm = sp.get('utm_source')
  useEffect(() => {
    const body = JSON.stringify({ path, productId, campaign: c, utm, referrer: document.referrer || null })
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))
    else fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }, [path, productId, c, utm])
  return null
}
