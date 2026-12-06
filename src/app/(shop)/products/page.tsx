import { Listing, type SP } from '@/components/Listing'
export const metadata = { title: 'All products', alternates: { canonical: '/products' } }
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { return <Listing sp={await searchParams} basePath="/products" title="All products" /> }
