import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { after, before, beforeEach, test } from 'node:test'
import { fakeStripe } from '../../../scripts/fake-stripe.mjs'
import { testDb } from '../../../scripts/test-db.mjs'
import { CATEGORIES, findCategory } from '../catalog'
import { readGuest, type Guest } from '../guest'
import { ourStays } from '../ours'
import { amounts, balancePage, createHold, openBooking, releaseExpired, releaseHold, settle, type Choice } from '../reserve'
import { SITE_ITEMS } from '../site-items'
import { getSession, paymentsMode, verifyWebhook } from '../../pay/stripe'

/* eslint-disable @typescript-eslint/no-explicit-any */
let db: any, stripe: any
const mails: any[] = []
let mailDown = false
let checkfront: Record<string, any> = {}
const realFetch = globalThis.fetch

const guest: Guest = { name: 'Test Guest', email: 'guest@example.com', phone: '2505550100', rig: 'Motorhome', lengthFt: 30, notes: '' }
const item = (sub_total: number, available: number) => ({ rate: { status: available > 0 ? 'AVAILABLE' : 'SOLDOUT', available, sub_total } })

function choice(slug: string, o: Partial<Choice> = {}): Choice {
  const cat = findCategory(slug)!
  const from = o.from ?? '2027-07-09', to = o.to ?? '2027-07-12'
  const nights = Math.round((Date.parse(to) - Date.parse(from)) / 864e5)
  return { cat, option: cat.options[0], site: null, trip: { from, to, guests: 2, nights }, from, to, nightly: 65, animals: { pets: 0, horses: 0 }, extras: [], ...o }
}
const hold = async (c: Choice, g = guest) => {
  const h = await createHold(c, g, '/book/x/review?q=1')
  assert.ok(typeof h === 'object', `expected a hold, got ${h}`)
  return { ...h, session: h.url.split('/').at(-1)! }
}
const pay = async (h: { session: string }) => { stripe.pay(h.session); await settle(await getSession(h.session)) }
const one = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0]
const lapse = () => db.query(`UPDATE reservations SET held_until = now() - interval '1 minute' WHERE status = 'held'`)

before(async () => {
  ;[db, stripe] = await Promise.all([testDb(), fakeStripe()])
  ;(globalThis as any).__wgrPool = { query: (t: string, p: unknown[]) => db.query(t, p), connect: async () => ({ query: (t: string, p: unknown[]) => db.query(t, p), release() {} }) }
  Object.assign(process.env, {
    PAYMENTS: 'test', DATABASE_URL: 'x', SITE_URL: 'http://localhost:1', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_API_BASE: stripe.url,
    CHECKFRONT_KEY: 'x', CHECKFRONT_SECRET: 'x', RESEND_API_KEY: 'x', INQUIRY_TO: 'office@example.com',
  })
  globalThis.fetch = (async (u: any, init: any) => {
    const url = String(u)
    if (url.startsWith(stripe.url)) return realFetch(u, init)
    if (url.includes('checkfront.com')) { assert.equal(init.method, 'GET'); return Response.json({ items: checkfront }) }
    if (url.includes('resend.com')) { if (mailDown) return new Response('', { status: 500 }); mails.push(JSON.parse(init.body)); return Response.json({}) }
    throw new Error(`unexpected request to ${url}`)
  }) as typeof fetch
})
after(() => { stripe.close(); globalThis.fetch = realFetch })

beforeEach(async () => {
  await db.exec('TRUNCATE payments, reservation_units, reservations, unit_blocks, guests CASCADE')
  mails.length = 0; mailDown = false
  process.env.PAYMENTS = 'test'; process.env.STRIPE_SECRET_KEY = 'sk_test_x'
  checkfront = Object.fromEntries([
    ...CATEGORIES.flatMap(c => c.options.map(o => [o.item, 5] as const)), ...Object.values(SITE_ITEMS).map(i => [i, 1] as const),
  ].map(([id, n]) => [id, { item_id: id, ...item(195, n) }]))
})

test('a paid deposit confirms the stay, once, and sends two mails', async () => {
  const h = await hold(choice('creekside-rv', { site: 107 }))
  assert.equal((await openBooking(h.token))!.status, 'held')
  assert.equal(mails.length, 0)
  await pay(h); await pay(h)
  const b = (await openBooking(h.token))!
  assert.deepEqual([b.status, b.label, b.total, b.paid, b.balance], ['confirmed', '107', 20475, 10238, 10237])
  assert.match(b.code, /^TEST-2027-/)
  assert.deepEqual(mails.map(m => m.to[0]), ['guest@example.com', 'office@example.com'])
  assert.match(mails[0].text, /\$102\.37, due June 9, 2027/)
})

test('two guests cannot hold the same site, and the turnover day stays free', async () => {
  await hold(choice('creekside-rv', { site: 107 }))
  assert.equal(await createHold(choice('creekside-rv', { site: 107, from: '2027-07-11', to: '2027-07-13' }), guest, '/book'), 'gone')
  await hold(choice('creekside-rv', { site: 107, from: '2027-07-12', to: '2027-07-14' }))
})

test('the database itself refuses an overlap', async () => {
  await hold(choice('glamping-dome'))
  const r = await one('SELECT reservation_id, unit_id FROM reservation_units')
  await assert.rejects(db.query(`INSERT INTO reservation_units (reservation_id, unit_id, arrives_on, departs_on) VALUES ($1, $2, '2027-07-10', '2027-07-11')`, [r.reservation_id, r.unit_id]), /no_overlap/)
})

test('a field takes many bookings, up to what Checkfront has left', async () => {
  checkfront[13] = { item_id: 13, ...item(150, 3) }
  for (let i = 0; i < 3; i++) await hold(choice('rv-camping'))
  assert.equal(await createHold(choice('rv-camping'), guest, '/book'), 'gone')
  assert.equal(Number((await one('SELECT COUNT(DISTINCT unit_id) AS n FROM reservation_units')).n), 3)
})

test('with no site chosen, the guest gets the smallest one that fits', async () => {
  const b = (await openBooking((await hold(choice('creekside-rv'), { ...guest, lengthFt: 40 })).token))!
  const { sites } = JSON.parse(await (await import('node:fs/promises')).readFile('public/booking/map/sites.json', 'utf8'))
  const lengths = findCategory('creekside-rv')!.sites.map(n => Math.floor(sites.find((s: any) => s.site_number === n)?.max_rv_length_ft ?? 0)).filter(l => l >= 40)
  assert.equal(Math.floor(sites.find((s: any) => String(s.site_number) === b.label).max_rv_length_ft), Math.min(...lengths))
  assert.equal(await createHold(choice('creekside-rv'), { ...guest, lengthFt: 60 }, '/book'), 'gone')
  assert.equal(await createHold(choice('creekside-rv', { site: 118 }), { ...guest, lengthFt: 45 }, '/book'), 'gone')
})

test('Checkfront and staff blocks both stop a sale', async () => {
  checkfront[SITE_ITEMS[107]] = { item_id: SITE_ITEMS[107], ...item(195, 0) }
  assert.equal(await createHold(choice('creekside-rv', { site: 107 }), guest, '/book'), 'gone')
  await db.query(`INSERT INTO unit_blocks (unit_id, starts_on, ends_on) SELECT id, '2027-07-01', '2027-07-31' FROM inventory_units WHERE label = '108'`)
  assert.equal(await createHold(choice('creekside-rv', { site: 108 }), guest, '/book'), 'gone')
  assert.ok((await ourStays('2027-07-09', '2027-07-12')).sites.has(108))
  checkfront = {}
  assert.equal(await createHold(choice('creekside-rv', { site: 109 }), guest, '/book'), 'offline')
})

test('going back frees the site and closes the payment page', async () => {
  const h = await hold(choice('creekside-rv', { site: 107 }))
  assert.deepEqual(await releaseHold(h.token), { result: 'released', returnPath: '/book/x/review?q=1' })
  assert.equal(stripe.sessions.get(h.session).status, 'expired')
  await hold(choice('creekside-rv', { site: 107 }))
})

test('the sweep frees an unpaid hold but confirms a paid one', async () => {
  const a = await hold(choice('creekside-rv', { site: 107 }))
  const b = await hold(choice('creekside-rv', { site: 108 }))
  stripe.pay(b.session)
  await lapse(); await releaseExpired()
  assert.equal((await openBooking(a.token))!.status, 'expired')
  assert.equal((await openBooking(b.token))!.status, 'confirmed')
  assert.equal(stripe.sessions.get(a.session).status, 'expired')
})

test('a hold stays while Stripe does not answer', async () => {
  await hold(choice('creekside-rv', { site: 107 }))
  await lapse()
  process.env.STRIPE_API_BASE = 'http://localhost:1'
  await releaseExpired()
  process.env.STRIPE_API_BASE = stripe.url
  assert.equal((await one('SELECT status FROM reservations')).status, 'held')
})

test('a late payment takes the spot back, or asks the office for help', async () => {
  const a = await hold(choice('creekside-rv', { site: 107 }))
  await db.query(`UPDATE reservations SET status = 'expired'`)
  await pay(a)
  assert.equal((await openBooking(a.token))!.status, 'confirmed')

  const b = await hold(choice('creekside-rv', { site: 110 }))
  await db.query(`UPDATE reservations SET status = 'expired' WHERE access_token = $1`, [b.token])
  await hold(choice('creekside-rv', { site: 110 }))
  mails.length = 0
  await pay(b)
  const late = (await openBooking(b.token))!
  assert.deepEqual([late.status, late.needsReview, late.paid], ['expired', true, 10238])
  assert.deepEqual(mails.map(m => m.to[0]), ['office@example.com'])
  assert.match(mails[0].subject, /ACTION/)
})

test('a cancelled stay frees its site', async () => {
  await pay(await hold(choice('creekside-rv', { site: 107 })))
  await db.query(`UPDATE reservations SET status = 'cancelled'`)
  await hold(choice('creekside-rv', { site: 107 }))
})

test('the balance is paid on a second page, and only once', async () => {
  const h = await hold(choice('creekside-rv', { site: 107 }))
  assert.equal(await balancePage(h.token), null)
  await pay(h)
  const first = (await balancePage(h.token))!.split('/').at(-1)!
  const second = (await balancePage(h.token))!.split('/').at(-1)!
  assert.equal(stripe.sessions.get(first).status, 'expired')
  assert.equal(stripe.sessions.get(second).amount_total, 10237)
  stripe.pay(second)
  assert.equal((await openBooking(h.token))!.balance, 0)
  assert.equal(await balancePage(h.token), 'paid')
})

test('a balance paid after check-in is normal', async () => {
  const h = await hold(choice('creekside-rv', { site: 107 }))
  await pay(h)
  const balance = (await balancePage(h.token))!.split('/').at(-1)!
  await db.query(`UPDATE reservations SET status = 'checked_in'`)
  stripe.pay(balance)
  const b = (await openBooking(h.token))!
  assert.deepEqual([b.status, b.balance, b.needsReview], ['checked_in', 0, false])
})

test('a failed mail is sent later, and a payment is never lost', async () => {
  mailDown = true
  const h = await hold(choice('creekside-rv', { site: 107 }))
  await pay(h)
  assert.equal((await openBooking(h.token))!.status, 'confirmed')
  assert.equal((await one('SELECT confirmation_sent_at AS c FROM reservations')).c, null)
})

test('a typed address never changes the guest on file', async () => {
  await hold(choice('creekside-rv', { site: 107 }))
  await hold(choice('creekside-rv', { site: 108 }), { ...guest, name: 'Someone Else', phone: '6045550199' })
  assert.deepEqual(await one('SELECT first_name, phone FROM guests'), { first_name: 'Test', phone: '2505550100' })
})

test('the amounts: half before 30 days, all after, with every fee', () => {
  const c = choice('creekside-rv', { trip: { from: '2027-07-09', to: '2027-07-12', guests: 4, nights: 3 }, animals: { pets: 1, horses: 0 }, extras: [{ item: 18, name: '9 holes', qty: 2, price: 30 }] })
  assert.deepEqual((({ total, due, inFull }) => ({ total, due, inFull }))(amounts(c, '2027-06-09')), { total: 31500, due: 15750, inFull: false })
  assert.equal(amounts(c, '2027-06-10').due, 31500)
})

test('payments need the switch and the matching key', () => {
  const env = { PAYMENTS: 'live', DATABASE_URL: 'x', SITE_URL: 'x', STRIPE_SECRET_KEY: 'sk_test_x' }
  assert.equal(paymentsMode(env), 'off')
  assert.equal(paymentsMode({ ...env, PAYMENTS: 'test' }), 'test')
  assert.equal(paymentsMode({ ...env, PAYMENTS: 'test', STRIPE_SECRET_KEY: 'sk_live_x' }), 'off')
  assert.equal(paymentsMode({ ...env, PAYMENTS: undefined }), 'off')
  assert.equal(paymentsMode({ ...env, STRIPE_SECRET_KEY: 'rk_live_x' }), 'live')
})

test('webhook signatures', () => {
  const now = 1_800_000_000_000, t = now / 1000, body = '{"a":1}'
  const v1 = createHmac('sha256', 's').update(`${t}.${body}`).digest('hex')
  assert.ok(verifyWebhook(body, `t=${t},v1=${v1}`, 's', now))
  assert.ok(!verifyWebhook(body + ' ', `t=${t},v1=${v1}`, 's', now))
  assert.ok(!verifyWebhook(body, `t=${t},v1=${v1}`, 's', now + 400_000))
  assert.ok(!verifyWebhook(body, `t=${t},v1=00`, 's', now))
  assert.ok(!verifyWebhook(body, null, 's', now))
})

test('the guest form', () => {
  const ok = { name: 'A B', email: 'A@b.ca', phone: '(250) 555-0100', lengthFt: '28', agree: true }
  assert.equal((readGuest(ok, true) as any).guest.email, 'a@b.ca')
  for (const bad of [{ name: '' }, { email: 'x' }, { phone: '123' }, { lengthFt: '' }, { agree: false }]) assert.ok('error' in readGuest({ ...ok, ...bad }, true))
})
