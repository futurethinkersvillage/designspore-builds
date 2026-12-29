/** Runs once when the server starts. Small jobs then run every five minutes. */
export async function register() {
  // This form, with the import inside the "if", keeps server code out of the edge build.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.NODE_ENV !== 'production' || process.env.NEXT_PHASE === 'phase-production-build') return
    const { tick } = await import('./lib/jobs')
    setTimeout(() => { void tick(); setInterval(() => void tick(), 5 * 60_000).unref() }, 30_000).unref()
  }
}
