import { execSync } from 'node:child_process'

const env = { ...process.env }
const url = env.DATABASE_URL
if (url && !url.includes('localhost') && !url.includes('127.0.0.1') && !url.includes('schema=')) {
  env.DATABASE_URL = url + (url.includes('?') ? '&' : '?') + 'schema=pickora'
}

for (const cmd of [
  'npx prisma generate',
  'npx prisma migrate deploy',
  'npx tsx prisma/seed.ts',
  'npx next build',
]) {
  execSync(cmd, { env, stdio: 'inherit' })
}
