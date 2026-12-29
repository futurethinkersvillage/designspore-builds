import assert from 'node:assert/strict'
import { after, before, beforeEach } from 'node:test'
import { fakeStripe } from '../../../scripts/fake-stripe.mjs'
import { testDb } from '../../../scripts/test-db.mjs'
import { getSession } from '../../pay/stripe'
import { CATEGORIES, findCategory } from '../catalog'
import type { Guest } from '../guest'
import { forgetSettings, saveSetting } from '../../settings'
import { createHold, settle, type Choice } from '../reserve'
import { SITE_ITEMS } from '../site-items'

/** A real schema in memory, a fake Stripe, a fake Checkfront and a mail trap. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export let db: any, stripe: any
/** A manager on the staff list. */
export const STAFF_ID = '00000000-0000-4000-8000-000000000001'
export const mails: any[] = []
/** Tests change these to break the mail service or to sell out an item. */
export const world: { mailDown: boolean; checkfront: Record<string, any>; bookings: any[] } = { mailDown: false, checkfront: {}, bookings: [] }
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
export const set: (...a: Parameters<typeof saveSetting> extends [string, ...infer R] ? R : never) => Promise<void> = (k, v) => saveSetting(STAFF_ID, k, v as never)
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
    if (url.includes('checkfront.com')) { assert.equal(init.method, 'GET'); 
      const one = /\/booking\/(\w+)$/.exec(url)?.[1]
      if (one) return Response.json({ booking: world.bookings.find(b => b.id === one) })
      if (url.includes('/booking?')) return Response.json({ request: { pages: 1 }, 'booking/index': Object.fromEntries(world.bookings.map((b, i) => [i, { booking_id: b.id, code: b.id, status_id: b.status_id, date_desc: b.words ?? '' }])) })
      return Response.json({ items: world.checkfront })
    }
    if (url.includes('resend.com')) { if (world.mailDown) return new Response('', { status: 500 }); mails.push(JSON.parse(init.body)); return Response.json({}) }
    throw new Error(`unexpected request to ${url}`)
  }) as typeof fetch
})
after(() => { stripe.close(); globalThis.fetch = realFetch })

beforeEach(async () => {
  // The cascade also empties the ledger, so the house accounts go back in.
  await db.exec(`TRUNCATE payments, reservation_units, reservations, unit_blocks, guests, ledger_transactions CASCADE;
    INSERT INTO ledger_accounts (account_type, denomination) SELECT t, d FROM unnest(ARRAY['house_issuance','house_redemption']) t, unnest(ARRAY['cents','nights','rounds','sessions']) d;
    DELETE FROM settings; DELETE FROM price_periods; DELETE FROM perks; DELETE FROM audit_log; DELETE FROM calendars; DELETE FROM notices; DELETE FROM events; DELETE FROM stay_passes; DELETE FROM arrivals; DELETE FROM requests`)
  forgetSettings()
  mails.length = 0; world.mailDown = false; world.bookings = []
  process.env.PAYMENTS = 'test'; process.env.STRIPE_SECRET_KEY = 'sk_test_x'
  world.checkfront = Object.fromEntries([
    ...CATEGORIES.flatMap(c => c.options.map(o => [o.item, 5] as const)), ...Object.values(SITE_ITEMS).map(i => [i, 1] as const),
  ].map(([id, n]) => [id, { item_id: id, ...item(195, n) }]))
})
