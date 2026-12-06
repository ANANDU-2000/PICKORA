export const PERMISSIONS = [
  'products.view', 'products.create', 'products.edit', 'products.publish', 'products.delete',
  'import.analyze', 'categories.manage', 'collections.manage', 'homepage.manage',
  'analytics.view', 'campaigns.manage', 'social.manage', 'team.manage', 'settings.manage', 'audit.view',
] as const
export type Permission = (typeof PERMISSIONS)[number]
export const DEFAULTS: Record<'ADMIN' | 'STAFF', Permission[]> = {
  ADMIN: PERMISSIONS.filter(p => p !== 'team.manage' && p !== 'audit.view') as Permission[],
  STAFF: ['products.view', 'products.create', 'products.edit', 'import.analyze', 'campaigns.manage', 'analytics.view'],
}
