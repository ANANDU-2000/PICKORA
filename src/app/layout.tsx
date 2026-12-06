import type { Metadata } from 'next'
import { Inter, Fraunces } from 'next/font/google'
import './globals.css'
import { siteUrl } from '@/lib/util'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Pickora — Discover it. Love it. Shop it.', template: '%s | Pickora' },
  description: 'Curated product discoveries from India’s top marketplaces. Pickora is an affiliate store: you buy directly from the marketplace.',
  openGraph: { siteName: 'Pickora', type: 'website' },
}

export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className={`${inter.variable} ${fraunces.variable}`}><body>{children}</body></html>)
}
