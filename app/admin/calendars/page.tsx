import { randomUUID } from 'crypto'
import { canManage, requireStaff } from '@/lib/admin/auth'
import { loadSpots } from '@/lib/admin/desk'
import { usesOwn } from '@/lib/booking/checkfront'
import { loadCalendars } from '@/lib/calendar'
import { siteUrl } from '@/lib/pay/stripe'
import { addCalendarAction, readCalendarsAction, removeCalendarAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../ui'

export default async function Calendars({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  if (!canManage(staff)) return <Desk staff={staff} q={q}><h1 className="heading-h2 mb-4">Other booking sites</h1><p>Only a manager can open this page.</p></Desk>
  const [own, list, spots] = await Promise.all([usesOwn(), loadCalendars(), loadSpots()])
  const groups = Array.from(new Set(spots.map(s => s.category)))
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-2">Other booking sites</h1>
      <p className="mb-4 max-w-prose">Airbnb, Booking.com and others can share a calendar with us. Each spot there needs its own line here. The other site gets our dates, but no names.</p>
      <p className="mb-8 max-w-prose"><strong>This is not instant.</strong> We read their calendar every 30 minutes. They read ours when they want, often every few hours. Two guests can still book the same night in that time, so share only a few spots.</p>
      {!own && <p role="note" className="mb-8 rounded border border-rust bg-rust/10 p-4 max-w-prose">Checkfront still has our stays, so the sync does not run now. You can prepare it here. It starts when you leave Checkfront.</p>}
      <div className="grid lg:grid-cols-2 gap-8 items-start">
        <Card title="Add a calendar">
          <form key={randomUUID()} action={addCalendarAction} className="space-y-4">
            <Label text="Our spot"><select name="unit" required defaultValue="" className={field}><option value="" disabled>Choose…</option>
              {groups.map(g => <optgroup key={g} label={g}>{spots.filter(s => s.category === g).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}</select></Label>
            <Label text="Booking site"><input name="name" required maxLength={80} placeholder="Airbnb" className={field} /></Label>
            <Label text="Address of their calendar (they call it iCal, or export)"><input name="url" type="url" className={field} /></Label>
            <SubmitButton>Add the calendar</SubmitButton>
          </form>
        </Card>
        <Card title="Shared calendars">
          {list.length === 0 ? <p>No calendar is shared.</p> : <>
            <ul className="divide-y divide-bark/15">{list.map(c => (
              <li key={c.id} className="py-4 space-y-2">
                <p className="font-semibold">{c.spot} on {c.name}</p>
                {c.problem && <p role="alert" className="text-rust font-semibold">{c.problem}</p>}
                <p className="text-sm text-bark/80">{c.url ? (c.lastOk ? `Last read ${c.lastOk}. ${c.nights} nights are closed from there.` : 'We did not read it yet.') : 'You gave no address, so we only send our dates.'}</p>
                <Label text="Our address for them"><input readOnly value={`${siteUrl()}/api/calendar/${c.token}.ics`} className={field} /></Label>
                <form action={removeCalendarAction}><input type="hidden" name="id" value={c.id} /><SubmitButton quiet>Remove</SubmitButton></form>
              </li>
            ))}</ul>
            {own && <form action={readCalendarsAction} className="mt-4"><SubmitButton>Read all now</SubmitButton></form>}
          </>}
        </Card>
      </div>
    </Desk>
  )
}
