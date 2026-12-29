// A stand-in for the AI service, for tests on this computer. It never leaves localhost.
import { createServer } from 'node:http'

export async function fakeAssistant(port = 0) {
  const seen = []
  const state = { reply: /** @type {any} */ (null) }
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', d => (body += d)).on('end', () => {
      const r = JSON.parse(body); seen.push({ headers: req.headers, body: r })
      const q = r.messages[0].content
      const out = state.reply ?? { stop_reason: 'end_turn', o: { answer: /dog/i.test(q) ? 'Yes. Two dogs can stay on an RV or tent site, for $5 a night each.' : 'You can stay with us in summer. See what is free below.', office: /wedding/i.test(q), from: /july/i.test(q) ? '2027-07-09' : null, to: /july/i.test(q) ? '2027-07-12' : null, guests: 2 } }
      if (out.status) { res.writeHead(out.status, { 'content-type': 'application/json', 'x-should-retry': 'false' }); return res.end('{"type":"error","error":{"type":"api_error","message":"down"}}') }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: r.model, stop_reason: out.stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: typeof out.o === 'string' ? out.o : JSON.stringify(out.o) }] }))
    })
  })
  await new Promise(r => server.listen(port, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}`, seen, state, close: () => server.close() }
}
if (/fake-assistant/.test(process.argv[1] ?? '') && process.argv[2]) fakeAssistant(Number(process.argv[2])).then(a => console.log('fake assistant on', a.url))
