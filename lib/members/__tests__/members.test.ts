import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STAFF_ID as me, choice, db, hold, lapse, mails, one, pay, set, stripe } from '../../booking/__tests__/harness'
import { amounts, createHold, openBooking, releaseExpired, settle } from '../../booking/reserve'
import { guest } from '../../booking/__tests__/harness'
import { cancelStay, takePayment } from '../../admin/desk'
import { addMember, changeBalance, endMembership, issueSeason, loadMember } from '../../admin/members'
import { getSession } from '../../pay/stripe'
import { safePath } from '../auth'
import { annualOffer, buyAnnual, checkPurchases } from '../buy'
import { isLongWeekendNight, membershipOn } from '../membership'
import { offerFor, opensLater, takeOffer } from '../offer'
import { balanceIn, balances } from '../wallet'

const perks = () => db.exec(`INSERT INTO perks (tier, kind, percent_off, days_early, amount, account_type, category_id) VALUES
  ('founding_rv','rate_discount',10,NULL,NULL,NULL,(SELECT id FROM unit_categories WHERE slug = 'creekside-rv')),
  ('founding_rv','booking_window',NULL,45,NULL,NULL,NULL),
  ('founding_rv','entitlement',NULL,NULL,5,'entitlement_nights',(SELECT id FROM unit_categories WHERE slug = 'creekside-rv')),
  ('founding_rv','entitlement',NULL,NULL,5,'entitlement_golf',NULL)`)
async function founder(credits = 0) {
  await perks()
  const id = await addMember(me, { email: 'member@example.com', name: 'Test Member', phone: '', tier: 'founding_rv', plan: '', from: '2027-01-01', to: null })
  const m = (await loadMember(id))!.memberships[0]
  await issueSeason(me, m.id, 2027)
  if (credits) await changeBalance(me, { guestId: id, bucket: 'credits_general', year: 2027, amount: credits, add: true, reason: 'Test', once: 'seed' })
  return { id, m: m.id }
}
const nights = async (id: string) => balanceIn(await balances(id), 'entitlement_nights', 2027)
const credits = async (id: string) => balanceIn(await balances(id), 'credits_general')
/** Friday July 9 to Monday July 12, 2027: 3 nights at $65. */
const use = async (id: string, q: Record<string, string>) => choice('creekside-rv', { site: 107, member: takeOffer(await offerFor(id, 'creekside-rv', '2027-07-09', '2027-07-12'), q) })

test('a founding membership always needs a staff member, in the database too', async () => {
  await db.query(`INSERT INTO guests (email) VALUES ('x@example.com')`)
  const add = (equity: boolean) => db.query(`INSERT INTO memberships (guest_id, tier, equity_linked, starts_on) SELECT id, 'founding_rv', $1, '2027-01-01' FROM guests`, [equity])
  await assert.rejects(add(false), /founding_is_equity/)
  await assert.rejects(add(true), /equity_tiers_need_staff/)
})

test('season benefits are added once', async () => {
  const { id, m } = await founder()
  await assert.rejects(issueSeason(me, m, 2027), /already has/)
  await assert.rejects(issueSeason(me, m, 2026), /does not cover/)
  assert.equal(await nights(id), 5)
  assert.equal(balanceIn(await balances(id), 'entitlement_golf', 2027), 5)
  await assert.rejects(addMember(me, { email: 'member@example.com', name: 'A', phone: '', tier: 'founding_rv', plan: '', from: '2027-02-01', to: null }), /already has/)
})

test('staff cannot take more than there is, and a double press counts once', async () => {
  const { id } = await founder(1000)
  const o = { guestId: id, bucket: 'entitlement_golf' as const, year: 2027, amount: 2, add: false, reason: '9 holes', once: 'g1' }
  await changeBalance(me, o); await changeBalance(me, o)
  assert.equal(balanceIn(await balances(id), 'entitlement_golf', 2027), 3)
  await assert.rejects(changeBalance(me, { ...o, amount: 4, once: 'g2' }), /not enough. Golf: 3 rounds/)
  await assert.rejects(changeBalance(me, { ...o, reason: ' ', once: 'g3' }), /what it is for/)
})

test('free nights come off first, then the member rate, then tax, then credits', async () => {
  const { id } = await founder(5000)
  const c = await use(id, { free: '2', credits: '1' })
  const a = amounts(c)
  // 3 x 65 = 195, less 130 free, less 10% of 65 = 58.50, with GST 61.43 (61.425 rounds up).
  assert.deepEqual([a.price.nightsOff, a.price.memberOff, a.total, a.credits, a.due], [130, 6.5, 6143, 5000, 1143])
  const h = await hold(c)
  assert.deepEqual([await nights(id), await credits(id)], [3, 0])
  await pay(h)
  const b = (await openBooking(h.token))!
  assert.deepEqual([b.status, b.total, b.paid, b.balance], ['confirmed', 6143, 6143, 0])
  assert.match(mails[0].text, /Free nights used: 2[\s\S]*Paid with credits: \$50\.00/)
})

test('a hold that ends gives everything back, once', async () => {
  const { id } = await founder(5000)
  await hold(await use(id, { free: '3', credits: '1' }).then(c => ({ ...c, extras: [{ item: 139, name: 'Sauna', qty: 2, price: 50 }] as never })))
  assert.deepEqual([await nights(id), await credits(id)], [2, 0])
  await lapse(); await releaseExpired(); await releaseExpired()
  assert.deepEqual([await nights(id), await credits(id)], [5, 5000])
})

test('a late payment uses the free nights again, or tells the office', async () => {
  const { id } = await founder()
  const h = await hold(await use(id, { free: '2' }))
  stripe.pay(h.session)
  await db.query(`UPDATE reservations SET status = 'held', held_until = now() - interval '1 minute'`)
  // The payment finished after the hold was already swept.
  const { undoStay } = await import('../wallet'); const { transaction } = await import('../../db')
  const r = await one('SELECT id, code FROM reservations')
  const sweep = async () => { await db.query(`UPDATE reservations SET status = 'expired'`); await transaction(q => undoStay(q, { id: r.id, guestId: id, code: r.code, from: '2027-07-09' })) }
  await sweep(); assert.equal(await nights(id), 5)
  await settle(await getSession(h.session))
  assert.equal((await one('SELECT status FROM reservations')).status, 'confirmed')
  assert.equal(await nights(id), 3)
})

test('when credits and nights cover all, there is no payment page', async () => {
  const { id } = await founder(100000)
  const h = await createHold(await use(id, { free: '1', credits: '1' }), guest, '/book')
  assert.ok(typeof h === 'object'); assert.match(h.url, /\/booking\//)
  const b = (await openBooking(h.token))!
  assert.deepEqual([b.status, b.balance], ['confirmed', 0])
  assert.equal(mails.length, 2)
  await lapse(); await releaseExpired()
  assert.equal((await openBooking(h.token))!.status, 'confirmed')
})

test('the last cents are never too small for a card', async () => {
  const { id } = await founder(6130)
  const a = amounts(await use(id, { free: '2', credits: '1' }))
  assert.deepEqual([a.credits, a.due], [6093, 50])
})

test('one balance cannot pay for two stays', async () => {
  const { id } = await founder()
  const c = await use(id, { free: '3' })
  await hold(c)
  await assert.rejects(createHold({ ...c, site: 108 }, guest, '/book'), /insufficient|not enough|balance/i)
  assert.equal(await nights(id), 2)
  assert.equal(Number((await one('SELECT COUNT(*) AS n FROM reservations')).n), 1)
})

test('cancel: credits come back, and free nights only in time', async () => {
  const { id } = await founder(5000)
  const h = await hold(await use(id, { free: '2', credits: '1' })); await pay(h)
  const stay = (await openBooking(h.token))!.id
  await cancelStay(me, stay, 6143, false)
  assert.deepEqual([await nights(id), await credits(id)], [5, 5000])
})

test('the desk takes credits, up to what the guest has', async () => {
  const { id } = await founder(3000)
  const h = await hold(await use(id, {})); await pay(h)
  const stay = (await openBooking(h.token))!.id
  await assert.rejects(takePayment(me, stay, 'credits', 3001, 'c1'), /does not have/)
  await takePayment(me, stay, 'credits', 3000, 'c2'); await takePayment(me, stay, 'credits', 3000, 'c2')
  assert.equal(await credits(id), 0)
})

test('free nights: not on a long weekend, not for another kind of stay', async () => {
  const { id } = await founder()
  const at = (slug: string, a: string, b: string) => offerFor(id, slug, a, b)
  assert.deepEqual([(await at('creekside-rv', '2027-07-30', '2027-08-02')).nights, (await at('creekside-rv', '2027-07-30', '2027-08-02')).noNights], [0, 'long-weekend'])
  assert.deepEqual([(await at('glamping-dome', '2027-07-09', '2027-07-12')).noNights, (await at('glamping-dome', '2027-07-09', '2027-07-12')).percent], ['other-stay', 0])
  // Next season's nights are not this season's.
  assert.equal((await at('creekside-rv', '2028-07-09', '2028-07-12')).nights, 0)
})

test('BC long weekends', () => {
  const yes = ['2027-05-21', '2027-05-23', '2027-07-30', '2027-08-01', '2027-09-03', '2027-10-08', '2028-06-30', '2028-07-02']
  const no = ['2027-05-20', '2027-07-01', '2026-06-30', '2027-05-24', '2027-07-09', '2027-08-02', '2027-09-06', '2027-10-11', '2026-07-05']
  assert.deepEqual(yes.filter(d => !isLongWeekendNight(d)), [])
  assert.deepEqual(no.filter(isLongWeekendNight), [])
})

const buyer = async () => { const g = await one(`INSERT INTO guests (email) VALUES ('buyer@example.com') RETURNING id`); return { id: g.id as string, email: 'buyer@example.com', name: '', phone: '' } }

test('the annual membership: hidden by default, bought once, one year', async () => {
  const g = await buyer()
  assert.equal(await buyAnnual(g, 'individual'), 'closed')
  await set('annual', { on: true, individual: 20000, household: 35000, percent: 10 })
  assert.equal((await annualOffer()).total.individual, 21000)
  const r = await buyAnnual(g, 'individual', '2027-05-01')
  assert.ok(typeof r === 'object')
  assert.equal(await membershipOn(g.id, '2027-06-01'), null)
  stripe.pay(r.url.split('/').at(-1)); await checkPurchases(g.id); await checkPurchases(g.id)
  const m = (await membershipOn(g.id, '2027-06-01'))!
  assert.deepEqual([m.tier, m.from, m.to, m.test], ['annual', '2027-05-01', '2028-05-01', true])
  assert.equal(Number((await one('SELECT COUNT(*) AS n FROM payments WHERE membership_id IS NOT NULL')).n), 1)
  assert.equal(mails.length, 2)
  assert.equal(await buyAnnual(g, 'individual', '2027-06-01'), 'have')
  assert.equal(await membershipOn(g.id, '2028-05-01'), null)
  assert.equal((await offerFor(g.id, 'glamping-dome', '2027-07-09', '2027-07-12')).percent, 10)
  // Test money buys nothing on the real site.
  process.env.PAYMENTS = 'live'; process.env.STRIPE_SECRET_KEY = 'sk_live_x'
  assert.equal(await membershipOn(g.id, '2027-06-01'), null)
})

test('an ended membership gives nothing more, but the balance stays', async () => {
  const { id, m } = await founder(1000)
  await endMembership(me, m)
  const o = await offerFor(id, 'creekside-rv', '2027-07-09', '2027-07-12')
  assert.deepEqual([o.percent, o.nights, o.credits], [0, 0, 1000])
})

test('a season that is not open yet', async () => {
  assert.equal(await opensLater('2028-06-01', '2027-12-26'), null)
  await set('opens', { 2028: '2028-02-01' })
  assert.equal(await opensLater('2028-06-01', '2027-12-26'), '2028-02-01')
  assert.equal(await opensLater('2028-06-01', '2028-02-01'), null)
  assert.equal(await opensLater('2027-06-01', '2027-01-01'), null)
})

test('sign-in goes only to pages on this site', () => {
  assert.equal(safePath('/book/creekside-rv/review?from=2027-07-09&site=107'), '/book/creekside-rv/review?from=2027-07-09&site=107')
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/a\nb', '', null]) assert.equal(safePath(bad), '/member')
})
