/**
 * Compares the site with the live reservation system. Read-only.
 * Run: npm run verify   (needs CHECKFRONT_KEY and CHECKFRONT_SECRET)
 */
import { readFileSync } from 'node:fs'
import { CATEGORIES, OFFICE_EXTRAS, allExtras } from '../lib/booking/catalog'
import { getLive } from '../lib/booking/checkfront'
import { addDays, firstBookableNight, resortToday } from '../lib/booking/season'
import { SITE_ITEMS } from '../lib/booking/site-items'
import { NIGHTLY, PRICE_ITEMS } from '../lib/rates'

const problems: string[] = []
const check = (ok: unknown, msg: string) => { if (!ok) problems.push(msg) }

async function main() {
  const open = firstBookableNight(resortToday())
  const from = addDays(open, 25)
  const january = `${Number(open.slice(0, 4)) + 1}-01-10`
  const [live, winter] = await Promise.all([getLive(from, addDays(from, 1)), getLive(january, addDays(january, 1))])
  if (!live || !winter) throw new Error('The reservation system did not answer. Check the keys and the connection.')

  for (const [name, item] of Object.entries(PRICE_ITEMS)) {
    const l = live.item(item)
    const shown = NIGHTLY[name as keyof typeof NIGHTLY]
    check(l, `${name}: product ${item} was not returned`)
    if (l?.status === 'open') check(l.nightly === shown, `${name}: the site says $${shown}, the reservation system says $${l.nightly}`)
    else if (l) console.log(`  note: ${name} is ${l.status} on ${from}, so its price was not compared`)
  }

  const map = JSON.parse(readFileSync('public/booking/map/sites.json', 'utf8')) as { sites: { site_number: number }[] }
  const drawn = new Set(map.sites.map(s => s.site_number))
  for (const c of CATEGORIES) {
    for (const n of c.sites) {
      check(SITE_ITEMS[n] && live.site(n), `site ${n}: no product in the reservation system`)
      check(drawn.has(n) || n === 122, `site ${n}: not drawn on the map`)
    }
    check(c.options.every(o => winter.item(o.item)?.status !== 'open'), `${c.slug}: for sale on ${january}, when the resort is closed`)
  }
  const extras = [...allExtras(), ...OFFICE_EXTRAS]
  for (const e of extras) check(live.item(e.item), `extra "${e.name}": product ${e.item} was not returned`)

  console.log(`Checked ${Object.keys(PRICE_ITEMS).length} prices, ${CATEGORIES.flatMap(c => c.sites).length} sites and ${extras.length} extras for ${from}.`)
  if (problems.length) {
    console.error(problems.map(p => `  FAIL ${p}`).join('\n'))
    process.exit(1)
  }
  console.log('PASS')
}

main().catch(e => {
  console.error(e.message)
  process.exit(1)
})
