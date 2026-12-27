import Link from 'next/link'
import { canManage, requireStaff } from '@/lib/admin/auth'
import { findPeople } from '@/lib/admin/members'
import { addDays, resortToday } from '@/lib/booking/season'
import { TIERS } from '@/lib/members/membership'
import { addMemberAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, Label, field, one, type Search } from '../ui'

export default async function Members({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  const text = one(q, 'q')
  const people = await findPeople(text)
  const today = resortToday()
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-6">Members</h1>
      <form className="flex gap-2 max-w-xl mb-6"><input name="q" defaultValue={text} aria-label="Name, email or phone" placeholder="Name, email or phone" className={field} /><button className="btn-ember min-h-[48px] text-base">Find</button></form>
      {people.length === 0 ? <p className="mb-10">{text ? 'We found no one. Check the spelling.' : 'There are no members yet.'}</p> : (
        <ul className="rounded-lg bg-white border border-bark/15 divide-y divide-bark/15 mb-10">{people.map(p => (
          <li key={p.id} className="p-4 md:px-5 grid gap-x-6 gap-y-1 md:grid-cols-[4fr_5fr_3fr] md:items-center">
            <Link href={`/admin/members/${p.id}`} className="font-semibold underline underline-offset-4 py-1">{p.name}</Link>
            <p className="text-bark/80 break-all">{p.email || p.phone || 'No contact details'}</p>
            <p className="md:text-right">{p.tier ? TIERS[p.tier] : 'Guest'}</p>
          </li>
        ))}</ul>
      )}
      {canManage(staff) && (
        <div className="max-w-2xl"><Card title="Add a member">
          <form action={addMemberAction} className="space-y-4">
            <Label text="Name"><input name="name" required maxLength={100} className={field} /></Label>
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="Email"><input name="email" type="email" required maxLength={200} className={field} /></Label>
              <Label text="Phone (optional)"><input name="phone" type="tel" maxLength={40} className={field} /></Label>
              <Label text="Membership"><select name="tier" required defaultValue="" className={field}><option value="" disabled>Choose…</option>{Object.entries(TIERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Label>
              <Label text="For an annual membership"><select name="plan" className={field}><option value="individual">Individual</option><option value="household">Household</option></select></Label>
              <Label text="First day"><input name="from" type="date" required defaultValue={today} className={field} /></Label>
              <Label text="Last day"><input name="to" type="date" defaultValue={addDays(today, 365)} className={field} /></Label>
            </div>
            <p className="text-sm text-bark/80">A founding membership has no last day, so leave that box empty. Add a founding member only after they sign the formal documents.</p>
            <SubmitButton>Add the member</SubmitButton>
          </form>
        </Card></div>
      )}
    </Desk>
  )
}
