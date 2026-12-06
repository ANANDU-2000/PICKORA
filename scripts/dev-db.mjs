// Local-only Postgres (no Docker needed). Usage: node scripts/dev-db.mjs
import EmbeddedPostgres from 'embedded-postgres'
const pg = new EmbeddedPostgres({ databaseDir: '.pgdata', user: 'pickora', password: 'pickora', port: 54329, persistent: true })
import fs from 'node:fs'
if (!fs.existsSync('.pgdata/PG_VERSION')) await pg.initialise()
await pg.start()
try { await pg.createDatabase('pickora') } catch {}
console.log('Local Postgres ready: postgresql://pickora:pickora@localhost:54329/pickora')
process.on('SIGINT', async () => { await pg.stop(); process.exit(0) })
setInterval(() => {}, 1 << 30)
