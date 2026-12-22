import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STAFF_ID as me, choice, db, guest, hold, mails, one, pay, stripe } from '../../booking/__tests__/harness'
import { claimSpot, createHold, openBooking } from '../../booking/reserve'
import { parseDates, spotName } from '../checkfront-bookings'
import { cancelStay, closeSpot, findStays, loadBlocks, loadStay, move, needsAttention, openSpot, ourDay, policyRefund, sendRefund, step, takePayment } from '../desk'

const open = async () => true
async function paidStay(site: number, o = {}) {
  const h = await hold(choice('creekside-rv', { site, ...o }))
  await pay(h)
  return { ...h, id: (await openBooking(h.token))!.id }
}
const status = async (id: string) => (await one('SELECT status FROM reservations WHERE id = $1', [id])).status

test('check in, check out and undo, only in order and not early', async () => {
  const { id } = await paidStay(107)
  await assert.rejects(step(me, id, 'check_in', '2027-07-08'), /arrival day/)
  await assert.rejects(step(me, id, 'check_out', '2027-07-09'), /changed/)
  await step(me, id, 'check_in', '2027-07-09')
  await assert.rejects(step(me, id, 'check_in', '2027-07-09'), /changed/)
  await step(me, id, 'check_out'); await step(me, id, 'undo_check_out')
  assert.equal(await status(id), 'checked_in')
  assert.deepEqual((await loadStay(id))!.history.map(h => h.action), ['check_in', 'check_out', 'undo_check_out'])
})

test('a no-show frees the site', async () => {
  const { id } = await paidStay(107)
  await step(me, id, 'no_show', '2027-07-10')
  await hold(choice('creekside-rv', { site: 107 }))
})

test('a stay moves to a free site, never to a taken or closed one', async () => {
  const a = await paidStay(107)
  await paidStay(108)
  assert.ok(!(await loadStay(a.id))!.freeSites.some(s => s.number === 107 || s.number === 108))
  await assert.rejects(move(me, a.id, 108, open), /Site 108 is taken/)
  await assert.rejects(move(me, a.id, 109, async () => false), /Checkfront/)
  const [{ id: unit }] = (await db.query(`SELECT id FROM inventory_units WHERE label = '110'`)).rows
  await closeSpot(me, unit, '2027-07-01', '2027-08-01', 'Repair')
  await assert.rejects(move(me, a.id, 110, open), /closed/)
  await move(me, a.id, 109, open)
  assert.equal((await loadStay(a.id))!.booking.label, '109')
  await hold(choice('creekside-rv', { site: 107 }))
})

test('desk payments: a double press counts once, and never more than the balance', async () => {
  const { id } = await paidStay(107)
  await assert.rejects(takePayment(me, id, 'cash', 10238, 'a'), /balance is only \$102\.37/)
  await assert.rejects(takePayment(me, id, 'cash', NaN, 'a'), /amount/)
  await takePayment(me, id, 'clover', 5000, 'b'); await takePayment(me, id, 'clover', 5000, 'b')
  assert.equal((await loadStay(id))!.booking.balance, 5237)
})

test('cancel gives back card money through Stripe, newest first, and frees the site', async () => {
  const h = await paidStay(107)
  await takePayment(me, h.id, 'cash', 5000, 'c')
  await assert.rejects(cancelStay(me, h.id, 15239, true), /paid only \$152\.38/)
  assert.equal(await status(h.id), 'confirmed')
  mails.length = 0
  await cancelStay(me, h.id, 9000, true)
  const d = (await loadStay(h.id))!
  assert.deepEqual(d.payments.map(p => [p.method, p.amount, p.status]), [['card', 10238, 'succeeded'], ['cash', 5000, 'succeeded'], ['cash', -5000, 'succeeded'], ['card', -4000, 'succeeded']])
  assert.equal(stripe.sessions.get(h.session).refunded, 4000)
  assert.equal(d.booking.status, 'cancelled')
  assert.match(mails[0].text, /Your refund is \$90\.00/)
  await assert.rejects(cancelStay(me, h.id, 100, false), /cannot be cancelled/)
  await hold(choice('creekside-rv', { site: 107 }))
})

test('a refund with no answer stays visible, and a repeat pays once', async () => {
  const h = await paidStay(107)
  process.env.STRIPE_API_BASE = 'http://localhost:1'
  await cancelStay(me, h.id, 5000, false)
  process.env.STRIPE_API_BASE = stripe.url
  assert.match((await needsAttention())[0].attention!, /refund did not go through/)
  const row = (await loadStay(h.id))!.payments.find(p => p.refundOf)!
  assert.equal(row.status, 'pending')
  await sendRefund(row.id); await sendRefund(row.id)
  assert.equal(stripe.sessions.get(h.session).refunded, 5000)
  assert.equal((await needsAttention()).length, 0)
})

test('a refund that Stripe refuses is marked, and can be tried again', async () => {
  const h = await paidStay(107)
  stripe.sessions.get(h.session).refunded = 10238
  await cancelStay(me, h.id, 5000, false)
  const row = () => loadStay(h.id).then(d => d!.payments.find(p => p.refundOf)!)
  assert.equal((await row()).status, 'failed')
  stripe.sessions.get(h.session).refunded = 0
  await sendRefund((await row()).id)
  assert.equal((await row()).status, 'succeeded')
})

test('a guest who paid too late gets a new site', async () => {
  const h = await hold(choice('creekside-rv', { site: 107 }))
  await db.query(`UPDATE reservations SET status = 'expired'`)
  await paidStay(107)
  await pay(h)
  const { id } = await one('SELECT id FROM reservations WHERE access_token = $1', [h.token])
  assert.match((await needsAttention())[0].attention!, /Paid/)
  await assert.rejects(move(me, id, 107, open), /taken/)
  await move(me, id, 111, open)
  const b = (await openBooking(h.token))!
  assert.deepEqual([b.status, b.label, b.needsReview], ['confirmed', '111', false])
})

test('the policy amount', () => {
  const payments = [{ method: 'card', amount: 10238, status: 'succeeded' }, { method: 'cash', amount: 5000, status: 'succeeded' }]
  assert.equal(policyRefund({ from: '2027-07-09', payments }, '2027-06-09'), 15238 - 327)
  assert.equal(policyRefund({ from: '2027-07-09', payments }, '2027-06-10'), 0)
})

test('a phone booking is confirmed at once, blocks its site and needs no email', async () => {
  const c = await claimSpot(choice('creekside-rv', { site: 107 }), { ...guest, email: '' }, { by: 'phone', staffId: me })
  assert.ok(typeof c === 'object')
  const d = (await loadStay(c.id))!
  assert.deepEqual([d.booking.status, d.booking.paid, d.booking.balance], ['confirmed', 0, 20475])
  assert.equal(await createHold(choice('creekside-rv', { site: 107 }), guest, '/book'), 'gone')
  assert.equal((await needsAttention()).length, 0)
  assert.equal((await ourDay('2027-07-12')).length, 1)
  assert.equal((await ourDay('2027-07-13')).length, 0)
})

test('find by part of a name, phone or code', async () => {
  await paidStay(107)
  for (const t of ['guest', '555-0100', 'TEST-2027', 'guest@example']) assert.equal((await findStays(t)).length, 1, t)
  for (const t of ['%%', '999-9999', 'nobody']) assert.equal((await findStays(t)).length, 0, t)
})

test('a spot with a guest cannot be closed, and an open spot can be sold again', async () => {
  await paidStay(107)
  const unit = async (n: string) => (await one('SELECT id FROM inventory_units WHERE label = $1', [n])).id
  await assert.rejects(closeSpot(me, await unit('107'), '2027-07-10', '2027-07-11', ''), /has this spot/)
  await closeSpot(me, await unit('108'), '2027-07-01', '2027-07-31', '')
  assert.equal(await createHold(choice('creekside-rv', { site: 108 }), guest, '/book'), 'gone')
  await openSpot((await loadBlocks())[0].id)
  await hold(choice('creekside-rv', { site: 108 }))
})

test('Checkfront dates and site names', () => {
  assert.deepEqual(parseDates('Fri Aug 14 2026 - Sun Aug 16 2026'), ['2026-08-14', '2026-08-16'])
  assert.deepEqual(parseDates('Fri Aug 14, 2026'), ['2026-08-14', '2026-08-14'])
  assert.equal(parseDates('soon'), null)
  assert.equal(spotName('#007 - Creekside Serviced RV Site - Power'), 'Site 7')
  assert.equal(spotName('Sleeping Cabin (Camping Pod)'), 'Sleeping Cabin')
})
