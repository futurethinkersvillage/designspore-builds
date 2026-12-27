import { canManage, requireStaff } from '@/lib/admin/auth'
import { longDate, nextSeason } from '@/lib/booking/season'
import { setting } from '@/lib/settings'
import { annualAction, opensAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../ui'

export default async function SettingsPage({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const [a, opens] = await Promise.all([setting('annual'), setting('opens')])
  const year = nextSeason()
  if (!canManage(staff)) return <Desk staff={staff} q={q}><h1 className="heading-h2 mb-4">Settings</h1><p>Only a manager can change these.</p></Desk>
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-6">Settings</h1>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Card title="Annual membership">
          <p className="mb-5">{a.on ? 'Guests can see this offer now.' : 'Guests cannot see this offer yet.'}</p>
          <form action={annualAction} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="Individual, a year ($)"><input name="individual" inputMode="decimal" required defaultValue={(a.individual / 100).toFixed(2)} className={field} /></Label>
              <Label text="Household, a year ($)"><input name="household" inputMode="decimal" required defaultValue={(a.household / 100).toFixed(2)} className={field} /></Label>
            </div>
            <Label text="Discount on nights (%)"><input name="percent" inputMode="numeric" required defaultValue={a.percent} className={field} /></Label>
            <label className="flex gap-3 items-center min-h-[44px]"><input type="checkbox" name="on" defaultChecked={a.on} className="w-5 h-5 accent-rust" />Show the offer on the website</label>
            <SubmitButton>Save</SubmitButton>
            <p className="text-sm text-bark/80">Prices are without GST. Guests pay GST too. A new discount counts for all annual members at once.</p>
          </form>
        </Card>
        <Card title="When a season opens">
          <p className="mb-5">Before this day, the public cannot book the season. Founding members can book earlier. Leave the day empty to open the season now.</p>
          <ul className="mb-5 space-y-1">{Object.entries(opens).map(([y, d]) => <li key={y}>The {y} season opens on {longDate(d)}.</li>)}</ul>
          <form action={opensAction} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="Season"><select name="year" className={field}>{[year, year + 1, year + 2].map(y => <option key={y}>{y}</option>)}</select></Label>
              <Label text="Opens on"><input name="day" type="date" className={field} /></Label>
            </div>
            <SubmitButton>Save</SubmitButton>
          </form>
        </Card>
      </div>
    </Desk>
  )
}
