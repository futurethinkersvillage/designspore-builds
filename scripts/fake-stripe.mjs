/**
 * A stand-in for the few Stripe calls this site makes, for tests and local
 * trials. It moves no money and is only reachable with a test key.
 *   node scripts/fake-stripe.mjs [port]
 */
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export function fakeStripe(port = 0) {
  const sessions = new Map()
  const keys = new Map()
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const form = new URLSearchParams(Buffer.concat(chunks).toString())
    const url = new URL(req.url, `http://${req.headers.host}`)
    const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
    const s = sessions.get(url.pathname.split('/').find(p => p.startsWith('cs_')))
    if (s && s.status === 'open' && s.expires_at * 1000 < Date.now()) s.status = 'expired'

    if (url.pathname.startsWith('/pay/')) {
      if (!s || s.status !== 'open') { res.writeHead(410); return res.end('This payment page is closed.') }
      if (req.method === 'POST') { pay(s.id); res.writeHead(303, { Location: s.success_url.replace('{CHECKOUT_SESSION_ID}', s.id) }); return res.end() }
      res.writeHead(200, { 'Content-Type': 'text/html' })
      return res.end(`<title>Fake payment page</title><h1>Fake payment page</h1><p>${s.title}<p id="amount">${(s.amount_total / 100).toFixed(2)}<form method="post"><button id="pay">Pay</button></form><a id="back" href="${s.cancel_url}">Back</a>`)
    }
    if (!/^Bearer (sk|rk)_test_/.test(req.headers.authorization ?? '')) return json(401, { error: { type: 'bad_key' } })
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      const key = req.headers['idempotency-key']
      if (key && keys.has(key)) return json(200, sessions.get(keys.get(key)))
      const cents = Number(form.get('line_items[0][price_data][unit_amount]'))
      const expires = Number(form.get('expires_at'))
      if (!(cents >= 50) || expires < Date.now() / 1000 + 1790) return json(400, { error: { code: 'parameter_invalid' } })
      const id = `cs_test_${randomBytes(12).toString('hex')}`
      sessions.set(id, {
        id, object: 'checkout.session', url: `http://localhost:${server.address().port}/pay/${id}`, status: 'open', payment_status: 'unpaid',
        amount_total: cents, currency: form.get('line_items[0][price_data][currency]'), client_reference_id: form.get('client_reference_id'),
        payment_intent: null, expires_at: expires, success_url: form.get('success_url'), cancel_url: form.get('cancel_url'),
        title: form.get('line_items[0][price_data][product_data][name]'),
        metadata: Object.fromEntries([...form].flatMap(([k, v]) => { const m = k.match(/^metadata\[(\w+)\]$/); return m ? [[m[1], v]] : [] })),
      })
      if (key) keys.set(key, id)
      return json(200, sessions.get(id))
    }
    if (req.method === 'POST' && url.pathname === '/v1/refunds') {
      const key = req.headers['idempotency-key']
      if (keys.has(key)) return json(200, keys.get(key))
      const paid = [...sessions.values()].find(x => x.payment_intent === form.get('payment_intent'))
      const cents = Number(form.get('amount'))
      if (!paid || paid.payment_status !== 'paid') return json(404, { error: { code: 'resource_missing' } })
      if (!(cents > 0) || (paid.refunded ?? 0) + cents > paid.amount_total) return json(400, { error: { code: 'charge_already_refunded' } })
      paid.refunded = (paid.refunded ?? 0) + cents
      const refund = { id: `re_test_${randomBytes(8).toString('hex')}`, status: 'succeeded', amount: cents }
      keys.set(key, refund)
      return json(200, refund)
    }
    if (!s) return json(404, { error: { code: 'resource_missing' } })
    if (req.method === 'POST' && url.pathname.endsWith('/expire')) {
      if (s.status !== 'open') return json(400, { error: { code: 'not_open' } })
      s.status = 'expired'
    }
    return json(200, s)
  })
  const pay = id => Object.assign(sessions.get(id), { status: 'complete', payment_status: 'paid', payment_intent: `pi_test_${randomBytes(8).toString('hex')}` })
  return new Promise(done => server.listen(port, () => done({ url: `http://localhost:${server.address().port}`, sessions, pay, close: () => server.close() })))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  fakeStripe(Number(process.argv[2] ?? 4242)).then(s => console.log('fake Stripe on', s.url))
}
