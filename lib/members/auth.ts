import 'server-only'
import { query } from '@/lib/db'
import { sendMail } from '@/lib/mail'
import { siteUrl } from '@/lib/pay/stripe'
import { hash, newToken } from '@/lib/token'

export interface SignedIn { id: string; email: string; name: string; phone: string }

const COOKIE = 'wgr_guest'
// Loaded when needed, because next/headers does not load outside Next (tests, scripts).
const cookies = async () => (await import('next/headers')).cookies()
const SESSION_DAYS = 90
const isEmail = (v: string) => v.length <= 200 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(v)
/** Only a path on this site. "//other.com" and "/\other.com" are other sites. */
export const safePath = (v: string | null | undefined) => (v && /^\/(?![/\\])[\w\-./?=&%:,+]*$/.test(v) ? v : '/member')

/** Anyone can ask. The guest record is made only after the link proves the address. */
export async function sendGuestLink(typed: string, next: string): Promise<void> {
  const email = typed.trim().toLowerCase()
  if (!isEmail(email) || !siteUrl()) return
  await query('DELETE FROM guest_links WHERE expires_at < now()')
  const [{ n }] = await query<{ n: string }>('SELECT COUNT(*) AS n FROM guest_links WHERE email = $1', [email])
  // Nobody can use this form to fill someone else's inbox.
  if (Number(n) >= 3) return
  const token = newToken()
  await query(`INSERT INTO guest_links (token_hash, email, next_path, expires_at) VALUES ($1, $2, $3, now() + interval '20 minutes')`, [hash(token), email, safePath(next)])
  await sendMail({
    to: process.env.MAIL_ALL_TO ?? email, subject: 'Your sign-in link for Wells Gray Resort',
    text: `Open this link to sign in to your account at Wells Gray Golf & RV Resort:\n\n${siteUrl()}/member/enter?t=${token}\n\nThe link works once, for 20 minutes. If you did not ask for it, do nothing.`,
  })
}

export async function enterGuest(token: string): Promise<string | null> {
  const [l] = await query<{ email: string; next_path: string | null }>('DELETE FROM guest_links WHERE token_hash = $1 AND expires_at > now() RETURNING email, next_path', [hash(token)])
  if (!l) return null
  const [g] = await query<{ id: string }>('INSERT INTO guests (email) VALUES ($1) ON CONFLICT (email) DO UPDATE SET updated_at = now() RETURNING id', [l.email])
  const session = newToken()
  await query('DELETE FROM guest_sessions WHERE expires_at < now()')
  await query('INSERT INTO guest_sessions (token_hash, guest_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))', [hash(session), g.id, SESSION_DAYS])
  ;(await cookies()).set(COOKIE, session, { httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https'), path: '/', maxAge: SESSION_DAYS * 86_400 })
  return safePath(l.next_path)
}

export async function leaveGuest(): Promise<void> {
  const jar = await cookies()
  const t = jar.get(COOKIE)?.value
  if (t) await query('DELETE FROM guest_sessions WHERE token_hash = $1', [hash(t)])
  jar.delete(COOKIE)
}

/** Who is signed in, or null. A database fault means "nobody", so the public pages still work. */
export async function currentGuest(): Promise<SignedIn | null> {
  let t: string | undefined
  try { t = (await cookies()).get(COOKIE)?.value } catch (err) {
    // Next uses an error with a digest to mark a page as dynamic. That one must go through.
    if ((err as { digest?: string }).digest) throw err
    return null
  }
  if (!t) return null
  const [g] = await query<SignedIn>(`SELECT g.id, g.email::text AS email, concat_ws(' ', g.first_name, g.last_name) AS name, COALESCE(g.phone, '') AS phone
     FROM guest_sessions s JOIN guests g ON g.id = s.guest_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [hash(t)])
    .catch(err => { console.error('[member] session lookup failed:', err instanceof Error ? err.message : err); return [] })
  return g ?? null
}
