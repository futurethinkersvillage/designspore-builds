import { NextResponse } from 'next/server'
import { readInquiry } from '@/lib/inquiry'
import { sendMail, staffInbox } from '@/lib/mail'
import { limiter } from '@/lib/ratelimit'

export const dynamic = 'force-dynamic'

const tooMany = limiter(5)

export async function POST(request: Request) {
  if (tooMany(request)) return NextResponse.json({ error: 'Too many messages. Wait a few minutes.' }, { status: 429 })

  const parsed = readInquiry(await request.json().catch(() => null))
  if ('spam' in parsed) return NextResponse.json({ ok: true })
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const { kind, name, email, phone, topic, message } = parsed.inquiry
  try {
    await sendMail({
      from: 'Wells Gray Resort website', to: staffInbox(), replyTo: email,
      subject: `${kind === 'village' ? 'Village waitlist' : 'Website message'}: ${name}${topic ? ` (${topic})` : ''}`,
      text: [`Name: ${name}`, `Email: ${email}`, `Phone: ${phone || 'not given'}`, `About: ${topic || 'not given'}`, '', message || '(no message)'].join('\n'),
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[inquiry] send failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Your message was not sent.' }, { status: 502 })
  }
}
