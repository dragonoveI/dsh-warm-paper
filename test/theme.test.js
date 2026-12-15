import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The client half is a browser bundle: it calls `window.__ModuleLoader__.load({…})`
// at import time and takes `react` from the factory's `require`. Stub both so the
// wiring — theme registration and the settings row — can be asserted in Node.
const store = new Map()
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
}

let captured = null
globalThis.window = { __ModuleLoader__: { load: (config) => { captured = config } } }

const React = {
  createElement: () => null,
  useState: () => [undefined, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: () => ({ current: null }),
  useSyncExternalStore: () => null,
  Fragment: 'Fragment',
}
const fakeRequire = (id) => {
  if (id === 'react') return React
  throw new Error(`unexpected require(${JSON.stringify(id)})`)
}

await import('../client.js')

const mod = captured.factory(fakeRequire)
const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

function makeCtx() {
  const themes = []
  const disposed = []
  const rows = []
  const setTheme = []
  const effects = []
  const listeners = []
  const ctx = {
    effect(fn, label) {
      const dispose = fn()
      effects.push({ label, dispose })
      return dispose
    },
    on(event, fn) {
      listeners.push([event, fn])
      return () => {}
    },
    slots: {
      inject(_name, build) {
        return build()
      },
      register(options, Component) {
        rows.push({ options, Component })
        return () => {}
      },
    },
    locale: {
      bind: () => (key) => key,
      register: () => () => {},
    },
    theme: {
      register(definition) {
        themes.push(definition)
        const dispose = () => disposed.push(definition.id)
        return dispose
      },
      getTheme() {
        return {
          preference: 'system',
          active: { id: 'light', colorScheme: 'light', tokens: {} },
          themes: [],
        }
      },
      setTheme(id) {
        setTheme.push(id)
      },
    },
  }
  return { ctx, themes, disposed, rows, setTheme, effects, listeners }
}

test('the client half still publishes the drawer under its own module id', () => {
  assert.equal(captured.id, 'dsh-warm-paper')
  assert.ok(mod && typeof mod.apply === 'function')
  assert.ok(mod.inject.includes('theme'), 'theme service must be injected')
})

test('registers two warm themes instead of injecting a stylesheet', () => {
  const { ctx, themes } = makeCtx()
  mod.apply(ctx)
  assert.equal(themes.length, 2)
  const light = themes.find((t) => t.id === 'warm-paper')
  const dark = themes.find((t) => t.id === 'warm-paper-brown')
  assert.ok(light, 'light theme missing')
  assert.ok(dark, 'dark theme missing')
  assert.equal(light.colorScheme, 'light')
  assert.equal(dark.colorScheme, 'dark')
  assert.equal(Object.keys(light.tokens).length, 64)
  assert.equal(Object.keys(dark.tokens).length, 64)
  assert.equal(light.tokens['--dsw-alias-bg-base'], '#f8f4ea')
  assert.equal(dark.tokens['--dsw-alias-bg-base'], '#1f1b16')
  assert.equal(light.tokens['--dsw-specific-sidebar-fill'], '#f1ebde')
})

test('no longer injects the old whole-interface stylesheet', () => {
  assert.ok(!source.includes('dsh-warm-paper-ui'), 'legacy style tag id still present')
  assert.ok(!source.includes('applyUiTheme'), 'legacy override helper still present')
  assert.ok(!source.includes("className: 'pi-chip' + (s.uiTheme"), 'legacy toggle chip still present')
})

test('adds a settings row under the built-in appearance row', () => {
  const { ctx, rows } = makeCtx()
  mod.apply(ctx)
  const row = rows.find((r) => r.options.id === 'warm-paper.theme')
  assert.ok(row, 'settings row not registered')
  assert.equal(row.options.name, 'settings.general.item')
  assert.equal(row.options.order, 12)
  assert.equal(typeof row.Component, 'function')
  // the drawer keeps its two slots
  assert.ok(rows.some((r) => r.options.id === 'warm-paper.trigger'))
  assert.ok(rows.some((r) => r.options.id === 'warm-paper.drawer'))
})

test('restores a previously chosen warm theme on boot', () => {
  store.set('wp.theme', 'warm-paper-brown')
  const { ctx, setTheme } = makeCtx()
  mod.apply(ctx)
  assert.deepEqual(setTheme, ['warm-paper-brown'])
  store.delete('wp.theme')
})

test('leaves the stock palette alone when nothing warm was chosen', () => {
  store.delete('wp.theme')
  const { ctx, setTheme } = makeCtx()
  mod.apply(ctx)
  assert.deepEqual(setTheme, [], 'must not force a theme on boot')
})

test('disposing the registration unregisters both themes', () => {
  const { ctx, disposed, effects } = makeCtx()
  mod.apply(ctx)
  const entry = effects.find((e) => String(e.label).includes('theme registration'))
  assert.ok(entry, 'theme registration effect missing')
  entry.dispose()
  assert.deepEqual(disposed.sort(), ['warm-paper', 'warm-paper-brown'])
})

test('a host-managed theme host gets no duplicate row and no auto-restore', () => {
  store.set('wp.theme', 'warm-paper-brown')
  const { ctx, rows, setTheme, themes, listeners } = makeCtx()
  ctx.theme.hostManaged = true
  mod.apply(ctx)
  assert.equal(themes.length, 2)
  assert.ok(!rows.some((r) => r.options.id === 'warm-paper.theme'),
    'host-managed theme list owns the picker; plugin row must not duplicate it')
  assert.equal(rows.filter((r) => r.options.id === 'warm-paper.theme').length, 0)
  assert.deepEqual(setTheme, [], 'must not fight the host theme preference on boot')
  assert.equal(listeners.filter(([event]) => event === 'theme/change').length, 0)
  assert.equal(themes.find((t) => t.id === 'warm-paper').name, 'themeLight')
  assert.equal(themes.find((t) => t.id === 'warm-paper-brown').name, 'themeDark')
  store.delete('wp.theme')
})
