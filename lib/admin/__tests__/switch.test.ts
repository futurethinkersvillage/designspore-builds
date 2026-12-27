import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STAFF_ID as me, choice, db, guest, hold, one, pay, world } from '../../booking/__tests__/harness'
import { getLive, usesOwn } from '../../booking/checkfront'
import { createHold } from '../../booking/reserve'
import { SITE_ITEMS } from '../../booking/site-items'
import { addPeriod, removePeriod, setPrice } from '../members'
import { leaveCheckfront, planCopy, returnToCheckfront } from '../switch'
import { findStays, step } from '../desk'

const T = '2026-12-26'
/** Midnight on Checkfront's server in summer. In BC it is still the day before. */
const at = (d: string) => Date.parse(`${d}T05:00:00Z`) / 1000
const it = (id: number, name: string, from: string, to: string, qty = 1) => ({ id, name, qty, start_date: at(from), end_date: at(to) })
let n = 0
const cf = (items: object[], o = {}) => ({ id: `CF${++n}`, status_id: 'PART', customer_name: 'Jo Smith', customer_email: `jo${n}@example.com`, customer_phone: '2505550101', total: '273.00', amount_paid: '136.50', start_date: (items[0] as { start_date: number }).start_date, items: Object.fromEntries(items.map((x, i) => [i + 1, x])), ...o })
const site = (num: number, from: string, to: string) => it(SITE_ITEMS[num], `#${String(num).padStart(3, '0')} - Creekside`, from, to)

// Checkfront says 32 and 6 for the first two: it counts the four small sites twice, and one site we do not sell.
test('our stock counts every spot once', async () => {
  world.bookings = [cf([site(107, '2027-06-01', '2027-06-03')])]
  await leaveCheckfront(me, T)
  const live = (await getLive('2027-07-09', '2027-07-12'))!
  const left = Object.fromEntries([1, 2, 140, 13, 3, 131, 132, 12, 127, 54].map(i => [i, live.item(i)?.left]))
  assert.deepEqual(left, { 1: 28, 2: 5, 140: 4, 13: 30, 3: 3, 131: 2, 132: 1, 12: 3, 127: 1, 54: 20 })
  assert.equal(live.item(1)!.nightly, 65)
  assert.equal((await getLive('2027-12-01', '2027-12-03'))!.item(1)!.status, 'closed')
})

test('leave Checkfront: every stay is copied and blocks its own site', async () => {
  world.bookings = [
    cf([site(107, '2027-07-09', '2027-07-12'), site(108, '2027-07-09', '2027-07-12'), it(20, 'Firewood bundle', '2027-07-09', '2027-07-09', 2)]),
    cf([it(115, 'Serviced RV Site By Lower House', '2027-07-30', '2027-08-07', 2)], { status_id: 'PEND', customer_email: '' }),
    cf([it(20, 'Firewood bundle', '2027-07-01', '2027-07-01')]),
    cf([site(109, '2027-07-09', '2027-07-12')], { status_id: 'VOID' }),
  ]
  const p = await planCopy(T)
  assert.deepEqual(p.stays.map(s => s.code), ['CF2-1', 'CF2-2', 'CF3-1', 'CF3-2'])
  assert.deepEqual(p.dayOnly.map(d => d.what), ['1 x Firewood bundle'])
  assert.equal(Number((await one('SELECT COUNT(*) AS n FROM reservations')).n), 0, 'the plan writes nothing')
  assert.deepEqual(await leaveCheckfront(me, T), { copied: 4 })
  assert.ok(await usesOwn())
  await assert.rejects(leaveCheckfront(me, T), /already done/)
  const live = (await getLive('2027-07-09', '2027-07-12'))!
  assert.deepEqual([live.site(107)!.left, live.site(108)!.left, live.site(109)!.left, live.item(1)!.left], [0, 0, 1, 26])
  assert.equal(await createHold(choice('creekside-rv', { site: 107 }), guest, '/book'), 'gone')
  await pay(await hold(choice('creekside-rv', { site: 109 })))
  const [a] = await findStays('CF2-1')
  assert.ok(a)
  const money = await one(`SELECT SUM(total_cents)::int AS total, (SELECT SUM(amount_cents)::int FROM payments WHERE method = 'checkfront') AS paid FROM reservations WHERE code LIKE 'CF2%'`)
  assert.deepEqual([money.total, money.paid], [27300, 27300])
  assert.match((await one(`SELECT staff_notes FROM reservations WHERE code = 'CF3-1'`)).staff_notes, /pending/)
})

test('the copy has the same dates as Checkfront, or it stops', async () => {
  world.bookings = [cf([site(107, '2027-07-09', '2027-07-12')], { words: 'Fri Jul 9 2027 - Mon Jul 12 2027' })]
  assert.deepEqual((await planCopy(T)).stays.map(s => [s.from, s.to]), [['2027-07-09', '2027-07-12']])
  world.bookings[0].words = 'Sat Jul 10 2027 - Mon Jul 12 2027'
  await assert.rejects(leaveCheckfront(me, T), /do not agree/)
  assert.equal(Number((await one('SELECT COUNT(*) AS n FROM reservations')).n), 0)
})

test('two stays on one site stop the copy, and nothing is written', async () => {
  world.bookings = [cf([site(107, '2027-07-09', '2027-07-12')]), cf([site(107, '2027-07-11', '2027-07-13')])]
  await assert.rejects(leaveCheckfront(me, T), /same site/)
  world.bookings = [cf([site(107, '2027-07-09', '2027-07-12')]), cf([site(107, '2027-07-12', '2027-07-13')])]
  await leaveCheckfront(me, T)
})

test('a site that this website already sold stops the copy', async () => {
  await pay(await hold(choice('creekside-rv', { site: 107 })))
  world.bookings = [cf([site(110, '2027-07-01', '2027-07-05')]), cf([site(107, '2027-07-09', '2027-07-12')])]
  await assert.rejects(leaveCheckfront(me, T), /no free spot/)
  assert.equal(Number((await one(`SELECT COUNT(*) AS n FROM reservations WHERE channel = 'checkfront'`)).n), 0)
  assert.equal(await usesOwn(), false)
})

test('go back and leave again: no double stays', async () => {
  world.bookings = [cf([site(107, '2027-07-09', '2027-07-12')])]
  await leaveCheckfront(me, T); await returnToCheckfront(me)
  assert.equal(await usesOwn(), false)
  assert.equal((await getLive('2027-07-09', '2027-07-12'))!.site(107)!.left, 1)
  world.bookings[0].items[1].end_date = at('2027-07-13')
  await leaveCheckfront(me, T)
  const r = await one(`SELECT COUNT(*)::int AS n, MAX(departs_on)::text AS d FROM reservations`)
  assert.deepEqual([r.n, r.d], [1, '2027-07-13'])
  const { id } = await one('SELECT id FROM reservations')
  await step(me, id, 'check_in', '2027-07-09')
  await assert.rejects(returnToCheckfront(me), /already changed/)
})

test('without payments, the switch does nothing', async () => {
  process.env.PAYMENTS = 'off'
  world.bookings = [cf([site(107, '2027-07-09', '2027-07-12')])]
  await assert.rejects(leaveCheckfront(me, T), /payments/)
  await db.query(`INSERT INTO settings (key, value) VALUES ('source', '"own"')`)
  assert.equal(await usesOwn(), false)
})

test('own prices: a special price, by the night, and a day limit for the sauna', async () => {
  world.bookings = [cf([site(120, '2027-06-01', '2027-06-03')])]
  await leaveCheckfront(me, T)
  await setPrice(me, 1, 7000)
  await addPeriod(me, 1, '2027-07-11', '2027-07-20', 10000)
  await assert.rejects(addPeriod(me, 1, '2027-07-20', '2027-07-22', 9000), /already a special price/)
  assert.equal((await getLive('2027-07-09', '2027-07-12'))!.item(1)!.nightly, 80)
  assert.equal((await getLive('2027-07-09', '2027-07-12'))!.site(107)!.nightly, 80)
  await removePeriod(me, (await one('SELECT id FROM price_periods')).id)
  assert.equal((await getLive('2027-07-09', '2027-07-12'))!.item(1)!.nightly, 70)
  await setPrice(me, 1, 6500)
  assert.equal((await getLive('2027-07-09', '2027-07-10'))!.item(139)!.left, 1)
  await hold(choice('creekside-rv', { to: '2027-07-10', extras: [{ item: 139, name: 'Private sauna session', qty: 1, price: 50 }] as never }))
  assert.equal((await getLive('2027-07-09', '2027-07-10'))!.item(139)!.left, 0)
})
