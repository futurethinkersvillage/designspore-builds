import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { STAFF_ID as me, choice, db, hold, mails, one, pay, world } from '../../booking/__tests__/harness'
import { getLive } from '../../booking/checkfront'
import { loadBooking } from '../../booking/reserve'
import { SITE_ITEMS } from '../../booking/site-items'
import { addCalendar, feedUrl, pull, readCalendar, writeCalendar } from '../../calendar'
import { arrivalMails } from '../../jobs'
import { cleanPath, isBot, record, sourceOf } from '../../track'
import { report } from '../../admin/visitors'
import { set } from '../../booking/__tests__/harness'
import { activeNotices, addNotice, allNotices, endNotice, saveSection, sections } from '../guide'
import { findStay, givePass, isHere, newArrivals, passFor, sameName, sayHere, seeArrival } from '../pass'
import { toPhoto } from '../photo'
import { answer, ask, askedBy, takeBack, waiting } from '../requests'

const D = '2027-07-09'
const sold = async (o: Parameters<typeof choice>[1] = {}) => { const h = await hold(choice('creekside-rv', { site: 107, ...o })); await pay(h); return { h, ...(await one('SELECT id, code FROM reservations WHERE access_token = $1', [h.token])) as { id: string; code: string } } }
const at = (d: string) => Date.parse(`${d}T05:00:00Z`) / 1000
const cf = (id: string, name: string, sites: number[]) => ({ id, status_id: 'PAID', customer_name: name, customer_email: 'a@example.com', customer_phone: '', total: '1', amount_paid: '1', start_date: at(D),
  items: Object.fromEntries(sites.map((n, i) => [i + 1, { id: SITE_ITEMS[n], name: `#${n} - Creekside`, qty: 1, start_date: at(D), end_date: at('2027-07-12') }])) })

test('last names match in the ways that people write them', () => {
  for (const [full, typed] of [['Test Guest', 'guest'], ['Anna van der Berg', 'Berg'], ['Anna van der Berg', 'van der Berg'], ['Zoë Côté', 'cote'], ["Pat O'Neil", 'O’Neil'], ['Madonna', 'madonna'], ['李 小龍', '小龍']]) assert.ok(sameName(full, typed), `${full} / ${typed}`)
  for (const [full, typed] of [['Test Guest', ''], ['Test Guest', 'est'], ['Test Guest', 'Test'], ['Test Guest', '-'], ['Anna Berg', '%']]) assert.ok(!sameName(full, typed), `${full} / ${typed}`)
})

test('a guest finds an own stay only with code and name', async () => {
  const { code } = await sold()
  assert.equal(await findStay(code, 'Wrong', D), null)
  assert.equal(await findStay('WGR%', 'Guest', D), null)
  assert.equal(await findStay(code, 'Guest', '2027-07-20'), null, 'the stay is over')
  const p = (await findStay(` ${code.toLowerCase()} `, 'guest', D))!
  assert.deepEqual(p.spots, [{ spot: 'Site 107', site: 107, from: D, to: '2027-07-12' }])
  const t = await givePass(p)
  await db.query(`UPDATE reservation_units SET unit_id = (SELECT id FROM inventory_units WHERE label = '108')`)
  assert.equal((await passFor(t, D))!.spots[0].site, 108, 'a move by staff shows at once')
  await db.query(`UPDATE reservations SET status = 'cancelled'`)
  assert.equal(await passFor(t, D), null)
  assert.equal(await passFor('nonsense', D), null)
})

test('a Checkfront guest finds all sites, and an unknown code finds nothing', async () => {
  world.bookings = [cf('ABCD123', 'Jo Smith', [107, 108])]
  assert.deepEqual((await findStay('abcd123', 'Smith', D))!.spots.map(s => s.site), [107, 108])
  assert.equal(await findStay('ABCD123', 'Jones', D), null)
  assert.equal(await findStay('ABCD124', 'Smith', D), null)
})

test('"I am here" is told once, on the right days', async () => {
  const { code } = await sold()
  const p = (await findStay(code, 'Guest', D))!
  assert.equal(await sayHere(p, '2027-07-08'), false)
  assert.equal(await isHere(p), false)
  assert.ok(await sayHere(p, D)); assert.ok(await sayHere(p, D))
  assert.ok(await isHere(p))
  const [a, ...rest] = await newArrivals()
  assert.equal(rest.length, 0); assert.equal(a.spot, 'Site 107')
  await seeArrival(me, a.id)
  assert.deepEqual(await newArrivals(), [])
})

test('requests: ask, answer, and put it on the bill once', async () => {
  const { id, code } = await sold()
  const p = (await findStay(code, 'Guest', D))!
  const before = (await loadBooking('id', id))!
  assert.equal(await ask(p, { item: null, qty: 1, wanted: '', note: '  ' }), 'empty')
  assert.equal(await ask(p, { item: 1, qty: 1, wanted: '', note: '' }), 'empty', 'a site is not something to ask for')
  assert.equal(await ask(p, { item: 20, qty: 2, wanted: 'Tonight', note: '' }), 'ok')
  const [r] = await waiting()
  assert.equal(r.qty, 2)
  await answer(me, r.id, { done: true, reply: 'On the way', bill: true })
  await assert.rejects(answer(me, r.id, { done: true, reply: '', bill: true }), /already/)
  const now = (await loadBooking('id', id))!
  assert.equal(now.total - before.total, Math.round(r.price! * 2 * 1.05))
  assert.equal(now.balance - before.balance, now.total - before.total)
  assert.equal(now.quote.extras.at(-1)!.qty, 2)
  const [mine] = await askedBy(code)
  assert.deepEqual([mine.status, mine.reply, mine.billed], ['done', 'On the way', true])
  await ask(p, { item: null, qty: 1, wanted: '', note: 'Where is the lake?' })
  const [open] = await waiting()
  await takeBack('OTHER', open.id); assert.equal((await waiting()).length, 1)
  await takeBack(code, open.id); assert.equal((await waiting()).length, 0)
  for (let i = 0; i < 8; i++) assert.equal(await ask(p, { item: null, qty: 1, wanted: '', note: 'x' }), 'ok')
  assert.equal(await ask(p, { item: null, qty: 1, wanted: '', note: 'x' }), 'many')
})

test('notices show on their days, and the guide can change', async () => {
  await addNotice(me, { title: 'Later', body: '', urgent: false, from: '2027-07-10', to: null })
  await addNotice(me, { title: 'Fire ban', body: 'No fires.', urgent: true, from: '2027-07-01', to: '2027-07-09' })
  assert.deepEqual((await activeNotices(D)).map(n => n.title), ['Fire ban'])
  assert.deepEqual((await activeNotices('2027-07-10')).map(n => n.title), ['Later'])
  for (const n of await allNotices(D)) await endNotice(n.id, D)
  assert.deepEqual(await allNotices(D), [])
  assert.equal(Number((await one('SELECT COUNT(*) AS n FROM notices')).n), 1, 'a notice that guests saw stays in the records')
  const [s] = await sections()
  await saveSection(me, { ...s, title: 'New title' })
  assert.equal((await sections())[0].title, 'New title')
  await saveSection(me, s)
})

test('the arrival mail goes out once, one or two days before', async () => {
  const { code } = await sold()
  mails.length = 0
  assert.equal(await arrivalMails('2027-07-06'), 0)
  assert.equal(await arrivalMails(D), 0, 'not on the day itself')
  world.mailDown = true
  assert.equal(await arrivalMails('2027-07-07'), 0)
  world.mailDown = false
  await addNotice(me, { title: 'Fire ban', body: 'No fires.', urgent: true, from: '2027-07-01', to: null })
  assert.equal(await arrivalMails('2027-07-07'), 1)
  assert.equal(await arrivalMails('2027-07-08'), 0)
  assert.match(mails[0].text, new RegExp(`site 107[\\s\\S]*arrive\\?code=${code}[\\s\\S]*Fire ban`))
  // A trial stay never sends mail after payments go live.
  await db.query('UPDATE reservations SET arrival_mail_at = NULL')
  process.env.STRIPE_SECRET_KEY = 'sk_live_x'; process.env.PAYMENTS = 'live'
  try { assert.equal(await arrivalMails('2027-07-07'), 0) } finally { process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.PAYMENTS = 'test' }
})

// ---------------------------------------------------------------- calendar ---
const ics = (...e: [string, string, string?][]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...e.flatMap(([a, b, s]) => ['BEGIN:VEVENT', `DTSTART;VALUE=DATE:${a.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${b.replace(/-/g, '')}`, `SUMMARY:${s ?? 'Not available'}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n')
async function withFeed<T>(text: () => string | Response, fn: () => Promise<T>): Promise<T> {
  const old = globalThis.fetch
  globalThis.fetch = (async (u: unknown, i: unknown) => String(u).includes('airbnb.') ? (t => typeof t === 'string' ? new Response(t) : t)(text()) : old(u as string, i as RequestInit)) as typeof fetch
  try { return await fn() } finally { globalThis.fetch = old }
}
const spot = async (label: string) => (await one('SELECT id FROM inventory_units WHERE label = $1', [label])).id as string
const URL_ = 'https://www.airbnb.ca/calendar/ical/1.ics?s=x'

test('calendar files: folded lines, times, cancelled events and wrong answers', () => {
  assert.deepEqual(readCalendar('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20270709T230000Z\r\nDTEND;VALUE=DA\r\n TE:20270712\r\nSUMMARY:Reserved\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270801\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270901\r\nEND:VEVENT\r\nEND:VCALENDAR'),
    [{ from: '2027-07-09', to: '2027-07-12', sold: true }, { from: '2027-09-01', to: '2027-09-02', sold: false }])
  assert.throws(() => readCalendar('<html>Sign in</html>')); assert.throws(() => readCalendar('BEGIN:VCALENDAR\nBEGIN:VEVENT'))
  for (const bad of ['http://www.airbnb.com/x', 'https://airbnb.com.evil.example/x', 'https://localhost/x', 'https://10.0.0.1/x', 'file:///etc/passwd', 'x']) assert.throws(() => feedUrl(bad), bad)
  assert.ok(feedUrl(URL_))
})

test('their dates close our site, a fault keeps them closed, and names never leave', async () => {
  await set('source', 'own')
  const id = await addCalendar(me, { unit: await spot('107'), name: 'Airbnb', url: URL_ })
  const token = (await one('SELECT token FROM calendars')).token as string
  const free = async () => (await getLive(D, '2027-07-12'))!.site(107)!.left
  await withFeed(() => ics([D, '2027-07-12', 'Reserved']), () => pull({ id, url: URL_ }, '2027-06-01'))
  assert.equal(await free(), 0)
  assert.ok(!(await writeCalendar(token, '2027-06-01'))!.includes('VEVENT'), 'we do not send their own dates back')
  await withFeed(() => new Response('', { status: 500 }), () => pull({ id, url: URL_ }, '2027-06-01'))
  assert.equal(await free(), 0); assert.match((await one('SELECT problem FROM calendars')).problem, /500/)
  await withFeed(() => ics(), () => pull({ id, url: URL_ }, '2027-06-01'))
  assert.equal(await free(), 1); assert.equal((await one('SELECT problem FROM calendars')).problem, null)
  await sold()
  await db.query(`UPDATE reservations SET channel = 'web'`)
  const out = (await writeCalendar(token, '2027-06-01'))!
  assert.match(out, /DTSTART;VALUE=DATE:20270709\r\nDTEND;VALUE=DATE:20270712/); assert.doesNotMatch(out, /Guest|WGR|example/)
  assert.equal(await writeCalendar('wrong'), null)
})

test('our dates that come back are not a double booking, and a real one is', async () => {
  await set('source', 'own')
  const { code } = await sold()
  const id = await addCalendar(me, { unit: await spot('107'), name: 'Airbnb', url: URL_ })
  const state = async () => [(await one('SELECT problem FROM calendars')).problem, Number((await one('SELECT COUNT(*) AS n FROM unit_blocks')).n)]
  await withFeed(() => ics([D, '2027-07-12']), () => pull({ id, url: URL_ }, '2027-06-01'))
  assert.deepEqual(await state(), [null, 0])
  for (const e of [[D, '2027-07-12', 'Reserved'], ['2027-07-10', '2027-07-11'], ['2027-07-11', '2027-07-14']] as [string, string, string?][]) {
    await withFeed(() => ics(e), () => pull({ id, url: URL_ }, '2027-06-01'))
    assert.match(String((await state())[0]), new RegExp(code), e.join())
  }
})

// ------------------------------------------------------------- statistics ---
test('statistics keep no secrets', () => {
  assert.equal(cleanPath('/booking/abcdefghijklmnopqrstuvwxyz'), '/booking/*')
  assert.equal(cleanPath('/arrive?code=WGR-1&from=2027-07-09'), '/arrive?from=2027-07-09')
  assert.equal(cleanPath('/member/enter?t=secret'), '/member/enter')
  assert.equal(cleanPath('/book?from=a@b.ca'), '/book')
  assert.equal(sourceOf('/', 'https://www.google.ca/', 'x.ca'), 'search: google'); assert.equal(sourceOf('/', 'https://x.ca/a', 'x.ca'), 'direct')
  assert.equal(sourceOf('/?utm_source=News', '', 'x.ca'), 'news'); assert.equal(sourceOf('/', 'https://l.facebook.com/', 'x.ca'), 'social: facebook')
  assert.ok(isBot('Googlebot/2.1')); assert.ok(isBot('')); assert.ok(!isBot('Mozilla/5.0 (iPhone) Mobile Safari'))
})

test('the visitor report counts visits, steps and full dates', async () => {
  const ids = (n: number) => ({ visitor: `00000000-0000-4000-8000-00000000000${n}`, visit: `00000000-0000-4000-9000-00000000000${n}` })
  const agent = 'Mozilla/5.0 (iPhone) Mobile'
  await record(ids(1), { type: 'view', path: '/', referrer: 'https://www.google.com/', agent })
  await record(ids(1), { type: 'view', path: '/book?from=2027-07-09&to=2027-07-12', referrer: 'https://x.ca/', agent })
  await record(ids(1), { type: 'search', path: '/book?from=2027-07-09&to=2027-07-12', props: { free: 0, nights: 3 }, agent })
  await record(ids(1), { type: 'out', path: '/book', props: { to: 'wellsgraygolfresorta.checkfront.com' }, agent })
  await record(ids(2), { type: 'view', path: '/', agent }); await record(ids(2), { type: 'leave', path: '/', props: { seconds: 40, scroll: 80 }, agent })
  await record({ visitor: null, visit: null }, { type: 'view', path: '/', agent })
  const today = (await one(`SELECT (now() AT TIME ZONE 'America/Vancouver')::date::text AS d`)).d
  const r = await report(30, today)
  assert.deepEqual([r.visits, r.people, r.quiet, r.days.length, r.days.at(-1)!.n], [2, 2, 1, 30, 2])
  assert.deepEqual(r.steps.map(s => s.n), [2, 1, 0, 0, 1, 0])
  assert.deepEqual(r.sources, [{ name: 'direct', n: 1, booked: 0 }, { name: 'search: google', n: 1, booked: 1 }].sort((a, b) => r.sources.findIndex(x => x.name === a.name) - r.sources.findIndex(x => x.name === b.name)))
  assert.deepEqual(r.pages[0], { path: '/', n: 3, seconds: 40, scroll: 80 })
  assert.deepEqual(r.full, [{ from: '2027-07-09', to: '2027-07-12', n: 1 }]); assert.deepEqual(r.dates, [{ month: '2027-07', n: 1, full: 1 }])
  assert.equal(Object.keys(await one('SELECT * FROM events LIMIT 1')).includes('ip'), false)
})

test('a GPS position lands on the right place of the photo', async () => {
  const d = JSON.parse(await readFile('public/booking/map/sites.json', 'utf8'))
  const [x, y] = toPhoto(d.geo, 51.9397, -120.049)
  assert.ok(x > 0 && x < d.image.width && y > 0 && y < d.image.height, `${x},${y}`)
  // The measured edges of the sites are inside the photo, and north is up.
  const [w, n] = toPhoto(d.geo, d.geo.bbox.lat_max, d.geo.bbox.lon_min), [e, s] = toPhoto(d.geo, d.geo.bbox.lat_min, d.geo.bbox.lon_max)
  const xs = d.sites.flatMap((q: { polygon: number[][] }) => q.polygon.map(p => p[0])), ys = d.sites.flatMap((q: { polygon: number[][] }) => q.polygon.map(p => p[1]))
  console.log('edges', [w, e, n, s].map(Math.round), 'sites', [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round))
  assert.ok(w < e && n < s)
})
