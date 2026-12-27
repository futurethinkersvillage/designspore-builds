import { randomUUID } from 'crypto'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { canManage, requireStaff } from '@/lib/admin/auth'
import { loadMember } from '@/lib/admin/members'
import { longDate, nextSeason } from '@/lib/booking/season'
import { TIERS, isFounding } from '@/lib/members/membership'
import { BUCKETS, amountText } from '@/lib/members/wallet'
import { balanceAction, endMembershipAction, issueAction } from '../../actions'
import SubmitButton from '../../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../../ui'

export default async function MemberPage({ params, searchParams: q }: { params: { id: string }; searchParams: Search }) {
  const staff = await requireStaff()
  const d = await loadMember(params.id)
  if (!d) notFound()
  const { person: p } = d
  const manager = canManage(staff)
  const season = nextSeason()
  const years = [season, season + 1]
  // As the key of the form, this empties it after each save. A form that still says "Add" is a trap.
  const once = randomUUID()
  const open = (m: (typeof d.memberships)[number]) => years.filter(y => !m.issued.includes(y) && y >= Number(m.from.slice(0, 4)))
  const guest = <input type="hidden" name="guest" value={p.id} />
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2">{p.name}</h1>
      <p className="mt-2 flex flex-wrap gap-x-6">{p.phone && <a className="underline underline-offset-4 py-2" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>{p.phone}</a>}{p.email && <a className="underline underline-offset-4 py-2 break-all" href={`mailto:${p.email}`}>{p.email}</a>}</p>
      <div className="grid lg:grid-cols-2 gap-6 items-start mt-6">
        <Card title="Balances">
          {d.wallet.length === 0 ? <p>This person has no credits or free nights.</p> : (
            <dl className="divide-y divide-bark/15">{d.wallet.map(b => <div key={`${b.bucket}${b.year}`} className="flex justify-between gap-4 py-2.5"><dt className="text-bark/80">{BUCKETS[b.bucket].name}{b.year && `, ${b.year}`}</dt><dd className="font-semibold">{amountText(b.bucket, b.amount)}</dd></div>)}</dl>
          )}
        </Card>
        <Card title="Use or add">
          <form key={once} action={balanceAction} className="space-y-4">{guest}<input type="hidden" name="once" value={once} />
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="Do this"><select name="way" className={field}><option value="use">Use (take away)</option>{manager && <option value="add">Add</option>}</select></Label>
              <Label text="What"><select name="bucket" className={field}>{Object.entries(BUCKETS).map(([k, v]) => <option key={k} value={k}>{v.name}{k === 'credits_general' ? ' ($)' : ` (${v.many})`}</option>)}</select></Label>
              <Label text="Amount"><input name="amount" inputMode="decimal" required className={field} /></Label>
              <Label text="Season"><select name="year" className={field}>{years.map(y => <option key={y}>{y}</option>)}</select></Label>
            </div>
            <Label text="What for"><input name="reason" required maxLength={200} placeholder="9 holes of golf" className={field} /></Label>
            <SubmitButton>Save</SubmitButton>
            <p className="text-sm text-bark/80">Dollar credits have no season. To pay for a stay with credits, open the stay.</p>
          </form>
        </Card>
        {d.memberships.map(m => (
          <Card key={m.id} title={`${TIERS[m.tier]}${m.plan ? `, ${m.plan}` : ''}`}>
            <p>{m.status === 'active' ? 'Active' : 'Ended'}{m.test && ', test only'}. From {longDate(m.from)}{m.to ? ` to ${longDate(m.to)}` : ', with no last day'}.</p>
            {m.issued.length > 0 && <p className="mt-2 text-bark/80">Season benefits added: {m.issued.join(', ')}.</p>}
            {manager && m.status === 'active' && isFounding(m.tier) && open(m).length > 0 && (
              <form action={issueAction} className="mt-5 flex flex-wrap items-end gap-3">{guest}<input type="hidden" name="membership" value={m.id} />
                <Label text="Add the benefits for"><select name="year" className={field}>{open(m).map(y => <option key={y}>{y}</option>)}</select></Label>
                <SubmitButton>Add the season</SubmitButton>
              </form>
            )}
            {manager && m.status === 'active' && (
              <form action={endMembershipAction} className="mt-5 pt-4 border-t border-bark/15">{guest}<input type="hidden" name="membership" value={m.id} />
                <label className="flex gap-3 items-center min-h-[44px] mb-2"><input type="checkbox" name="sure" required className="w-5 h-5 accent-rust" />Yes, end this membership</label>
                <SubmitButton quiet>End it</SubmitButton>
              </form>
            )}
          </Card>
        ))}
        {d.stays.length > 0 && <Card title="Stays"><ul className="divide-y divide-bark/15">{d.stays.map(s => <li key={s.id} className="py-2.5"><Link href={`/admin/stay/${s.id}`} className="underline underline-offset-4">{s.code}</Link>, {longDate(s.from)} to {longDate(s.to)}{s.status === 'cancelled' && ', cancelled'}</li>)}</ul></Card>}
        {d.lines.length > 0 && (
          <Card title="Every change"><ul className="divide-y divide-bark/15">{d.lines.map((l, i) => (
            <li key={i} className="py-2.5 flex justify-between gap-4"><span>{l.at}, {l.text}{l.by && `, ${l.by}`}</span><span className="shrink-0">{l.amount > 0 ? '+' : '−'}{amountText(l.bucket, Math.abs(l.amount))}</span></li>
          ))}</ul></Card>
        )}
      </div>
    </Desk>
  )
}
