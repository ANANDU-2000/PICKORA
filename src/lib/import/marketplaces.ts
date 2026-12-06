export type Marketplace = 'meesho' | 'amazon' | 'flipkart' | 'other'
export const MARKETPLACE_LABEL: Record<string, string> = { meesho: 'Meesho', amazon: 'Amazon', flipkart: 'Flipkart', other: 'Online store' }
export function detectMarketplace(hostname: string): Marketplace {
  const h = hostname.toLowerCase()
  if (/(^|\.)meesho\.com$/.test(h)) return 'meesho'
  if (/(^|\.)amazon\.[a-z.]+$/.test(h) || /(^|\.)(amzn\.to|amzn\.in|a\.co)$/.test(h)) return 'amazon'
  if (/(^|\.)flipkart\.com$/.test(h) || /(^|\.)fkrt\.(it|cc)$/.test(h)) return 'flipkart'
  return 'other'
}
