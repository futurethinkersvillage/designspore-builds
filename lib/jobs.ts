import 'server-only'
import { isDbConfigured, query } from '@/lib/db'
import { balanceDue, dollars, loadBooking, releaseExpired, LATE } from '@/lib/booking/reserve'
import { usesOwn } from '@/lib/booking/checkfront'
import { addDays, longDate, resortToday } from '@/lib/booking/season'
import { pullAll } from '@/lib/calendar'
import { sendMail, staffInbox } from '@/lib/mail'
import { activeNotices } from '@/lib/guest/guide'
import { paymentsMode, siteUrl } from '@/lib/pay/stripe'
import { forgetOld } from '@/lib/track'

/** Sends the arrival mail one or two days before, while the guest still has phone signal. Each stay gets it once. */
export async function arrivalMails(today = resortToday()): Promise<number> {
  const mode = paymentsMode()
  if (mode === 'off') return 0
  let sent = 0
  for (let i = 0; i < 40; i++) {
    // The stay is claimed before the mail goes out, so two servers never both send it.
    const [r] = await query<{ id: string; token: string }>(`UPDATE reservations SET arrival_mail_at = now(), arrival_mail_tries = arrival_mail_tries + 1 WHERE id = (
        SELECT id FROM reservations WHERE status = 'confirmed' AND arrival_mail_at IS NULL AND arrival_mail_tries < 4 AND arrives_on BETWEEN $1::date + 1 AND $1::date + 2
          AND COALESCE(contact->>'email', '') <> '' AND channel <> 'checkfront_migration' AND (channel LIKE '%\\_test') = $2 ORDER BY arrives_on LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, access_token AS token`, [today, mode !== 'live'])
    if (!r) break
    const b = (await loadBooking('id', r.id))!
    const urgent = (await activeNotices(b.from)).filter(n => n.urgent)
    const spot = b.quote.requestedSite ? `${b.quote.stay}, site ${b.label}` : b.quote.stay
    try {
      await sendMail({ to: process.env.MAIL_ALL_TO ?? b.contact.email, replyTo: staffInbox(), subject: `${b.test ? '[TEST] ' : ''}See you soon: ${b.code}`,
        text: [`Hello ${b.contact.name.split(' ')[0]},`, '', `We expect you on ${longDate(b.from)}.`, '', `Your stay: ${spot}`, `Reservation code: ${b.code}`,
          ...(b.balance > 0 ? [`Still to pay: ${dollars(b.balance)}${balanceDue(b.from) < today ? '' : `, due ${longDate(balanceDue(b.from))}`}`] : []), '',
          'Open this page now, while you have signal. After that it also works without signal, and it shows your site on the map:', `${siteUrl()}/arrive?code=${encodeURIComponent(b.code)}`, '',
          `Your reservation: ${siteUrl()}/booking/${r.token}`, '', LATE, ...urgent.flatMap(n => ['', `${n.title}. ${n.body}`]), '',
          'From Highway 5 in Clearwater, drive 35 km up Clearwater Valley Road. It takes about 40 minutes.', '6624 Clearwater Valley Road, Clearwater, BC', '(250) 674-0009'].join('\n') })
      sent++
    } catch (err) {
      console.error(`[jobs] arrival mail for ${b.code} failed:`, err instanceof Error ? err.message : err)
      await query('UPDATE reservations SET arrival_mail_at = NULL WHERE id = $1 AND arrival_mail_tries < 4', [r.id])
      break
    }
  }
  return sent
}

let busy = false
export async function tick(): Promise<void> {
  if (busy || !isDbConfigured()) return
  busy = true
  const jobs: [string, () => Promise<unknown>][] = [
    ['old statistics', forgetOld],
    ...(paymentsMode() !== 'off' ? [['holds', releaseExpired], ['arrival mail', () => arrivalMails()]] as [string, () => Promise<unknown>][] : []),
    ...((await usesOwn().catch(() => false)) ? [['calendars', pullAll]] as [string, () => Promise<unknown>][] : []),
  ]
  for (const [name, job] of jobs) await job().catch(err => console.error(`[jobs] ${name} failed:`, err instanceof Error ? err.message : err))
  busy = false
}
