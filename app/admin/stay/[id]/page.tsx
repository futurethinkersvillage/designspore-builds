import { randomUUID } from 'crypto'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { canRefund, requireStaff } from '@/lib/admin/auth'
import { loadStay, policyRefund } from '@/lib/admin/desk'
import { getStock } from '@/lib/booking/checkfront'
import { POLICY, balanceDue, dollars } from '@/lib/booking/reserve'
import { longDate, resortToday } from '@/lib/booking/season'
import { siteUrl } from '@/lib/pay/stripe'
import { cancelAction, mailAgainAction, moveAction, notesAction, paymentAction, refundAgainAction, stepAction } from '../../actions'
import SubmitButton from '../../SubmitButton'
import { Card, Desk, Label, field, type Search } from '../../ui'

const STATUS: Record<string, string> = { held: 'Paying now', confirmed: 'Reserved', checked_in: 'Checked in', checked_out: 'Checked out', cancelled: 'Cancelled', expired: 'Not paid in time', no_show: 'Did not come' }
const METHOD: Record<string, string> = { card: 'Card online', cash: 'Cash', clover: 'Clover terminal', transfer: 'E-transfer', credits: 'Credits', checkfront: 'Paid in Checkfront' }
const HISTORY: Record<string, string> = { check_in: 'Checked in', undo_check_in: 'Check-in undone', check_out: 'Checked out', undo_check_out: 'Check-out undone', no_show: 'Marked as a no-show', move: 'Moved', payment: 'Payment recorded', notes: 'Notes changed', cancel: 'Cancelled', phone_booking: 'Booked at the desk', add_to_bill: 'Something was added to the bill' }

export default async function StayPage({ params, searchParams: q }: { params: { id: string }; searchParams: Search }) {
  const staff = await requireStaff()
  const d = await loadStay(params.id)
  if (!d) notFound()
  const b = d.booking
  const today = resortToday()
  const late = b.status === 'expired' && d.review !== null
  const canMove = (late || ['confirmed', 'checked_in'].includes(b.status)) && d.freeSites.length > 0
  const live = canMove ? await getStock(b.from, b.to) : null
  const sites = d.freeSites.filter(s => live?.site(s.number)?.status === 'open')
  const suggested = policyRefund({ from: b.from, payments: d.payments }, today)
  const once = randomUUID()
  const id = <input type="hidden" name="id" value={b.id} />
  const Step = ({ name, children, quiet }: { name: string; children: React.ReactNode; quiet?: boolean }) => <form action={stepAction}>{id}<input type="hidden" name="step" value={name} /><SubmitButton quiet={quiet}>{children}</SubmitButton></form>
  const facts: [string, React.ReactNode][] = [
    ['Spot', `${b.quote.stay}, ${/^\d+$/.test(b.label) ? 'site ' : ''}${b.label}${d.locked ? ' (the guest asked for this site)' : ''}`],
    ['Arrive', longDate(b.from)], ['Leave', longDate(b.to)], ['Guests 12+', b.guests],
    ...(b.lengthFt ? [['RV', `${b.rig ?? 'Type not given'}, ${b.lengthFt} ft`] as [string, string]] : []),
    ...(b.quote.animals.pets ? [['Dogs', b.quote.animals.pets] as [string, number]] : []), ...(b.quote.animals.horses ? [['Extra horses', b.quote.animals.horses] as [string, number]] : []),
    ...b.quote.extras.map(e => [e.name, e.qty] as [string, number]), ...(b.quote.member?.freeNights ? [['Free nights used', b.quote.member.freeNights] as [string, number]] : []), ...(b.quote.member?.percent ? [['Member rate', `${b.quote.member.percent}% off`] as [string, string]] : []), ...(b.notes ? [['Guest wrote', b.notes] as [string, string]] : []),
  ]
  return (
    <Desk staff={staff} q={q}>
      <p className="text-bark/80">{b.code} · {STATUS[b.status] ?? b.status}</p>
      <h1 className="heading-h2 mt-1"><Link href={`/admin/members/${d.guestId}`} className="underline-offset-4 hover:underline">{b.contact.name}</Link></h1>
      <p className="mt-2 flex flex-wrap gap-x-6"><a className="underline underline-offset-4 py-2" href={`tel:${b.contact.phone.replace(/[^\d+]/g, '')}`}>{b.contact.phone}</a>{b.contact.email && <a className="underline underline-offset-4 py-2 break-all" href={`mailto:${b.contact.email}`}>{b.contact.email}</a>}</p>
      {d.review && <p role="alert" className="mt-5 rounded border-2 border-rust bg-white p-4"><strong>{d.review}</strong> {late && 'Choose a free site below, or cancel and refund.'}</p>}
      {b.status === 'confirmed' && !d.mailSent && b.contact.email && <div role="alert" className="mt-5 rounded border-2 border-rust bg-white p-4 flex flex-wrap items-center gap-4"><p>The guest did not get their mail.</p><form action={mailAgainAction}>{id}<SubmitButton quiet>Send it again</SubmitButton></form></div>}
      <div className="flex flex-wrap gap-3 mt-6 mb-8">
        {b.status === 'confirmed' && b.from <= today && <><Step name="check_in">Check in</Step><Step name="no_show" quiet>Did not come</Step></>}
        {b.status === 'checked_in' && <><Step name="check_out">Check out</Step><Step name="undo_check_in" quiet>Undo check-in</Step></>}
        {b.status === 'checked_out' && <Step name="undo_check_out" quiet>Undo check-out</Step>}
      </div>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Card title="The stay">
          <dl className="divide-y divide-bark/15">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-bark/80">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
        </Card>
        <Card title="Money">
          <p className="text-lg">{b.status === 'cancelled' ? `The resort keeps ${dollars(b.paid)}` : b.balance > 0 ? <strong className="text-rust">Owes {dollars(b.balance)}</strong> : 'Paid in full'}</p>
          <p className="text-bark/80 mt-1">Total {dollars(b.total)}, paid {dollars(b.paid)}{b.balance > 0 && b.status === 'confirmed' && `. The balance is due ${longDate(balanceDue(b.from))}`}</p>
          <ul className="mt-4 divide-y divide-bark/15 border-t border-bark/15">{d.payments.map(p => (
            <li key={p.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2">
              <span>{p.at} · {METHOD[p.method] ?? p.method}{p.refundOf && ' refund'}{p.by && `, ${p.by}`}{p.status !== 'succeeded' && <strong className="block text-rust">{p.status === 'pending' ? 'No answer from Stripe yet' : 'Stripe refused this'}</strong>}</span>
              <span>{p.amount < 0 ? `−${dollars(-p.amount)}` : dollars(p.amount)}</span>
              {p.refundOf && p.status !== 'succeeded' && canRefund(staff) && <form action={refundAgainAction}>{id}<input type="hidden" name="payment" value={p.id} /><SubmitButton quiet>Try the refund again</SubmitButton></form>}
            </li>
          ))}</ul>
          {b.balance > 0 && ['confirmed', 'checked_in', 'checked_out'].includes(b.status) && (
            <form key={once} action={paymentAction} className="mt-5 space-y-4">{id}<input type="hidden" name="once" value={once} />
              <div className="grid sm:grid-cols-2 gap-4">
                <Label text="Paid by"><select name="method" required defaultValue="" className={field}><option value="" disabled>Choose…</option><option value="clover">Clover terminal</option><option value="cash">Cash</option><option value="transfer">E-transfer</option>{d.credits > 0 && <option value="credits">Credits (has {dollars(d.credits)})</option>}</select></Label>
                <Label text="Amount ($)"><input name="amount" inputMode="decimal" required defaultValue={(b.balance / 100).toFixed(2)} className={field} /></Label>
              </div>
              <SubmitButton>Record this payment</SubmitButton>
              <p className="text-sm text-bark/80">Take the money first. This button only writes it down.</p>
            </form>
          )}
          {b.balance > 0 && d.token && b.status === 'confirmed' && <p className="mt-4 text-sm break-all">The guest can also pay here: {siteUrl()}/booking/{d.token}</p>}
        </Card>
        {canMove && (
          <Card title={late ? 'Give this guest a site' : 'Move to a different site'}>
            {!live ? <p>We cannot check the free sites now. Try again in a minute.</p> : sites.length === 0 ? <p>No other site is free for all these nights.</p> : (
              <form action={moveAction} className="space-y-4">{id}
                <Label text="Free for all these nights"><select name="site" required defaultValue="" className={field}><option value="" disabled>Choose…</option>
                  {sites.map(s => <option key={s.number} value={s.number}>Site {s.number}{s.lengthFt ? `, up to ${Math.floor(s.lengthFt)} ft` : ', length not known'}{s.tooShort ? ' (too short for this RV)' : ''}</option>)}</select></Label>
                {d.locked && <p>This guest asked for site {b.label}. Call them before you move them.</p>}
                <SubmitButton>{late ? 'Reserve this site' : 'Move the stay'}</SubmitButton>
              </form>
            )}
          </Card>
        )}
        <Card title="Notes for staff">
          <form action={notesAction} className="space-y-4">{id}<textarea name="notes" rows={3} maxLength={2000} defaultValue={d.staffNotes} aria-label="Notes for staff" className={field} /><p className="text-sm text-bark/80">The guest does not see these.</p><SubmitButton quiet>Save notes</SubmitButton></form>
        </Card>
        {(late || ['confirmed', 'no_show'].includes(b.status)) && (
          <Card title="Cancel this stay">
            <p className="mb-4">{POLICY} {late ? `This guest paid ${dollars(b.paid)} but has no site, so give it all back.` : suggested > 0 ? `By that policy, this guest gets about ${dollars(suggested)}.` : 'By that policy, this guest gets nothing back.'}</p>
            <form action={cancelAction} className="space-y-4">{id}
              {canRefund(staff) ? <Label text="Refund ($)"><input name="refund" inputMode="decimal" required defaultValue={((late ? b.paid : suggested) / 100).toFixed(2)} className={field} /></Label> : <p>Only a manager can give a refund.</p>}
              {d.payments.some(p => !['card', 'credits'].includes(p.method) && p.amount > 0) && <p className="text-sm">Online card payments and credits go back by themselves. Give back all other payments by hand.</p>}
              <label className="flex gap-3 items-center min-h-[44px]"><input type="checkbox" name="tell" defaultChecked className="w-5 h-5 accent-rust" />Send the guest a mail about it</label>
              <label className="flex gap-3 items-center min-h-[44px]"><input type="checkbox" name="sure" required className="w-5 h-5 accent-rust" />Yes, cancel this stay</label>
              <SubmitButton quiet>Cancel the stay</SubmitButton>
            </form>
          </Card>
        )}
        {d.history.length > 0 && <Card title="What happened"><ul className="space-y-1.5">{d.history.map((h, i) => <li key={i}>{h.at}: {HISTORY[h.action] ?? h.action}{h.by && `, ${h.by}`}</li>)}</ul></Card>}
      </div>
    </Desk>
  )
}
