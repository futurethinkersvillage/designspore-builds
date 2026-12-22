/**
 * A throwaway Postgres in memory with the real schema, for tests and local
 * trials. `node scripts/test-db.mjs [port] [extra.sql]` serves it; nothing is kept.
 */
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

export async function testDb() {
  const db = new PGlite({ extensions: { btree_gist, citext, pgcrypto } })
  await db.exec('CREATE EXTENSION citext')
  const dir = fileURLToPath(new URL('../db/migrations/', import.meta.url))
  for (const f of (await readdir(dir)).sort()) await db.exec(await readFile(dir + f, 'utf8'))
  return db
}

async function serve(port) {
  const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket')
  const db = await testDb()
  if (process.argv[3]) await db.exec(await readFile(process.argv[3], 'utf8'))
  await new PGLiteSocketServer({ db, port, host: '127.0.0.1' }).start()
  console.log(`test database on ${port}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) serve(Number(process.argv[2] ?? 5439))
