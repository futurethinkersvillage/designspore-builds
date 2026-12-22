import 'server-only'
import { EMAIL } from './contact'

export const staffInbox = () => process.env.INQUIRY_TO ?? EMAIL

/** Plain-text mail through Resend. Throws when it is not accepted. */
export async function sendMail(m: { to: string; subject: string; text: string; replyTo?: string; from?: string }) {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY is not set')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${m.from ?? 'Wells Gray Resort'} <${process.env.INQUIRY_FROM ?? 'noreply@portal.place'}>`,
      to: [m.to], reply_to: m.replyTo, subject: m.subject, text: m.text,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`mail service returned ${res.status}`)
}
