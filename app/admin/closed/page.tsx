import { requireStaff } from '@/lib/admin/auth'
import { loadBlocks, loadSpots } from '@/lib/admin/desk'
import { longDate, resortToday } from '@/lib/booking/season'
import { closeAction, openAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../ui'

export default async function Closed({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const [blocks, spots] = await Promise.all([loadBlocks(), loadSpots()])
  const groups = Array.from(new Set(spots.map(s => s.category)))
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-2">Closed spots</h1>
      <p className="mb-8 max-w-prose">Close a spot when it needs repair or when you keep it for someone. Guests cannot book it on this site. While Checkfront sells online, close it there too.</p>
      <div className="grid lg:grid-cols-2 gap-8 items-start">
        <Card title="Close a spot">
          <form action={closeAction} className="space-y-4">
            <Label text="Spot"><select name="unit" required defaultValue="" className={field}><option value="" disabled>Choose…</option>
              {groups.map(g => <optgroup key={g} label={g}>{spots.filter(s => s.category === g).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}</select></Label>
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="First night closed"><input type="date" name="from" required min={resortToday()} className={field} /></Label>
              <Label text="Open again on"><input type="date" name="to" required min={resortToday()} className={field} /></Label>
            </div>
            <Label text="Reason"><input name="reason" maxLength={200} className={field} /></Label>
            <SubmitButton>Close this spot</SubmitButton>
          </form>
        </Card>
        <Card title="Closed now or later">
          {blocks.length === 0 ? <p>No spot is closed.</p> : (
            <ul className="divide-y divide-bark/15">{blocks.map(b => (
              <li key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-semibold">{b.spot}</p><p>{longDate(b.from)} to {longDate(b.to)}</p><p className="text-bark/80">{b.reason}</p></div>
                <form action={openAction}><input type="hidden" name="id" value={b.id} /><SubmitButton quiet>Open again</SubmitButton></form>
              </li>
            ))}</ul>
          )}
        </Card>
      </div>
    </Desk>
  )
}
