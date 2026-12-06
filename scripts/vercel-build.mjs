import { execSync } from 'node:child_process'

const withSchema = (url) => {
  if (!url) return url
  if (!url.includes('localhost') && !url.includes('127.0.0.1') && !url.includes('schema=')) {
    return url + (url.includes('?') ? '&' : '?') + 'schema=pickora'
  }
  return url
}

const env = { ...process.env }
env.DATABASE_URL = withSchema(env.DATABASE_URL)

const migrateEnv = {
  ...env,
  DATABASE_URL: withSchema(env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || env.DATABASE_URL),
}

execSync('npx prisma generate', { env, stdio: 'inherit' })
execSync('npx prisma migrate deploy', { env: migrateEnv, stdio: 'inherit' })
execSync('npx tsx prisma/seed.ts', { env, stdio: 'inherit' })
execSync('npx next build', { env, stdio: 'inherit' })
