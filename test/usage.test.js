import test from 'node:test'
import assert from 'node:assert/strict'

import { foldCalls } from '../lib/usage.js'

const call = (turn, name, time) => ({ type: 'tool/call', time, data: { turn, name } })

test('counts only the newest N turns', () => {
  const events = [call(0, 'read'), call(1, 'read'), call(9, 'pwsh'), call(9, 'read'), call(10, 'pwsh')]
  const result = foldCalls(events, 2) // turns 9..10

  assert.equal(result.window.fromTurn, 9)
  assert.equal(result.window.toTurn, 10)
  assert.equal(result.totalCalls, 3)
  assert.equal(result.olderCalls, 2)
  assert.equal(result.tools.pwsh.calls, 2)
  assert.equal(result.tools.read.calls, 1)
})

test('the window defaults to 10 turns and is clamped', () => {
  assert.equal(foldCalls([], undefined).turns, 10)
  assert.equal(foldCalls([], 0).turns, 1)
  assert.equal(foldCalls([], -5).turns, 1)
  assert.equal(foldCalls([], 1000).turns, 200)
})

test('calls without a turn are attributed to the newest turn', () => {
  const result = foldCalls([call(3, 'read'), { type: 'tool/call', data: { name: 'write' } }], 10)
  assert.equal(result.window.toTurn, 3)
  assert.equal(result.tools.write.calls, 1)
  assert.equal(result.tools.read.calls, 1)
})

test('other event types are ignored', () => {
  const events = [call(1, 'read'), { type: 'turn/end', data: { turn: 1 } }]
  const result = foldCalls(events, 10)
  assert.equal(result.totalCalls, 1)
  assert.equal(result.events, 2)
})

test('tracks the newest timestamp per tool', () => {
  const result = foldCalls([call(1, 'read', 100), call(2, 'read', 300), call(2, 'read', 200)], 10)
  assert.equal(result.tools.read.calls, 3)
  assert.equal(result.tools.read.lastTime, 300)
})
