import 'server-only'
import { createHash, randomBytes } from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { query } from '@/lib/db'
import { sendMail } from '@/lib/mail'
import { siteUrl } from '@/lib/pay/stripe'

export interface Staff { id: string; name: string; role: 'front_desk' | 'manager' | 'owner' }

const COOKIE = 'wgr_staff'
const SESSION_DAYS = 30
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
const newToken = () => randomBytes(32).toString('base64url')

/** Mails a sign-in link to someone on the staff list. Tells the caller nothing, on purpose. */
export async function sendSignInLink(email: string): Promise<void> {
  const [s] = await query<{ id: string; email: string }>('SELECT id, email FROM staff WHERE email = $1 AND active', [email.trim()])
  if (!s || !siteUrl()) return
  const token = newToken()
  await query('DELETE FROM staff_links WHERE expires_at < now()')
  await query(`INSERT INTO staff_links (token_hash, staff_id, expires_at) VALUES ($1, $2, now() + interval '15 minutes')`, [hash(token), s.id])
  await sendMail({
    to: s.email, subject: 'Your sign-in link for the resort desk',
    text: `Open this link to sign in to the resort desk:\n\n${siteUrl()}/admin/enter?t=${token}\n\nThe link works once, for 15 minutes. If you did not ask for it, do nothing.`,
  })
}

/** Uses up a link and starts a session. False when the link is old or was used. */
export async function enter(token: string): Promise<boolean> {
  const [l] = await query<{ staff_id: string }>(
    `DELETE FROM staff_links l USING staff s WHERE l.token_hash = $1 AND l.expires_at > now() AND s.id = l.staff_id AND s.active RETURNING l.staff_id`, [hash(token)])
  if (!l) return false
  const session = newToken()
  await query('DELETE FROM staff_sessions WHERE expires_at < now()')
  await query(`INSERT INTO staff_sessions (token_hash, staff_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))`, [hash(session), l.staff_id, SESSION_DAYS])
  cookies().set(COOKIE, session, { httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https'), path: '/', maxAge: SESSION_DAYS * 86_400 })
  return true
}

export async function leave(): Promise<void> {
  const t = cookies().get(COOKIE)?.value
  if (t) await query('DELETE FROM staff_sessions WHERE token_hash = $1', [hash(t)])
  cookies().delete(COOKIE)
}

/** Every staff page and every staff action calls this first. */
export async function requireStaff(): Promise<Staff> {
  const t = cookies().get(COOKIE)?.value
  const [s] = t ? await query<Staff>(
    `SELECT s.id, COALESCE(s.name, s.email::text) AS name, s.role FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
      WHERE x.token_hash = $1 AND x.expires_at > now() AND s.active`, [hash(t)]) : []
  if (!s) redirect('/admin/sign-in')
  return s
}

export const canRefund = (s: Staff) => s.role !== 'front_desk'
