import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'

import { applyEdits, disposeEverything, snapshot } from '../lib/prompt.js'

function makeCtx(events = []) {
  const agent = {
    id: 's1',
    options: { title: 'demo' },
    session: { title: 'demo', snapshotEvents: () => events },
    ctx: {
      systemPrompt: { section: () => () => {} },
      tools: { restrict: () => () => {} },
    },
  }
  const ctx = {
    agents: { get: (id) => (id === agent.id ? agent : undefined), list: () => [agent] },
    systemPrompt: {
      assemble: async () => ({ sections: [], contexts: [], tools: [], variables: {} }),
      layers: { merge: () => new Map() },
      getSectionOrder: () => 0,
    },
  }
  return { ctx }
}

beforeEach(() => disposeEverything())

test('hiding is a delta, not a replacement', async () => {
  const { ctx } = makeCtx()

  let result = await applyEdits(ctx, { sessionId: 's1', hide: ['a'] })
  assert.deepEqual(result.hidden, ['a'])

  // A second tab staging its own tool must not lose the first tab's work.
  result = await applyEdits(ctx, { sessionId: 's1', hide: ['b'] })
  assert.deepEqual(result.hidden.slice().sort(), ['a', 'b'])

  result = await applyEdits(ctx, { sessionId: 's1', restore: ['a'] })
  assert.deepEqual(result.hidden, ['b'])
})

test('a legacy full-set body still replaces the set', async () => {
  const { ctx } = makeCtx()
  await applyEdits(ctx, { sessionId: 's1', hide: ['a', 'b'] })
  const result = await applyEdits(ctx, { sessionId: 's1', hidden: ['c'] })
  assert.deepEqual(result.hidden, ['c'])
})

test('duplicate names in the delta are collapsed', async () => {
  const { ctx } = makeCtx()
  const result = await applyEdits(ctx, { sessionId: 's1', hide: ['a', 'a', 'a'] })
  assert.deepEqual(result.hidden, ['a'])
})

test('a missing sessionId is a 400', async () => {
  const { ctx } = makeCtx()
  await assert.rejects(() => applyEdits(ctx, {}), (err) => err.status === 400)
})

test('an unknown session is a 404', async () => {
  const { ctx } = makeCtx()
  await assert.rejects(() => applyEdits(ctx, { sessionId: 'nope' }), (err) => err.status === 404)
})

test('the snapshot carries the classification the client renders', async () => {
  const { ctx } = makeCtx()
  const data = await snapshot(ctx, 's1')
  assert.ok(Array.isArray(data.familyOrder))
  assert.deepEqual(data.kits, { readonly: [], lean: [] })
})

const injection = (seq, text, source = { kind: 'skill-catalog', form: 'catalog' }) => ({
  type: 'user/message',
  seq,
  data: { role: 'user', source, content: [{ type: 'text', text }] },
})

test('synthetic user messages become injections, real user input does not', async () => {
  const events = [
    injection(10, '<system-reminder>skills: a, b</system-reminder>'),
    // Real human input also carries a source, tagged kind: 'user'.
    {
      type: 'user/message',
      seq: 11,
      data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'real question' }] },
    },
    { type: 'user/message', seq: 12, data: { role: 'user', content: [{ type: 'text', text: 'no source' }] } },
    { type: 'assistant/message', seq: 13, data: {} },
  ]
  const { ctx } = makeCtx(events)
  const data = await snapshot(ctx, 's1')

  assert.equal(data.injections.length, 1)
  assert.equal(data.injections[0].kind, 'skill-catalog')
  assert.equal(data.injections[0].seq, 10)
  assert.equal(data.injections[0].chars, '<system-reminder>skills: a, b</system-reminder>'.length)
  assert.ok(data.totals.injections > 0)
  // Injections are conversation messages: they must not inflate the assembly total.
  assert.equal(data.totals.all, data.totals.sections + data.totals.contexts + data.totals.tools)
})

test('a very long injection is truncated for transport but still counted whole', async () => {
  const long = 'x'.repeat(6000)
  const { ctx } = makeCtx([injection(3, long)])
  const data = await snapshot(ctx, 's1')

  assert.equal(data.injections[0].truncated, true)
  assert.equal(data.injections[0].text.length, 4000)
  assert.equal(data.injections[0].chars, 6000)
  assert.equal(data.totals.injections, Math.ceil(6000 / 4))
})
