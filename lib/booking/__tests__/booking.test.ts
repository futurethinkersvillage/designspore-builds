import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CATEGORIES } from '../catalog'
import { parseRate, reserveUrl } from '../checkfront'
import { fits, siteLength, siteState } from '../fit'
import { firstBookableNight, inSeason, isIsoDate, stayInSeason } from '../season'
import { priceStay, readExtras, readTrip, tripQuery } from '../trip'
import type { Equipment, SiteRow } from '../types'
import { readInquiry } from '../../inquiry'

const rig = (o: Partial<Equipment> = {}): Equipment => ({ type: null, lengthFt: null, slideOuts: 'none', ...o })
const site = (o: Partial<SiteRow> = {}): SiteRow => ({ number: 5, maxLengthFt: 38, widthFt: 20, free: true, nightly: 65, ...o })
const TODAY = '2027-06-01'

test('dates: only real calendar days pass', () => {
  assert.ok(isIsoDate('2028-02-29'))
  for (const bad of ['2027-02-30', 'garbage', '', '2027-7-1', undefined, null, 20270701]) assert.equal(isIsoDate(bad), false)
})

test('season: May 1 to October 10, and winter points to the next May', () => {
  assert.ok(inSeason('2027-05-01') && inSeason('2027-10-09'))
  assert.ok(!inSeason('2027-04-30') && !inSeason('2027-10-10'))
  assert.equal(firstBookableNight('2026-12-22'), '2027-05-01')
  assert.equal(firstBookableNight('2027-02-01'), '2027-05-01')
  assert.equal(firstBookableNight('2027-07-04'), '2027-07-04')
})

test('trip: bad links become "no dates", never an error', () => {
  const none = (q: Record<string, string>) => assert.equal(readTrip(q, TODAY).from, null)
  none({})
  none({ from: 'x', to: 'y' })
  none({ from: '2027-02-30', to: '2027-03-02' })
  none({ from: '2027-07-05', to: '2027-07-05' })
  none({ from: '2027-07-05', to: '2027-07-01' })
  none({ from: '2027-05-20', to: '2027-05-22' })
  none({ from: '2027-07-01', to: '2099-01-01' })
  assert.deepEqual(readTrip({ from: '2027-07-09', to: '2027-07-12', guests: '4' }, TODAY), { from: '2027-07-09', to: '2027-07-12', guests: 4, nights: 3 })
  assert.equal(readTrip({ guests: '999' }, TODAY).guests, 2)
})

test('extras: unknown items and silly amounts are dropped', () => {
  assert.deepEqual(readExtras({ extras: '18:2,999:1,139:0,19:-1,17:500,57:1' }), [{ item: 18, qty: 2 }, { item: 57, qty: 1 }])
})

test('price: extra guests, extras and GST', () => {
  const p = priceStay({ slug: 'creekside-rv', nightly: 65, nights: 3, guests: 4, extras: [{ price: 30, qty: 2 }] })
  assert.deepEqual([p.stay, p.guestFee, p.extras, p.subtotal, p.gst, p.total], [195, 30, 60, 285, 14.25, 299.25])
  assert.equal(priceStay({ slug: 'sleeping-cabins', nightly: 70, nights: 3, guests: 4 }).subtotal, 300)
  assert.equal(priceStay({ slug: 'tenting', nightly: 40, nights: 1, guests: 1 }).guestFee, 0)
})

test('fit: no RV is offered a site it is too long or too wide for', () => {
  for (let len = 8; len <= 60; len++) assert.equal(fits(site(), rig({ lengthFt: len })).ok, len <= 38)
  assert.equal(fits(site({ widthFt: 12 }), rig({ slideOuts: 'both' })).ok, false)
  assert.equal(fits(site({ maxLengthFt: null }), rig({ lengthFt: 50 })).ok, true)
  for (const n of [1, 2, 121, 128]) assert.equal(siteLength(n, 48.6), 25)
  assert.equal(siteLength(5, 38.9), 38)
})

test('site state: booked beats too small, and only a free site can be chosen', () => {
  assert.equal(siteState(site({ free: false }), rig({ lengthFt: 50 }), 5), 'taken')
  assert.equal(siteState(site(), rig({ lengthFt: 50 }), 5), 'no-fit')
  assert.equal(siteState(site(), rig(), 5), 'selected')
})

test('live rates: the shapes the reservation system really returns', () => {
  const price = (qty: string) => ({ price: { param: { qty } } })
  // An RV site group has a total only. It must not become $0 a night.
  assert.deepEqual(parseRate({ status: 'AVAILABLE', available: 45, sub_total: '195.00', summary: { price: { param: [] } } }, false, 3), { status: 'open', left: 45, nightly: 65, each: 195 })
  assert.deepEqual(parseRate({ status: 'AVAILABLE', available: 3, sub_total: '210.00', summary: price('$70.00') }, false, 3), { status: 'open', left: 3, nightly: 70, each: 70 })
  // Golf is one price for the whole stay; laundry is priced by the day.
  assert.equal(parseRate({ status: 'AVAILABLE', available: 1e9, sub_total: '30.00', summary: price('$30.00') }, true, 3)?.each, 30)
  assert.equal(parseRate({ status: 'AVAILABLE', available: 1e9, sub_total: '28.00', summary: price('$7.00') }, true, 3)?.each, 7)
  assert.equal(parseRate({ status: 'AVAILABLE', available: 1e9, sub_total: '30.00' }, true, 1)?.left, null)
  assert.equal(parseRate({ status: 'AVAILABLE', available: 5, sub_total: 0 }, false, 1)?.status, 'full')
  assert.equal(parseRate({ status: 'CLOSED', available: 0 }, false, 1)?.status, 'closed')
  assert.equal(parseRate({ status: 'SOLDOUT', available: 0, sub_total: '195.00' }, false, 3)?.status, 'full')
  assert.equal(parseRate(undefined, false, 1), null)
})

test('season: a stay must end by October 10 of the same year', () => {
  assert.ok(stayInSeason('2027-10-08', '2027-10-10'))
  assert.ok(!stayInSeason('2027-10-08', '2027-10-11'))
  assert.ok(!stayInSeason('2027-04-30', '2027-05-02'))
  assert.ok(!stayInSeason('2028-01-10', '2028-01-11'))
})

test('links: the trip survives a round trip, and the reserve link has the dates and items', () => {
  const t = readTrip({ from: '2027-07-09', to: '2027-07-12', guests: '3' }, TODAY)
  const q = Object.fromEntries(new URLSearchParams(tripQuery(t, { item: 1, site: 5, extras: '18:2' })))
  assert.deepEqual(readTrip(q, TODAY), t)
  assert.equal(q.site, '5')
  assert.match(reserveUrl('2027-07-09', '2027-07-12', [1, 18]), /start_date=2027-07-09&end_date=2027-07-12&filter_item_id=1,18$/)
})

test('catalogue: slugs and sites are unique', () => {
  const sites = CATEGORIES.flatMap(c => c.sites)
  assert.equal(new Set(sites).size, sites.length)
  assert.equal(new Set(CATEGORIES.map(c => c.slug)).size, CATEGORIES.length)
})

test('messages: required fields, spam trap, and no header injection', () => {
  const ok = { kind: 'contact', name: 'A\r\nBcc: x@y.z', email: 'a@b.ca', message: 'hi' }
  const r = readInquiry(ok)
  assert.ok('inquiry' in r && !/[\r\n]/.test(r.inquiry.name))
  assert.ok('error' in readInquiry({ ...ok, email: 'a@b' }))
  assert.ok('error' in readInquiry({ ...ok, email: 'a@b.ca, c@d.ca' }))
  assert.ok('error' in readInquiry({ ...ok, message: ' ' }))
  assert.ok('error' in readInquiry(null))
  assert.ok('spam' in readInquiry({ ...ok, website: 'http://x' }))
  assert.ok('inquiry' in readInquiry({ ...ok, kind: 'village', message: '' }))
})
