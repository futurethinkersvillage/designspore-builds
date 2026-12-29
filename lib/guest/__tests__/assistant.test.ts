import assert from 'node:assert/strict'
import { test } from 'node:test'
// The harness replaces fetch, so the real one is kept for the local test server.
const real = globalThis.fetch
import { world } from '../../booking/__tests__/harness'
import { answerQuestion, assistantOn, facts } from '../../assistant'
// @ts-ignore a plain script
import { fakeAssistant } from '../../../scripts/fake-assistant.mjs'

test('the assistant: facts, live dates, and safe failures', async () => {
  assert.equal(assistantOn(), false); assert.equal(await answerQuestion('Hello'), null, 'off without a key')
  const ai = await fakeAssistant(); const old = globalThis.fetch
  globalThis.fetch = ((u: RequestInfo, i: RequestInit) => String(u).startsWith(ai.url) ? real(u, i) : old(u, i)) as typeof fetch
  Object.assign(process.env, { ASSISTANT_KEY: 'test', ASSISTANT_URL: ai.url })
  try {
    const known = await facts()
    for (const s of ['Creekside RV site $65.00', 'Glamping dome', 'Firewood bundle $15.00', 'until 7 pm', 'No pets']) assert.ok(known.includes(s), s)
    assert.doesNotMatch(known, /undefined|NaN|ask the office\b.*\$|[Ff]ound/)
    const a = (await answerQuestion('Do you have a site from July 9 to 12?'))!
    assert.equal(a.stay!.from, '2027-07-09')
    assert.ok(a.stay!.free.some(f => f.href === '/book/creekside-rv?from=2027-07-09&to=2027-07-12&guests=2' && f.from === 65), 'our own code found the free sites')
    const { body } = ai.seen[0]
    assert.deepEqual([body.model, body.output_config.effort, body.output_config.format.type, body.fallbacks], ['claude-opus-5-6', 'low', 'json_schema', 'default'])
    assert.equal(body.messages.length, 1); assert.ok(!('temperature' in body) && !('thinking' in body))
    world.checkfront = {}
    ai.state.reply = { stop_reason: 'end_turn', o: { answer: 'x', office: false, from: '2020-01-01', to: '2020-01-02', guests: 2 } }
    assert.equal((await answerQuestion('x'))!.stay, null, 'a date in the past is not checked')
    for (const stop_reason of ['refusal', 'max_tokens', 'schema_enforcement_failed']) { ai.state.reply = { stop_reason, o: '{"ans' }; assert.equal(await answerQuestion('x'), null) }
    ai.state.reply = { status: 400 }; await assert.rejects(answerQuestion('x'))
  } finally { ai.close(); globalThis.fetch = old; delete process.env.ASSISTANT_KEY }
})
