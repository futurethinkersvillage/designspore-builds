import SubmitButton from '@/app/admin/SubmitButton'
import { enterGuestAction } from '../actions'

/** A button, not an automatic sign-in: mail scanners open links and would use them up. */
export default function Enter({ searchParams: q }: { searchParams: { t?: string } }) {
  return (
    <div className="container-content py-14 md:py-20">
      <h1 className="heading-h2 mb-6">Your account</h1>
      <form action={enterGuestAction}><input type="hidden" name="t" value={String(q.t ?? '')} /><SubmitButton>Sign in</SubmitButton></form>
    </div>
  )
}
