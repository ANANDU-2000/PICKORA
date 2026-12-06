// Seeds structure only (homepage sections, categories, default permissions). No fake products, prices or analytics.
import { PrismaClient } from '@prisma/client'
import { DEFAULTS } from '../src/lib/permissions'

const db = new PrismaClient()
async function main() {
  for (const role of ['ADMIN', 'STAFF'] as const)
    for (const permission of DEFAULTS[role]) await db.rolePermission.upsert({ where: { role_permission: { role, permission } }, update: {}, create: { role, permission } })
  const cats = ['Fashion', 'Home & Kitchen', 'Beauty', 'Accessories', 'Gadgets']
  for (const [i, name] of cats.entries()) {
    const slug = name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
    await db.category.upsert({ where: { slug }, update: {}, create: { name, slug, position: i } })
  }
  if ((await db.homeSection.count()) === 0) {
    await db.homeSection.createMany({
      data: [
        { type: 'hero', heading: 'Discover it. Love it. Shop it.', config: { eyebrow: 'Curated finds', subheading: 'Hand-picked products from India’s favourite marketplaces.', ctaLabel: 'Shop the edit', ctaHref: '/products' }, position: 0 },
        { type: 'products', heading: 'Trending now', config: { mode: 'trending', limit: 8 }, position: 1 },
        { type: 'categories', heading: 'Shop by category', config: { limit: 6 }, position: 2 },
        { type: 'products', heading: 'Just added', config: { mode: 'recent', limit: 8 }, position: 3 },
        { type: 'collections', heading: 'Curated collections', config: { limit: 3 }, position: 4 },
        { type: 'social', heading: 'Follow our finds', config: {}, position: 5 },
      ],
    })
  }
  await db.setting.upsert({ where: { key: 'site' }, update: {}, create: { key: 'site', value: {} } })
  console.log('Seed complete')
}
main().finally(() => db.$disconnect())
