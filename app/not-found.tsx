import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="section-dark min-h-[100dvh] flex items-center justify-center">
      <div className="container-content text-center py-20">
        <h1 className="font-display text-parchment text-3xl md:text-4xl mb-4">
          This page is not here
        </h1>
        <p className="font-body text-parchment/85 text-base mb-10 max-w-md mx-auto">
          The link may be old. Start again from the home page, or check your dates.
        </p>
        <Link href="/" className="btn-ember">
          Go to the home page
        </Link>
      </div>
    </div>
  )
}
