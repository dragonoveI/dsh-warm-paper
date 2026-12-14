import test from 'node:test'
import assert from 'node:assert/strict'

import { requestView, surfaceOf } from '../lib/request.js'

function userEvent(seq, text, extra = {}) {
  return {
    seq,
    type: 'user/message',
    surfaceOp: 'append',
    data: { role: 'user', content: [{ type: 'text', text }], ...extra },
  }
}

function assistantEvent(seq, text) {
  return {
    seq,
    type: 'assistant/message',
    surfaceOp: 'append',
    data: { message: { role: 'assistant', content: [{ type: 'text', text }] } },
  }
}

function toolResult(seq, text) {
  return {
    seq,
    type: 'tool/result',
    surfaceOp: 'append',
    data: { message: { role: 'tool', content: [{ type: 'text', text }] } },
  }
}

test('surface is the append chain in order', () => {
  const rows = surfaceOf([userEvent(1, '你好'), assistantEvent(2, '在'), toolResult(3, '输出')])
  assert.deepEqual(rows.map((row) => row.seq), [1, 2, 3])
  assert.deepEqual(rows.map((row) => row.role), ['user', 'assistant', 'tool'])
})

test('a compaction replacement hides the range it shadowed', () => {
  const events = [
    userEvent(1, '旧问题'),
    assistantEvent(2, '旧回答'),
    userEvent(3, '另一个问题'),
    // 压缩：把 1..2 换成一条摘要
    {
      seq: 4,
      type: 'user/message',
      surfaceOp: { op: 'replace', startSeq: 1, endSeq: 2 },
      data: { role: 'user', content: [{ type: 'text', text: '【摘要】旧的一轮' }] },
    },
    assistantEvent(5, '新回答'),
  ]
  const rows = surfaceOf(events)
  assert.deepEqual(rows.map((row) => row.seq), [3, 4, 5])
  assert.equal(rows[0].text, '另一个问题')
})

test('log-only events and empty messages never enter the surface', () => {
  const rows = surfaceOf([
    { seq: 1, type: 'tool/call', data: { name: 'read' } },
    { seq: 2, type: 'user/message', data: { role: 'user', content: [] } },
    userEvent(3, '留下'),
  ])
  assert.deepEqual(rows.map((row) => row.seq), [3])
})

test('non-text parts are stringified, not dropped', () => {
  const rows = surfaceOf([{
    seq: 1,
    type: 'assistant/message',
    surfaceOp: 'append',
    data: {
      message: {
        role: 'assistant',
        content: [
          { type: 'text', text: '调用：' },
          { type: 'tool_call', name: 'read_file', arguments: { file_path: 'a.txt' } },
        ],
      },
    },
  }])
  assert.equal(rows[0].text.includes('read_file'), true)
  assert.equal(rows[0].kinds.includes('tool_call'), true)
})

test('the view excerpts long messages and can fetch one in full', () => {
  const long = 'x'.repeat(9000)
  const agent = {
    session: {
      snapshotEvents: () => [userEvent(1, long), assistantEvent(2, '短')],
    },
  }
  const view = requestView(agent)
  assert.equal(view.count, 2)
  assert.equal(view.totalChars, 9001)
  assert.equal(view.truncatedCount, 1)
  assert.equal(view.messages[0].text.length, view.excerptChars)
  assert.equal(view.messages[1].truncated, false)

  const full = requestView(agent, { seq: 1 })
  assert.equal(full.text.length, 9000)

  const missing = requestView(agent, { seq: 99 })
  assert.equal(missing.ok, false)
})

test('an empty session yields an empty view rather than throwing', () => {
  const view = requestView({ session: { snapshotEvents: () => [] } })
  assert.equal(view.ok, true)
  assert.equal(view.count, 0)
  assert.equal(view.totalChars, 0)
})

test('characters and estimated tokens are reported separately', async () => {
  const { estimateTokens } = await import('../lib/request.js')
  assert.equal(estimateTokens('a'.repeat(400)), 100)
  assert.equal(estimateTokens('字'.repeat(300)), 300)

  const agent = { session: { snapshotEvents: () => [userEvent(1, '字'.repeat(1000))] } }
  const view = requestView(agent)
  assert.equal(view.totalChars, 1000)
  assert.equal(view.totalTokens, 1000)   // 中文 1 字 ≈ 1 token
  assert.equal(view.messages[0].tokens, 1000)
})