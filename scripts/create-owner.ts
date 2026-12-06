// Usage: npm run create-owner -- you@example.com "Your Name" "a-strong-password"
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const [email, name, password] = process.argv.slice(2)
if (!email || !name || !password || password.length < 10) {
  console.error('Usage: npm run create-owner -- <email> "<name>" "<password (10+ chars)>"'); process.exit(1)
}
const db = new PrismaClient()
async function main() {
  const passwordHash = await bcrypt.hash(password, 11)
  const u = await db.user.upsert({ where: { email: email.toLowerCase() }, update: { passwordHash, role: 'OWNER', active: true, name }, create: { email: email.toLowerCase(), name, passwordHash, role: 'OWNER' } })
  console.log(`Owner ready: ${u.email}`)
}
main().finally(() => db.$disconnect())
