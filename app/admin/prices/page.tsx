import { canManage, requireStaff } from '@/lib/admin/auth'
import { usesOwn } from '@/lib/booking/checkfront'
import { loadPeriods, loadProducts } from '@/lib/booking/own'
import { addDays, longDate, resortToday } from '@/lib/booking/season'
import { periodAction, priceAction, removePeriodAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../ui'

const dollars = (c: number) => (c / 100).toFixed(2)
const GROUPS = [['stay', 'A night, for two guests'], ['extra', 'Golf and sauna'], ['office', 'At the office']] as const

export default async function Prices({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const today = resortToday()
  const [products, periods, own] = await Promise.all([loadProducts(), loadPeriods(today, addDays(today, 1500)), usesOwn()])
  const edit = canManage(staff)
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-3">Prices</h1>
      <p className="mb-8 max-w-prose">{own ? 'Guests see these prices now. A change does not touch stays that are already reserved.' : 'Guests still see the prices from Checkfront. This list starts to count on the day you leave Checkfront.'} Prices are without GST.</p>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {GROUPS.map(([kind, title]) => (
          <Card key={kind} title={title}><ul className="divide-y divide-bark/15">{products.filter(p => p.kind === kind).map(p => (
            <li key={p.item} className="py-3">
              {edit ? (
                <form action={priceAction} className="flex flex-wrap items-center justify-between gap-3"><input type="hidden" name="item" value={p.item} />
                  <span>{p.name}</span>
                  <span className="flex items-center gap-2">$<input name="price" inputMode="decimal" required defaultValue={dollars(p.price)} aria-label={`Price of ${p.name}`} className={`${field} !w-28`} /><SubmitButton quiet>Save</SubmitButton></span>
                </form>
              ) : <p className="flex justify-between"><span>{p.name}</span><span>${dollars(p.price)}</span></p>}
            </li>
          ))}</ul></Card>
        ))}
        <Card title="Special prices for some dates">
          {periods.length === 0 ? <p className="mb-5">There are none. Every night has the normal price.</p> : (
            <ul className="divide-y divide-bark/15 mb-5">{periods.map(x => (
              <li key={x.id} className="py-3 flex flex-wrap justify-between items-center gap-3">
                <span><strong>{products.find(p => p.item === x.item)?.name}, ${dollars(x.price)}</strong><span className="block text-bark/80">Nights from {longDate(x.from)} to {longDate(x.to)}</span></span>
                {edit && <form action={removePeriodAction}><input type="hidden" name="id" value={x.id} /><SubmitButton quiet>Remove</SubmitButton></form>}
              </li>
            ))}</ul>
          )}
          {edit && (
            <form action={periodAction} className="space-y-4">
              <Label text="Stay"><select name="item" required defaultValue="" className={field}><option value="" disabled>Choose…</option>{products.filter(p => p.kind === 'stay').map(p => <option key={p.item} value={p.item}>{p.name}</option>)}</select></Label>
              <div className="grid sm:grid-cols-2 gap-4">
                <Label text="First night"><input name="from" type="date" required min={today} className={field} /></Label>
                <Label text="Last night"><input name="to" type="date" required min={today} className={field} /></Label>
              </div>
              <Label text="Price a night ($)"><input name="price" inputMode="decimal" required className={field} /></Label>
              <SubmitButton>Add the special price</SubmitButton>
            </form>
          )}
        </Card>
      </div>
    </Desk>
  )
}
