/**
 * Warm-paper prompt drawer — Host half.
 *
 * This file only routes. The work lives in three modules:
 *
 *   lib/fence.js   whether a request may enter at all
 *   lib/prompt.js  the assembly snapshot and the per-session overrides
 *   lib/usage.js   per-tool call counts over the recent turns
 *
 * The route is a single guarded prefix (`/warm-paper`); every handler runs
 * behind the same fence, so a new endpoint cannot accidentally be public.
 */

import { assertOwner, assertTrusted, json, readBody } from './lib/fence.js'
import { applyEdits, disposeEverything, pruneStores, reset, setTokenMeter, snapshot, trackedIds } from './lib/prompt.js'
import { readTheme, writeTheme } from './lib/themeStore.js'
import { requestView } from './lib/request.js'
import { usageOf } from './lib/usage.js'

const ROUTE = '/warm-paper'
const MAX_BODY = 8 * 1024 * 1024

function parseBody(raw) {
  try {
    return JSON.parse(raw || '{}')
  } catch {
    const err = new Error('malformed JSON body')
    err.status = 400
    throw err
  }
}

function requireSession(url) {
  const sessionId = url.searchParams.get('session')
  if (!sessionId) {
    const err = new Error('missing ?session=')
    err.status = 400
    throw err
  }
  return sessionId
}

async function handle(ctx, req, res, peer) {
  const url = new URL(req.url || '/', 'http://localhost')
  const path = url.pathname.slice(ROUTE.length) || '/'
  try {
    assertOwner(peer)
    assertTrusted(ctx, req)
    pruneStores(ctx)

    if (req.method === 'GET' && (path === '/' || path === '/snapshot')) {
      json(res, 200, await snapshot(ctx, requireSession(url)))
      return
    }
    // Lazy: rebuilding a 200k-token surface costs a full event replay, so it only
    // runs when the user opens that tab (and a single message on demand).
    if (req.method === 'GET' && path === '/request') {
      const agent = ctx.agents.get(requireSession(url))
      if (!agent) {
        json(res, 404, { ok: false, error: 'no such session' })
        return
      }
      const seq = url.searchParams.get('seq')
      json(res, 200, requestView(agent, { seq: seq === null ? null : Number(seq) }))
      return
    }
    if (req.method === 'GET' && path === '/usage') {
      json(res, 200, usageOf(ctx, requireSession(url), Number(url.searchParams.get('turns'))))
      return
    }
    if (req.method === 'GET' && path === '/ping') {
      const agents = ctx.agents.list().map((agent) => agent.id)
      json(res, 200, { ok: true, agents, tracked: trackedIds() })
      return
    }
    // The host only persists light/dark/system, and the web origin changes with the
    // port on every restart, so the chosen warm theme is kept here instead.
    if (req.method === 'GET' && path === '/theme') {
      json(res, 200, { id: readTheme() })
      return
    }
    if (req.method === 'POST' && path === '/theme') {
      const body = parseBody(await readBody(req, MAX_BODY))
      const id = typeof body.id === 'string' ? body.id : ''
      json(res, writeTheme(id) ? 200 : 500, { ok: true, id })
      return
    }
    if (req.method === 'POST' && path === '/apply') {
      json(res, 200, await applyEdits(ctx, parseBody(await readBody(req, MAX_BODY))))
      return
    }
    if (req.method === 'POST' && path === '/reset') {
      json(res, 200, await reset(ctx, parseBody(await readBody(req, MAX_BODY))))
      return
    }
    json(res, 404, { error: `unknown endpoint ${req.method} ${path}` })
  } catch (err) {
    const status = err && typeof err.status === 'number' ? err.status : 500
    json(res, status, {
      error: String((err && err.message) || err),
      known: err && err.known ? err.known : undefined,
    })
  }
}

export const name = 'warm-paper'
export const inject = ['systemPrompt', 'tools', 'agents', 'webServer']

export function apply(ctx) {
  // cordis 的服务只对声明了依赖的作用域可见：不 inject 就拿不到 tokenMeter，
  // 面板就会一直显示"没有计量"。inject 会等它可用后再回调。
  if (typeof ctx.inject === 'function') {
    ctx.inject(['tokenMeter'], (scope) => {
      setTokenMeter(scope.tokenMeter)
      return () => setTokenMeter(null)
    })
  } else if (ctx.tokenMeter) {
    setTokenMeter(ctx.tokenMeter)
  }

  ctx.effect(() => {
    const disposeRoute = ctx.webServer.register({
      kind: 'prefix',
      auth: 'required',
      path: ROUTE,
      handler: (req, res, peer) => handle(ctx, req, res, peer),
    })
    return () => {
      disposeRoute()
      disposeEverything()
    }
  })
}
