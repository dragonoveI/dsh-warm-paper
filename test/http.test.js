import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'

import { apply as mountHost } from '../index.js'
import { disposeEverything } from '../lib/prompt.js'

/**
 * Mount the host half against a fake plugin context and drive it through its own
 * route table. This is the closest thing to a smoke test without a live DSH: it
 * proves the fence, the routing and the snapshot shape still line up.
 */

const HOST = '127.0.0.1:51659'
const OWNER = { principal: { kind: 'owner' } }

function fakeAgent() {
  return {
    id: 's1',
    options: { title: 'demo' },
    session: {
      title: 'demo',
      snapshotEvents: () => [
        {
          type: 'user/message',
          seq: 7,
          data: {
            role: 'user',
            source: { kind: 'skill-catalog', form: 'catalog' },
            content: [{ type: 'text', text: '<system-reminder>skills</system-reminder>' }],
          },
        },
      ],
    },
    ctx: {
      systemPrompt: { section: () => () => {} },
      tools: { restrict: () => () => {} },
    },
  }
}

function mount() {
  const agent = fakeAgent()
  const routes = []
  const ctx = {
    effect: (fn) => fn(),
    webServer: {
      register: (spec) => {
        routes.push(spec)
        return () => {}
      },
      getOrigin: () => 'http://' + HOST,
    },
    agents: { get: (id) => (id === agent.id ? agent : undefined), list: () => [agent] },
    systemPrompt: {
      assemble: async () => ({
        sections: [{ name: 'identity', text: 'you are a test', order: 0 }],
        contexts: [],
        tools: [{ name: 'read', description: 'read a file', parameters: { type: 'object' } }],
        variables: {},
      }),
      layers: { merge: () => new Map() },
      getSectionOrder: () => 0,
    },
  }
  mountHost(ctx)
  return routes[0]
}

function call(handler, { method = 'GET', url, headers = {}, peer = OWNER }) {
  const res = {
    status: 0,
    body: '',
    writeHead(status) {
      this.status = status
    },
    end(body) {
      this.body = body || ''
    },
  }
  const req = { method, url, headers: Object.assign({ host: HOST, 'x-warm-paper': '1' }, headers) }
  return handler(req, res, peer).then(() => res)
}

beforeEach(() => disposeEverything())

test('GET /snapshot returns the annotated assembly', async () => {
  const route = mount()
  const res = await call(route.handler, { url: '/warm-paper/snapshot?session=s1' })

  assert.equal(res.status, 200)
  const body = JSON.parse(res.body)
  assert.equal(body.sessionId, 's1')
  assert.equal(body.tools[0].family, '文件')
  assert.ok(Array.isArray(body.familyOrder))
  assert.equal(body.totals.tools > 0, true)
  assert.equal(body.injections.length, 1)
  assert.equal(body.injections[0].kind, 'skill-catalog')
  assert.equal(body.totals.injections > 0, true)
})

test('the guard header is enforced on every route', async () => {
  const route = mount()
  const res = await call(route.handler, { url: '/warm-paper/snapshot?session=s1', headers: { 'x-warm-paper': '0' } })
  assert.equal(res.status, 403)
})

test('a malformed body is a 400, not a 500', async () => {
  const route = mount()
  const req = { method: 'POST', url: '/warm-paper/apply', headers: { host: HOST, 'x-warm-paper': '1' } }
  req.on = (event, fn) => {
    if (event === 'data') fn(Buffer.from('{not json'))
    if (event === 'end') fn()
  }
  const res = {
    status: 0,
    body: '',
    writeHead(status) {
      this.status = status
    },
    end(body) {
      this.body = body || ''
    },
  }
  await route.handler(req, res, OWNER)
  assert.equal(res.status, 400)
})

test('unknown paths are a 404', async () => {
  const route = mount()
  const res = await call(route.handler, { url: '/warm-paper/nope' })
  assert.equal(res.status, 404)
})

test('the route declares required DSH admission explicitly', () => {
  const route = mount()
  assert.equal(route.auth, 'required')
})

test('a non-owner peer is refused before any handler work', async () => {
  const route = mount()
  const res = await call(route.handler, {
    url: '/warm-paper/snapshot?session=s1',
    peer: { principal: { kind: 'guest' } },
  })
  assert.equal(res.status, 403)
  assert.match(res.body, /owner access required/)
})
