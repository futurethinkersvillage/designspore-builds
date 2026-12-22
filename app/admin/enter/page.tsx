import { enterAction } from '../actions'
import SubmitButton from '../SubmitButton'
import { one, type Search } from '../ui'

/** A button, not an automatic sign-in: mail scanners open links and would use them up. */
export default function Enter({ searchParams: q }: { searchParams: Search }) {
  return (
    <div className="max-w-md mx-auto px-6 py-20">
      <h1 className="heading-h2 mb-6">Resort desk</h1>
      <form action={enterAction}><input type="hidden" name="t" value={one(q, 't')} /><SubmitButton>Sign in</SubmitButton></form>
    </div>
  )
}
