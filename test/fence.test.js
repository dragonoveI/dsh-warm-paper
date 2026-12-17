import test from 'node:test'
import assert from 'node:assert/strict'

import { GUARD_HEADER, assertOwner, assertTrusted } from '../lib/fence.js'

const ctx = { webServer: { getOrigin: () => 'http://127.0.0.1:51659' } }
const base = { host: '127.0.0.1:51659', [GUARD_HEADER]: '1' }
const req = (headers) => ({ headers })

test('accepts a loopback request carrying the guard header', () => {
  assert.doesNotThrow(() => assertTrusted(ctx, req(base)))
})

test('rejects a missing guard header', () => {
  const headers = Object.assign({}, base)
  delete headers[GUARD_HEADER]
  assert.throws(() => assertTrusted(ctx, req(headers)), /missing x-warm-paper/)
})

test('rejects a non-loopback Host (DNS rebinding)', () => {
  assert.throws(() => assertTrusted(ctx, req(Object.assign({}, base, { host: 'evil.example:51659' }))), /untrusted host/)
})

test('rejects a Host on another port', () => {
  assert.throws(() => assertTrusted(ctx, req(Object.assign({}, base, { host: '127.0.0.1:1234' }))), /untrusted host/)
})

test('rejects cross-site requests', () => {
  assert.throws(() => assertTrusted(ctx, req(Object.assign({}, base, { 'sec-fetch-site': 'cross-site' }))), /cross-site/)
})

test('rejects a mismatched Origin', () => {
  assert.throws(() => assertTrusted(ctx, req(Object.assign({}, base, { origin: 'http://evil.example' }))), /cross-origin/)
})

test('still fences when the listener is not up yet', () => {
  const notListening = { webServer: { getOrigin: () => { throw new Error('not listening') } } }
  assert.doesNotThrow(() => assertTrusted(notListening, req(base)))
  assert.throws(
    () => assertTrusted(notListening, req(Object.assign({}, base, { host: 'evil.example' }))),
    /untrusted host/,
  )
})

test('accepts an admitted owner peer', () => {
  assert.doesNotThrow(() => assertOwner({ principal: { kind: 'owner' } }))
})

test('rejects a missing or non-owner peer', () => {
  assert.throws(() => assertOwner(undefined), /owner access required/)
  assert.throws(() => assertOwner({ principal: { kind: 'guest' } }), /owner access required/)
})
