import { PrismaClient } from '@prisma/client'

export function withPickoraSchema(url: string | undefined): string | undefined {
  if (!url) return undefined
  if (!url.includes('localhost') && !url.includes('127.0.0.1') && !url.includes('schema=')) {
    return url + (url.includes('?') ? '&' : '?') + 'schema=pickora'
  }
  return url
}

const g = globalThis as unknown as { prisma?: PrismaClient }
const dbUrl = withPickoraSchema(process.env.DATABASE_URL)
export const db = g.prisma ?? new PrismaClient(dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined)
if (process.env.NODE_ENV !== 'production') g.prisma = db
