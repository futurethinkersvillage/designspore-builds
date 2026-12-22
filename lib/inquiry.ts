export interface Inquiry { kind: 'contact' | 'village'; name: string; email: string; phone: string; topic: string; message: string }

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '')

/** Cleans one form post. Returns a sentence for the guest when something is missing. */
export function readInquiry(body: unknown): { inquiry: Inquiry } | { error: string } | { spam: true } {
  if (typeof body !== 'object' || body === null) return { error: 'The form was empty.' }
  const b = body as Record<string, unknown>
  if (line(b.website, 10)) return { spam: true }
  const inquiry: Inquiry = {
    kind: b.kind === 'village' ? 'village' : 'contact',
    name: line(b.name, 100), email: line(b.email, 200), phone: line(b.phone, 40), topic: line(b.topic, 80),
    message: typeof b.message === 'string' ? b.message.trim().slice(0, 4000) : '',
  }
  if (!inquiry.name) return { error: 'Add your name.' }
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(inquiry.email)) return { error: 'Check your email address.' }
  if (inquiry.kind === 'contact' && !inquiry.message) return { error: 'Write a message.' }
  return { inquiry }
}
