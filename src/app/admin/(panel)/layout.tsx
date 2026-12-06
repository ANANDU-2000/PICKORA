import Link from 'next/link'
import { requireUser, permissionsFor } from '@/lib/auth'
import { logout } from '../actions'
import { Logo } from '@/components/icons'

export const dynamic = 'force-dynamic'
export const metadata = { title: { default: 'Admin', template: '%s · Pickora admin' }, robots: { index: false } }

const NAV: [string, string, string | null][] = [
  ['/admin', 'Overview', null], ['/admin/products', 'Products', 'products.view'], ['/admin/import', 'Add product', 'import.analyze'],
  ['/admin/categories', 'Categories', 'categories.manage'], ['/admin/collections', 'Collections', 'collections.manage'], ['/admin/homepage', 'Homepage', 'homepage.manage'],
  ['/admin/links', 'Affiliate links', 'products.view'], ['/admin/analytics', 'Analytics', 'analytics.view'], ['/admin/social', 'Social & DMs', 'social.manage'],
  ['/admin/campaigns', 'Campaigns', 'campaigns.manage'], ['/admin/team', 'Team', 'team.manage'], ['/admin/settings', 'Settings', 'settings.manage'], ['/admin/audit', 'Activity log', 'audit.view'],
]
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const perms = await permissionsFor(user.role)
  const items = NAV.filter(([, , p]) => !p || perms.has('*') || perms.has(p))
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="border-b border-line bg-card lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-3 lg:block lg:py-6"><Link href="/admin"><Logo /></Link>
          <form action={logout} className="lg:hidden"><button className="btn btn-sm">Sign out</button></form></div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:grid lg:gap-0 lg:pb-0">
          {items.map(([href, label]) => <Link key={href} href={href} className="shrink-0 whitespace-nowrap px-3 py-2 text-sm font-medium hover:bg-sand">{label}</Link>)}
        </nav>
        <div className="hidden px-4 pt-8 text-xs text-mute lg:block"><p className="font-semibold text-ink">{user.name}</p><p>{user.role.toLowerCase()}</p>
          <form action={logout} className="mt-3"><button className="btn btn-sm">Sign out</button></form>
          <Link href="/" target="_blank" className="mt-3 block underline">View store ↗</Link></div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  )
}
