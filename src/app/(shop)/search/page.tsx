import { Listing, type SP } from '@/components/Listing'
export const metadata = { title: 'Search', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  return <Listing sp={sp} basePath="/search" title={sp.q ? `Results for “${sp.q}”` : 'Search'} />
}
