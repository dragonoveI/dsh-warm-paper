import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'

import { applyEdits, disposeEverything, snapshot } from '../lib/prompt.js'

function makeCtx() {
  const agent = {
    id: 's1',
    options: { title: 'demo' },
    session: { title: 'demo', snapshotEvents: () => [] },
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
