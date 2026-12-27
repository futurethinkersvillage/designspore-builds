import { redirect } from 'next/navigation'
import SubmitButton from '@/app/admin/SubmitButton'
import { currentGuest, safePath } from '@/lib/members/auth'
import { askGuestLink } from '../actions'

export default async function SignIn({ searchParams: q }: { searchParams: { next?: string; sent?: string; old?: string; wait?: string } }) {
  if (!q.sent && (await currentGuest())) redirect(safePath(q.next))
  return (
    <div className="container-content py-14 md:py-20">
      <div className="max-w-md">
        <h1 className="heading-h2 mb-4">Your account</h1>
        {q.sent ? <p role="status" className="body-lead text-parchment/90">We sent a link to your email address. Open it on this device. It works once, for 20 minutes. If you do not see it, look in your spam folder.</p> : (
          <>
            {q.old && <p role="alert" className="mb-5 rounded border border-ember/60 bg-ember/10 p-4">That link is old or was used before. Ask for a new one.</p>}
            {q.wait && <p role="alert" className="mb-5 rounded border border-ember/60 bg-ember/10 p-4">Too many tries. Wait 10 minutes.</p>}
            <p className="mb-6 text-parchment/85 leading-relaxed">See your stays, your credits and your member rate. Use the email address from your reservation. We send you a link, so you do not need a password.</p>
            <form action={askGuestLink} className="space-y-5">
              <input type="hidden" name="next" value={safePath(q.next)} />
              <label className="block"><span className="block text-sm font-semibold mb-1.5">Email</span>
                <input name="email" type="email" required maxLength={200} autoComplete="email" className="w-full min-h-[48px] px-4 py-3 bg-parchment border border-parchment rounded text-bark text-base outline-none" /></label>
              <SubmitButton>Send me a link</SubmitButton>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
