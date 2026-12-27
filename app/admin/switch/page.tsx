import { requireStaff } from '@/lib/admin/auth'
import { copiedStays, planCopy } from '@/lib/admin/switch'
import { usesOwn } from '@/lib/booking/checkfront'
import { dollars } from '@/lib/booking/reserve'
import { shortDate } from '@/lib/booking/trip'
import { paymentsMode } from '@/lib/pay/stripe'
import { leaveCheckfrontAction, returnToCheckfrontAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { Card, Desk, one, type Search } from '../ui'

export const maxDuration = 120

export default async function Switch({ searchParams: q }: { searchParams: Search }) {
  const staff = await requireStaff()
  if (staff.role === 'front_desk') return <Desk staff={staff} q={q}><h1 className="heading-h2 mb-4">Leave Checkfront</h1><p>Only a manager can see this.</p></Desk>
  const own = await usesOwn()
  if (own) return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-4">This site does not use Checkfront now</h1>
      <p className="mb-8">It has {await copiedStays()} stays that came from Checkfront.</p>
      {staff.role === 'owner' && <div className="max-w-2xl"><Card title="Go back to Checkfront">
        <p className="mb-4">Use this only when something is wrong. It works until staff change the first copied stay. New stays that were sold here are not in Checkfront.</p>
        <form action={returnToCheckfrontAction}><label className="flex gap-3 items-center min-h-[44px] mb-3"><input type="checkbox" name="sure" required className="w-5 h-5 accent-rust" />Yes, use Checkfront again</label><SubmitButton quiet>Go back to Checkfront</SubmitButton></form>
      </Card></div>}
    </Desk>
  )
  const plan = one(q, 'try') ? await planCopy().catch(err => { console.error('[desk] copy plan failed:', err instanceof Error ? err.message : err); return null }) : undefined
  const off = paymentsMode() === 'off'
  return (
    <Desk staff={staff} q={q}>
      <h1 className="heading-h2 mb-4">Leave Checkfront</h1>
      <p className="mb-6 max-w-prose">This copies every coming stay to this site. After that, guests book and pay only here. Nothing changes in Checkfront itself.</p>
      <form className="mb-8"><input type="hidden" name="try" value="1" /><button className="btn-outline-dark min-h-[48px] text-base">Try the copy</button><p className="text-sm text-bark/80 mt-2">This only looks. It changes nothing, and takes about 10 seconds.</p></form>
      {plan === null && <p role="alert" className="font-semibold mb-8">Checkfront did not answer. Try again in a minute.</p>}
      {plan && (
        <div className="grid lg:grid-cols-2 gap-6 items-start mb-8">
          <Card title="What we would copy">
            <p className="text-lg">{plan.stays.length} stays. {dollars(plan.stays.reduce((n, s) => n + s.total, 0))} in total, {dollars(plan.stays.reduce((n, s) => n + s.paid, 0))} already paid.</p>
            {plan.stays.some(s => s.status === 'pending') && <p className="mt-3">{plan.stays.filter(s => s.status === 'pending').length} of them are &ldquo;pending&rdquo; in Checkfront. They get a note, so you can ask the guest.</p>}
            {plan.stays.some(s => !s.item) && <><h3 className="font-semibold mt-5 mb-2">On spots that this site does not sell</h3><ul className="space-y-1">{plan.stays.filter(s => !s.item).map(s => <li key={s.code}>{s.name}: {s.spot}, {shortDate(s.from)} to {shortDate(s.to)}</li>)}</ul></>}
          </Card>
          <Card title="What you must look at">
            {!plan.clashes.length && !plan.dayOnly.length && <p>Nothing. All stays have a place.</p>}
            {plan.clashes.length > 0 && <><p className="font-semibold mb-2">Two stays on one site. Correct these in Checkfront first:</p><ul className="space-y-1 mb-5">{plan.clashes.map(c => <li key={c}>{c}</li>)}</ul></>}
            {plan.dayOnly.length > 0 && <><p className="mb-2">These bookings have no spot, so we do not copy them. Write them down:</p><ul className="space-y-1">{plan.dayOnly.map(d => <li key={d.code}>{shortDate(d.day)}: {d.name}, {d.what}</li>)}</ul></>}
          </Card>
        </div>
      )}
      <div className="max-w-2xl"><Card title="Do it">
        {off ? <p>Payments are off, so guests could not book here. Turn on payments first.</p> : staff.role !== 'owner' ? <p>Only an owner can do this.</p> : (
          <form action={leaveCheckfrontAction}>
            <p className="mb-4">Check the <a href="/admin/prices" className="underline underline-offset-4">price list</a> first. After this, those prices count.</p>
            <label className="flex gap-3 items-center min-h-[44px] mb-3"><input type="checkbox" name="closed" required className="w-5 h-5 shrink-0 accent-rust" />Online sales in Checkfront are closed</label>
            <SubmitButton>Copy the stays and leave Checkfront</SubmitButton>
          </form>
        )}
      </Card></div>
    </Desk>
  )
}
