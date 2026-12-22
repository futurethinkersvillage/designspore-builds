import assert from 'node:assert/strict'
import { after, before, beforeEach } from 'node:test'
import { fakeStripe } from '../../../scripts/fake-stripe.mjs'
import { testDb } from '../../../scripts/test-db.mjs'
import { getSession } from '../../pay/stripe'
import { CATEGORIES, findCategory } from '../catalog'
import type { Guest } from '../guest'
import { createHold, settle, type Choice } from '../reserve'
import { SITE_ITEMS } from '../site-items'

/** A real schema in memory, a fake Stripe, a fake Checkfront and a mail trap. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export let db: any, stripe: any
/** A manager on the staff list. */
export const STAFF_ID = '00000000-0000-4000-8000-000000000001'
export const mails: any[] = []
/** Tests change these to break the mail service or to sell out an item. */
export const world: { mailDown: boolean; checkfront: Record<string, any> } = { mailDown: false, checkfront: {} }
const realFetch = globalThis.fetch

export const guest: Guest = { name: 'Test Guest', email: 'guest@example.com', phone: '2505550100', rig: 'Motorhome', lengthFt: 30, notes: '' }
export const item = (sub_total: number, available: number) => ({ rate: { status: available > 0 ? 'AVAILABLE' : 'SOLDOUT', available, sub_total } })

export function choice(slug: string, o: Partial<Choice> = {}): Choice {
  const cat = findCategory(slug)!
  const from = o.from ?? '2027-07-09', to = o.to ?? '2027-07-12'
  const nights = Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
  return { cat, option: cat.options[0], site: null, trip: { from, to, guests: 2, nights }, from, to, nightly: 65, animals: { pets: 0, horses: 0 }, extras: [], ...o }
}
export const hold = async (c: Choice, g = guest) => {
  const h = await createHold(c, g, '/book/x/review?q=1')
  assert.ok(typeof h === 'object', `expected a hold, got ${h}`)
  return { ...h, session: h.url.split('/').at(-1)! }
}
export const pay = async (h: { session: string }) => { stripe.pay(h.session); await settle(await getSession(h.session)) }
export const one = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0]
export const lapse = () => db.query(`UPDATE reservations SET held_until = now() - interval '1 minute' WHERE status = 'held'`)

before(async () => {
  ;[db, stripe] = await Promise.all([testDb(), fakeStripe()])
  await db.query(`INSERT INTO staff (id, email, name, role) VALUES ($1, 'desk@example.com', 'Desk', 'manager')`, [STAFF_ID])
  ;(globalThis as any).__wgrPool = { query: (t: string, p: unknown[]) => db.query(t, p), connect: async () => ({ query: (t: string, p: unknown[]) => db.query(t, p), release() {} }) }
  Object.assign(process.env, {
    PAYMENTS: 'test', DATABASE_URL: 'x', SITE_URL: 'http://localhost:1', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_API_BASE: stripe.url,
    CHECKFRONT_KEY: 'x', CHECKFRONT_SECRET: 'x', RESEND_API_KEY: 'x', INQUIRY_TO: 'office@example.com',
  })
  globalThis.fetch = (async (u: any, init: any) => {
    const url = String(u)
    if (url.startsWith(stripe.url)) return realFetch(u, init)
    if (url.includes('checkfront.com')) { assert.equal(init.method, 'GET'); return Response.json({ items: world.checkfront }) }
    if (url.includes('resend.com')) { if (world.mailDown) return new Response('', { status: 500 }); mails.push(JSON.parse(init.body)); return Response.json({}) }
    throw new Error(`unexpected request to ${url}`)
  }) as typeof fetch
})
after(() => { stripe.close(); globalThis.fetch = realFetch })

beforeEach(async () => {
  await db.exec('TRUNCATE payments, reservation_units, reservations, unit_blocks, guests CASCADE')
  mails.length = 0; world.mailDown = false
  process.env.PAYMENTS = 'test'; process.env.STRIPE_SECRET_KEY = 'sk_test_x'
  world.checkfront = Object.fromEntries([
    ...CATEGORIES.flatMap(c => c.options.map(o => [o.item, 5] as const)), ...Object.values(SITE_ITEMS).map(i => [i, 1] as const),
  ].map(([id, n]) => [id, { item_id: id, ...item(195, n) }]))
})
