/**
 * Warm-paper prompt drawer — assembly snapshot and per-session overrides.
 *
 * Reports the *effective* prompt assembly of one live agent (sections, context
 * blocks, tool schemas, token estimates) and applies overrides following this
 * harness's documented practices:
 *
 *   - text changes  -> shadow `systemPrompt.section()` registrations on the
 *                      agent's own context (never rewrite the assembly
 *                      waterfall, never mutate global sections)
 *   - tool removal  -> `tools.restrict({ deny })` scoped to the same context
 *
 * Every registration is owned by one context effect, so unloading the plugin
 * (or disposing the agent) restores the untouched prompt.
 */

import { FAMILY_ORDER, familyOf, kits } from './toolset.js'

/** agentId -> { edits: Map<name, {text, order}>, hidden: Set<name>, toolMeta: Map, disposers: [] } */
const stores = new Map()

export function storeOf(id) {
  let st = stores.get(id)
  if (!st) {
    st = { edits: new Map(), hidden: new Set(), toolMeta: new Map(), unrestrictable: new Set(), disposers: [] }
    stores.set(id, st)
  }
  return st
}

export function disposeAll(st) {
  for (const dispose of st.disposers.splice(0)) {
    try {
      dispose()
    } catch {
      /* a stale registration is already gone */
    }
  }
}

export function approxTokens(text) {
  return typeof text === 'string' && text.length > 0 ? Math.ceil(text.length / 4) : 0
}

function interpolate(text, variables) {
  if (!variables) return text
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name) => {
    const value = variables[name]
    return value === undefined ? whole : String(value)
  })
}

function readSectionOrders(ctx, agent) {
  const out = new Map()
  let merged
  try {
    const layers = ctx.systemPrompt && ctx.systemPrompt.layers
    if (!layers || typeof layers.merge !== 'function') return out
    merged = layers.merge(agent, (layer) => layer.sections)
  } catch {
    return out
  }
  if (!merged) return out
  const absorb = (value, key) => {
    if (value && typeof value === 'object' && typeof value.order === 'number') out.set(key, value.order)
  }
  try {
    if (typeof merged.forEach === 'function') {
      merged.forEach((value, key) => absorb(value, key))
    } else if (typeof merged === 'object') {
      for (const key of Object.keys(merged)) absorb(merged[key], key)
    }
  } catch {
    /* shape changed; fall back to getSectionOrder below */
  }
  return out
}

function orderOf(ctx, agent, name, orders) {
  if (orders.has(name)) return orders.get(name)
  try {
    const order = ctx.systemPrompt.getSectionOrder(name)
    if (typeof order === 'number' && Number.isFinite(order)) return order
  } catch {
    /* unknown name */
  }
  return 0
}

export function missingAgent(ctx, sessionId) {
  const err = new Error(`no live agent named ${JSON.stringify(sessionId)}`)
  err.status = 404
  try {
    err.known = ctx.agents.list().map((agent) => agent.id)
  } catch {
    err.known = []
  }
  return err
}

const INJECTION_TEXT_LIMIT = 4000

/**
 * Synthetic messages the harness puts into the conversation itself.
 *
 * A skill catalog, the runtime/time context and similar system reminders are
 * user-role messages with a `source` marker — they are *not* system-prompt
 * sections and not context blocks, so the prompt assembly cannot show them.
 * They still cost input tokens on every turn, which is exactly the gap this
 * row list fills.
 */
export function readInjections(agent) {
  let events
  try {
    events = agent && agent.session && typeof agent.session.snapshotEvents === 'function'
      ? agent.session.snapshotEvents()
      : []
  } catch {
    return []
  }
  const rows = []
  for (const event of events) {
    if (!event || event.type !== 'user/message') continue
    const data = event.data || {}
    const source = data.source
    // A real human message also carries a source (`kind: 'user'`); only the
    // synthetic ones — catalog, runtime/time context — are injections.
    if (!source || typeof source !== 'object') continue
    const kind = typeof source.kind === 'string' ? source.kind : 'message'
    if (kind === 'user') continue
    const parts = Array.isArray(data.content) ? data.content : []
    const text = parts.map((part) => (part && typeof part.text === 'string' ? part.text : '')).join('')
    if (!text) continue
    rows.push({
      seq: typeof event.seq === 'number' ? event.seq : null,
      kind,
      form: typeof source.form === 'string' ? source.form : null,
      role: typeof data.role === 'string' ? data.role : 'user',
      chars: text.length,
      tokens: approxTokens(text),
      text: text.slice(0, INJECTION_TEXT_LIMIT),
      truncated: text.length > INJECTION_TEXT_LIMIT,
    })
  }
  return rows
}

/**
 * Whole-request pressure from the harness token meter, when this DSH version has one.
 *
 * The assembly numbers (sections + contexts + tools) are the *fixed prefix*; the
 * request the model actually receives also carries the conversation history and
 * the synthesized injections. Showing only the prefix is what made 11.9k look
 * like "the context" next to a 652k meter reading.
 */
// The meter is captured through `ctx.inject(['tokenMeter'])` at apply time: a
// cordis service is only visible to a scope that declared it, so reaching for
// `ctx.tokenMeter` from a plain read returns undefined even when it exists.
let injectedMeter = null

export function setTokenMeter(meter) {
  injectedMeter = meter || null
}

export function readRequestPressure(ctx, agent) {
  try {
    // Services are plain properties on a cordis context (`ctx.systemPrompt` is used
    // the same way); `get` and `reflect.get` are kept as fallbacks because older
    // builds differed here. One of them being absent must not hide the meter.
    const meter = injectedMeter
      || ctx.tokenMeter
      || (typeof ctx.get === 'function' ? ctx.get('tokenMeter') : null)
      || (ctx.reflect && typeof ctx.reflect.get === 'function' ? ctx.reflect.get('tokenMeter') : null)
    if (!meter || typeof meter.measure !== 'function') return null
    const measured = meter.measure(agent.session) || {}
    // The real shape (dsh-token-meter 0.3.x) is
    //   { baseline: {kind: 'usage'|'estimated'|'none', tokens}, surfaceDeltaTokens,
    //     totalTokens, surfaceTokens, nodes }
    // where `baseline` is the system+tools prefix and `surfaceTokens` is the
    // conversation surface. Older shapes (`pressure`, `breakdown`) are still
    // accepted so a future rename degrades instead of blanking the line.
    const pressure = measured.pressure || {}
    const surface = measured.surface || {}
    const breakdown = surface.breakdown || measured.breakdown || {}
    const tokens = Math.round(
      measured.totalTokens ?? pressure.projectedTokens ?? pressure.pressureTokens ?? 0,
    )
    const surfaceTokens = Math.round(measured.surfaceTokens ?? 0)
    let contextWindow = Math.round(pressure.contextWindow ?? 0)
    if (!contextWindow) {
      try {
        const header = agent.session && typeof agent.session.requestHeader === 'function'
          ? agent.session.requestHeader()
          : null
        contextWindow = Math.round((header && header.config && header.config.contextWindow) || 0)
      } catch {
        contextWindow = 0
      }
    }
    if (!tokens && !contextWindow) return null
    return {
      tokens,
      contextWindow,
      // `baseline.kind === 'usage'` means the number came from the model's own
      // reported usage rather than the estimator.
      measuredFrom: (measured.baseline && measured.baseline.kind) || 'estimated',
      system: Math.round(breakdown.systemTokens ?? 0),
      tools: Math.round(breakdown.toolsTokens ?? 0),
      messages: Math.round(breakdown.messageTokens ?? surfaceTokens ?? 0),
    }
  } catch {
    return null
  }
}

/** Why the whole-request line is missing, in one word: missing / no-measure / ok / error:… */
export function meterDiagnostics(ctx) {
  try {
    const meter = injectedMeter
      || ctx.tokenMeter
      || (typeof ctx.get === 'function' ? ctx.get('tokenMeter') : null)
      || (ctx.reflect && typeof ctx.reflect.get === 'function' ? ctx.reflect.get('tokenMeter') : null)
    if (!meter) return 'missing'
    if (typeof meter.measure !== 'function') return 'no-measure'
    return 'ok'
  } catch (err) {
    return 'error:' + (err && err.message ? err.message : String(err))
  }
}

export async function snapshot(ctx, sessionId) {
  const agent = ctx.agents.get(sessionId)
  if (!agent) throw missingAgent(ctx, sessionId)

  const st = storeOf(sessionId)
  const assembly = await ctx.systemPrompt.assemble({ scope: agent })
  const orders = readSectionOrders(ctx, agent)
  const hiddenNames = new Set(st.hidden)
  const editedNames = new Set(st.edits.keys())

  const sections = []
  for (const section of assembly.sections) {
    const edit = st.edits.get(section.name)
    const text = typeof section.text === 'string' ? section.text : String(section.text ?? '')
    sections.push({
      name: section.name,
      order: orderOf(ctx, agent, section.name, orders),
      text,
      chars: text.length,
      tokens: approxTokens(text),
      edited: editedNames.has(section.name),
      muted: Boolean(edit) && edit.text.trim() === '',
    })
  }
  // A muted shadow may be dropped from the assembly entirely; surface it again so
  // the row stays reachable (and revertible) in the UI.
  for (const [name, edit] of st.edits) {
    if (sections.some((row) => row.name === name)) continue
    sections.push({
      name,
      order: edit.order,
      text: '',
      chars: 0,
      tokens: 0,
      edited: true,
      muted: edit.text.trim() === '',
      detached: true,
    })
  }
  sections.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))

  const contexts = assembly.contexts.map((entry) => {
    const text = typeof entry.text === 'string' ? entry.text : String(entry.text ?? '')
    return { name: entry.name, text, chars: text.length, tokens: approxTokens(text) }
  })

  const tools = []
  for (const tool of assembly.tools) {
    if (!st.toolMeta.has(tool.name)) {
      st.toolMeta.set(tool.name, { description: tool.description, parameters: tool.parameters })
    }
    tools.push({
      name: tool.name,
      tokens: approxTokens(JSON.stringify({ name: tool.name, description: tool.description, parameters: tool.parameters })),
      description: tool.description,
      parameters: tool.parameters,
      family: familyOf(tool.name),
      hidden: hiddenNames.has(tool.name),
      restrictable: !st.unrestrictable.has(tool.name),
    })
  }
  // Hidden tools are removed from the assembly; keep them listed from the captured metadata.
  for (const name of hiddenNames) {
    if (tools.some((row) => row.name === name)) continue
    const meta = st.toolMeta.get(name)
    tools.push({
      name,
      tokens: meta ? approxTokens(JSON.stringify({ name, description: meta.description, parameters: meta.parameters })) : 0,
      description: meta ? meta.description : '',
      parameters: meta ? meta.parameters : {},
      family: familyOf(name),
      hidden: true,
      restrictable: !st.unrestrictable.has(name),
      detached: true,
    })
  }

  const rendered = assembly.sections
    .filter((section) => typeof section.text === 'string' && section.text.trim() !== '')
    .map((section) => (section.interpolate === false ? section.text : interpolate(section.text, assembly.variables)))
    .join('\n\n')

  const injections = readInjections(agent)

  const totals = {
    sections: sections.reduce((sum, row) => sum + row.tokens, 0),
    contexts: contexts.reduce((sum, row) => sum + row.tokens, 0),
    tools: tools.filter((row) => !row.hidden).reduce((sum, row) => sum + row.tokens, 0),
    toolsHidden: tools.filter((row) => row.hidden).reduce((sum, row) => sum + row.tokens, 0),
    // Kept out of `all`: these are conversation messages, not assembly output.
    injections: injections.reduce((sum, row) => sum + row.tokens, 0),
  }
  totals.rendered = approxTokens(rendered) + (rendered ? 4 : 0)
  totals.all = totals.sections + totals.contexts + totals.tools

  // 整份请求（前缀 + 历史 + 注入）。取不到就留 null，前端据此显示"宿主未提供"，
  // 而不是把前缀冒充成全部。
  const pressure = readRequestPressure(ctx, agent)
  totals.request = pressure ? pressure.tokens : null
  totals.contextWindow = pressure ? pressure.contextWindow : 0
  totals.measuredFrom = pressure ? pressure.measuredFrom : null
  totals.history = pressure
    ? (pressure.messages > 0
      ? pressure.messages
      : Math.max(0, pressure.tokens - totals.all - totals.injections))
    : null

  return {
    sessionId,
    title: readTitle(agent),
    sections,
    contexts,
    tools,
    injections,
    // Classification lives on the host (lib/toolset.js); the client renders it
    // instead of re-deriving families from tool names.
    familyOrder: FAMILY_ORDER,
    kits: kits(tools.map((row) => row.name)),
    totals,
    diagnostics: { meter: meterDiagnostics(ctx) },
    rendered,
    hidden: [...hiddenNames],
    edited: [...editedNames],
    note: null,
  }
}

function readTitle(agent) {
  try {
    if (agent.options && typeof agent.options.title === 'string') return agent.options.title
  } catch {
    /* ignore */
  }
  try {
    if (agent.session && typeof agent.session.title === 'string') return agent.session.title
  } catch {
    /* ignore */
  }
  return ''
}

export async function applyEdits(ctx, body) {
  const sessionId = body && body.sessionId
  if (typeof sessionId !== 'string' || sessionId === '') {
    const err = new Error('missing sessionId')
    err.status = 400
    throw err
  }
  const agent = ctx.agents.get(sessionId)
  if (!agent) throw missingAgent(ctx, sessionId)

  const st = storeOf(sessionId)
  disposeAll(st)

  const orders = readSectionOrders(ctx, agent)
  const errors = []
  const nextEdits = new Map()

  for (const entry of Array.isArray(body.edits) ? body.edits : []) {
    if (!entry || typeof entry.name !== 'string' || entry.name === '') continue
    const text = typeof entry.text === 'string' ? entry.text : ''
    const order = orderOf(ctx, agent, entry.name, orders)
    try {
      const dispose = agent.ctx.systemPrompt.section({
        name: entry.name,
        order,
        text: () => text,
      })
      st.disposers.push(dispose)
      nextEdits.set(entry.name, { text, order })
    } catch (err) {
      errors.push(`${entry.name}: ${String((err && err.message) || err)}`)
    }
  }
  st.edits = nextEdits

  // Hiding is a delta against this session's authoritative set, not a full
  // replacement: two tabs that stage different tools no longer overwrite each
  // other's work. A caller that still posts `hidden` is honoured as a full
  // replacement for compatibility.
  const listOf = (value) => [...new Set((Array.isArray(value) ? value : []).filter((name) => typeof name === 'string'))]
  const next = new Set(st.hidden)
  for (const name of listOf(body.restore)) next.delete(name)
  for (const name of listOf(body.hide)) next.add(name)
  if (Array.isArray(body.hidden)) {
    next.clear()
    for (const name of listOf(body.hidden)) next.add(name)
  }

  const skipped = []
  const hiddenSet = new Set()
  st.unrestrictable = new Set()
  for (const name of next) {
    try {
      st.disposers.push(agent.ctx.tools.restrict({ deny: [name] }))
      hiddenSet.add(name)
    } catch (err) {
      st.unrestrictable.add(name)
      skipped.push(name)
      errors.push(`${name}: ${String((err && err.message) || err)}`)
    }
  }
  st.hidden = hiddenSet

  const result = await snapshot(ctx, sessionId)
  result.errors = errors
  result.skippedTools = skipped
  return result
}

export async function reset(ctx, body) {
  const sessionId = body && body.sessionId
  const st = stores.get(sessionId)
  if (st) disposeAll(st)
  stores.delete(sessionId)
  return snapshot(ctx, sessionId)
}

/**
 * Drop per-session state whose agent is gone.
 *
 * `stores` is keyed by agent id and holds the captured tool schemas plus the
 * section shadows; a desktop process that runs for days would otherwise keep
 * every session it ever inspected. Cheap enough to run on each request.
 */
export function pruneStores(ctx) {
  if (stores.size === 0) return
  let live
  try {
    live = new Set(ctx.agents.list().map((agent) => agent.id))
  } catch {
    return
  }
  for (const [id, st] of stores) {
    if (live.has(id)) continue
    disposeAll(st)
    stores.delete(id)
  }
}

/** Session ids that currently hold an override, for `/ping` diagnostics. */
export function trackedIds() {
  return [...stores.keys()]
}

/** Release every registration; called when the plugin itself unloads. */
export function disposeEverything() {
  for (const st of stores.values()) disposeAll(st)
  stores.clear()
}
