import { askForLink } from '../actions'
import SubmitButton from '../SubmitButton'
import { Label, field, one, type Search } from '../ui'

export default function SignIn({ searchParams: q }: { searchParams: Search }) {
  return (
    <div className="max-w-md mx-auto px-6 py-20">
      <h1 className="heading-h2 mb-4">Resort desk</h1>
      {one(q, 'sent') ? (
        <p role="status" className="body-lead">If your address is on the staff list, we sent you a link. Open it on this device. It works for 15 minutes.</p>
      ) : (
        <>
          {one(q, 'old') && <p role="alert" className="mb-5 rounded border border-rust bg-rust/10 p-4">That link is old or was used before. Ask for a new one.</p>}
          {one(q, 'wait') && <p role="alert" className="mb-5 rounded border border-rust bg-rust/10 p-4">Too many tries. Wait 10 minutes.</p>}
          <p className="mb-6">Type your email address. We send you a link to sign in. You do not need a password.</p>
          <form action={askForLink} className="space-y-5">
            <Label text="Email"><input name="email" type="email" required autoComplete="email" className={field} /></Label>
            <SubmitButton>Send me a link</SubmitButton>
          </form>
        </>
      )}
    </div>
  )
}
