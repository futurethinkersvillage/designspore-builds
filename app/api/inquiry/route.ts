import { NextResponse } from 'next/server'
import { EMAIL } from '@/lib/contact'
import { readInquiry } from '@/lib/inquiry'

export const dynamic = 'force-dynamic'

const WINDOW_MS = 10 * 60_000
const MAX_PER_WINDOW = 5
const hits = new Map<string, number[]>()

function tooMany(ip: string): boolean {
  const now = Date.now()
  if (hits.size > 5000) hits.clear()
  const recent = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > MAX_PER_WINDOW
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown'
  if (tooMany(ip)) return NextResponse.json({ error: 'Too many messages. Wait a few minutes.' }, { status: 429 })

  const parsed = readInquiry(await request.json().catch(() => null))
  if ('spam' in parsed) return NextResponse.json({ ok: true })
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const { kind, name, email, phone, topic, message } = parsed.inquiry
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error('[inquiry] RESEND_API_KEY is not set; message not sent')
    return NextResponse.json({ error: 'Your message was not sent.' }, { status: 503 })
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `Wells Gray Resort website <${process.env.INQUIRY_FROM ?? 'noreply@portal.place'}>`,
        to: [process.env.INQUIRY_TO ?? EMAIL],
        reply_to: email,
        subject: `${kind === 'village' ? 'Village waitlist' : 'Website message'}: ${name}${topic ? ` (${topic})` : ''}`,
        text: [`Name: ${name}`, `Email: ${email}`, `Phone: ${phone || 'not given'}`, `About: ${topic || 'not given'}`, '', message || '(no message)'].join('\n'),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`mail service returned ${res.status}`)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[inquiry] send failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Your message was not sent.' }, { status: 502 })
  }
}
