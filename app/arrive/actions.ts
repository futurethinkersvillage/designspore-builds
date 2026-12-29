'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ask, takeBack } from '@/lib/guest/requests'
import { currentPass, findStay, forgetPass, rememberPass, sayHere } from '@/lib/guest/pass'
import { sendMail, staffInbox } from '@/lib/mail'
import { limiter } from '@/lib/ratelimit'
import { note } from '@/lib/track'

const str = (f: FormData, k: string) => String(f.get(k) ?? '')
const tooMany = limiter(8)
// All visitors together. It stops someone who tries many codes from many addresses.
const everyone = limiter(120)

export async function findAction(f: FormData) {
  const code = str(f, 'code').trim().slice(0, 30)
  const back = `/arrive?code=${encodeURIComponent(code)}`
  if (tooMany({ headers: headers() }) || everyone({ headers: { get: () => 'all' } })) redirect(`${back}&no=wait`)
  let to = `${back}&no=match`
  try {
    const p = await findStay(code, str(f, 'name').slice(0, 80))
    if (p) { await rememberPass(p); await note('find_stay'); to = '/arrive' }
  } catch (err) {
    console.error('[guest] find failed:', err instanceof Error ? err.message : err)
    to = `${back}&no=offline`
  }
  redirect(to)
}

export async function hereAction() {
  const p = await currentPass()
  if (!p) redirect('/arrive')
  const ok = await sayHere(p).catch(err => { console.error('[guest] arrival failed:', err instanceof Error ? err.message : err); return false })
  redirect(ok ? '/arrive?here=1' : '/arrive?no=here')
}

export async function askAction(f: FormData) {
  const p = await currentPass()
  if (!p) redirect('/arrive')
  const item = Number(str(f, 'item')) || null
  let to = '/arrive?no=ask#ask'
  try {
    const r = await ask(p, { item, qty: Number(str(f, 'qty')), wanted: str(f, 'wanted'), note: str(f, 'note') })
    to = r === 'ok' ? '/arrive?asked=1#ask' : `/arrive?no=${r}#ask`
    if (r === 'ok') {
      await note('request', { item })
      // The office may not have the desk open.
      await sendMail({ to: staffInbox(), subject: `Request from ${p.name}, ${p.spots.map(s => s.spot).join(', ')}`, text: 'Open the desk to see it and answer.' }).catch(err => console.error('[guest] request mail failed:', err instanceof Error ? err.message : err))
    }
  } catch (err) { console.error('[guest] request failed:', err instanceof Error ? err.message : err) }
  redirect(to)
}
export async function takeBackAction(f: FormData) {
  const p = await currentPass()
  if (p) await takeBack(p.code, str(f, 'id'))
  redirect('/arrive#ask')
}
export async function forgetAction() { await forgetPass(); redirect('/arrive') }
