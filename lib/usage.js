/**
 * Warm-paper prompt drawer — tool usage folding.
 *
 * The client cannot read the session log, so the "按最近调用" preset asks here: a
 * tool the model has not called in the last N turns is a candidate to hide.
 * `snapshotEvents()` is the public read path over the in-memory log.
 *
 * `foldCalls` is pure so `node --test` can cover the window arithmetic without a
 * live agent.
 */

import { missingAgent } from './prompt.js'

const DEFAULT_TURNS = 10
const MAX_TURNS = 200

/**
 * Fold `tool/call` events into per-tool call counts over the newest `turns`
 * turns. Events without a numeric turn are attributed to the newest turn.
 */
export function foldCalls(events, turns) {
  const span = Number.isFinite(turns) ? Math.max(1, Math.min(MAX_TURNS, Math.floor(turns))) : DEFAULT_TURNS
  const list = Array.isArray(events) ? events : []

  let maxTurn = -1
  for (const event of list) {
    if (event.type === 'tool/call' && typeof event.data.turn === 'number' && event.data.turn > maxTurn) {
      maxTurn = event.data.turn
    }
  }
  const fromTurn = Math.max(0, maxTurn - span + 1)
  const tools = Object.create(null)
  let totalCalls = 0
  let olderCalls = 0
  for (const event of list) {
    if (event.type !== 'tool/call') continue
    const turn = typeof event.data.turn === 'number' ? event.data.turn : maxTurn
    if (maxTurn >= 0 && turn < fromTurn) {
      olderCalls++
      continue
    }
    const name = typeof event.data.name === 'string' ? event.data.name : '(unnamed)'
    const row = tools[name] || (tools[name] = { calls: 0, lastTime: 0 })
    row.calls++
    if (typeof event.time === 'number' && event.time > row.lastTime) row.lastTime = event.time
    totalCalls++
  }
  return {
    turns: span,
    window: { fromTurn: fromTurn < 0 ? 0 : fromTurn, toTurn: maxTurn < 0 ? 0 : maxTurn },
    tools,
    totalCalls,
    olderCalls,
    events: list.length,
  }
}

export function usageOf(ctx, sessionId, turns) {
  const agent = ctx.agents.get(sessionId)
  if (!agent) throw missingAgent(ctx, sessionId)
  let events
  try {
    events = agent.session.snapshotEvents()
  } catch (err) {
    const error = new Error('cannot read this session log: ' + String((err && err.message) || err))
    error.status = 500
    throw error
  }
  return Object.assign({ sessionId }, foldCalls(events, turns))
}
