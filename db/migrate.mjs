import pg from 'pg'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const connectionString = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL
if (!connectionString) throw Error('Thiếu DATABASE_URL')
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 15000 })
const dir = new URL('./migrations/', import.meta.url)
const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort()
try {
  await client.connect()
  for (const name of files) {
    const sql = await readFile(new URL(name, dir), 'utf8')
    const hash = createHash('sha256').update(sql).digest('hex')
    await client.query('BEGIN')
    try {
      await client.query('SELECT pg_advisory_xact_lock(724319651)')
      await client.query(
        'CREATE TABLE IF NOT EXISTS schema_migrations (name text primary key, checksum text not null, applied_at timestamptz default now())',
      )
      const { rows } = await client.query('SELECT checksum FROM schema_migrations WHERE name=$1', [name])
      if (rows.length) {
        if (rows[0].checksum !== hash) throw Error('Migration đã thay đổi: ' + name)
      } else {
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [name, hash])
      }
      await client.query('COMMIT')
      console.log(rows.length ? 'Skip' : 'Applied', name)
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  }
} finally {
  await client.end()
}
