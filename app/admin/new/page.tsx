import { requireStaff } from '@/lib/admin/auth'
import { CATEGORIES, animalLimits, findCategory } from '@/lib/booking/catalog'
import { getLive } from '@/lib/booking/checkfront'
import { siteLength } from '@/lib/booking/fit'
import { siteMap } from '@/lib/booking/map-data'
import { longDate, resortToday } from '@/lib/booking/season'
import { money, readInt, readTrip, tripQuery } from '@/lib/booking/trip'
import { paymentsMode } from '@/lib/pay/stripe'
import { newStayAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, one, type Search } from '../ui'

export default async function NewStay({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  if (paymentsMode() === 'off') return <Desk staff={staff} q={q}><h1 className="heading-h2 mb-4">New booking</h1><p>Make bookings in Checkfront for now. It would not know about a booking that you make here.</p></Desk>
  const trip = readTrip(q)
  const live = trip.from && trip.to ? await getLive(trip.from, trip.to) : null
  const cat = findCategory(one(q, 'slug'))
  const item = readInt(q.item)
  const option = cat?.options.find(o => o.item === item)
  const map = cat?.sites.length ? await siteMap() : null
  const limits = cat ? animalLimits(cat.slug) : { pets: 0, horses: 0 }
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-6">New booking</h1>
      <form className="grid sm:grid-cols-[1fr_1fr_8rem_auto] gap-4 items-end mb-8 max-w-4xl">
        <Label text="Arrive"><input type="date" name="from" required min={resortToday()} defaultValue={trip.from ?? ''} className={field} /></Label>
        <Label text="Leave"><input type="date" name="to" required min={resortToday()} defaultValue={trip.to ?? ''} className={field} /></Label>
        <Label text="Guests 12+"><input type="number" name="guests" min={1} max={8} required defaultValue={trip.guests} className={field} /></Label>
        <button className="btn-ember min-h-[48px] text-base justify-center whitespace-nowrap">Show free spots</button>
      </form>
      {trip.from && trip.to && !live && <p role="alert" className="font-semibold">We cannot check these dates now. Try again in a minute.</p>}
      {live && trip.from && trip.to && !option && (
        <ul className="rounded-lg bg-white border border-bark/15 divide-y divide-bark/15 max-w-3xl">
          {CATEGORIES.flatMap(c => c.options.map(o => ({ c, o, l: live.item(o.item) }))).map(({ c, o, l }) => {
            const open = l?.status === 'open' && trip.guests <= c.maxGuests
            return (
              <li key={o.item} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-semibold">{o.name}</p><p className="text-bark/80">{open ? `${money(l!.nightly)} a night${l!.left !== null ? `, ${l!.left} left` : ''}` : trip.guests > c.maxGuests ? `For ${c.maxGuests} guests at most` : 'Not free for these dates'}</p></div>
                {open && <a href={`/admin/new?${tripQuery(trip)}&slug=${c.slug}&item=${o.item}`} className="btn-outline-dark min-h-[48px]">Choose</a>}
              </li>
            )
          })}
        </ul>
      )}
      {live && cat && option && trip.from && trip.to && (
        <div className="max-w-2xl"><Card title={option.name}>
          <p className="mb-5">{longDate(trip.from)} to {longDate(trip.to)}, {trip.guests} {trip.guests === 1 ? 'guest' : 'guests'}. <a className="underline underline-offset-4" href={`/admin/new?${tripQuery(trip)}`}>Choose a different spot</a></p>
          <form action={newStayAction} className="space-y-4">
            {Object.entries({ from: trip.from, to: trip.to, guests: trip.guests, slug: cat.slug, item: option.item }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <Label text="Name"><input name="name" required maxLength={100} className={field} /></Label>
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="Phone"><input name="phone" type="tel" required maxLength={40} className={field} /></Label>
              <Label text="Email (if they have one)"><input name="email" type="email" maxLength={200} className={field} /></Label>
            </div>
            {map && (
              <div className="grid sm:grid-cols-2 gap-4">
                <Label text="RV length (ft)"><input name="lengthFt" type="number" inputMode="numeric" min={8} max={60} required className={field} /></Label>
                <Label text="Site"><select name="site" defaultValue={one(q, 'site')} className={field}><option value="">Choose the best one for me</option>
                  {cat.sites.filter(n => live.site(n)?.status === 'open').map(n => { const ft = siteLength(n, map.sites.find(s => s.site_number === n)?.max_rv_length_ft ?? null); return <option key={n} value={n}>Site {n}{ft ? `, up to ${Math.floor(ft)} ft` : ''}</option> })}</select></Label>
              </div>
            )}
            {(limits.pets > 0 || limits.horses > 0) && (
              <div className="grid sm:grid-cols-2 gap-4">
                {limits.pets > 0 && <Label text="Dogs"><input name="pets" type="number" min={0} max={limits.pets} defaultValue={0} className={field} /></Label>}
                {limits.horses > 0 && <Label text="Extra horses"><input name="horses" type="number" min={0} max={limits.horses} defaultValue={0} className={field} /></Label>}
              </div>
            )}
            <Label text="Notes"><textarea name="notes" rows={2} maxLength={1000} className={field} /></Label>
            <SubmitButton>Reserve</SubmitButton>
            <p className="text-sm text-bark/80">You take the payment on the next page. Sell golf and sauna separately.</p>
          </form>
        </Card></div>
      )}
    </Desk>
  )
}
