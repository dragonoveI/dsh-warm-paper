/**
 * Rebuild the model-visible message surface, on demand.
 *
 * The session log keeps every event, but what the model sees is the *surface*:
 * events marked `surfaceOp: 'append'`, minus the ranges a compaction replaced
 * (`surfaceOp: { op: 'replace', startSeq, endSeq }`). Replaying that here gives the
 * exact message list the next request would carry, without asking the harness for
 * a payload it never materialises as one object.
 *
 * Cost is O(events) and only runs when the user opens the tab, because a large
 * session is hundreds of kilobytes of text.
 */

const SURFACE_TYPES = new Set([
  'system/message',
  'developer/message',
  'user/message',
  'assistant/message',
  'tool/result',
])

const EXCERPT_CHARS = 6000

// 面板里其它地方按 字符数 ÷ 4 估算，对中文会明显偏低（中文接近 1 字符/token）。
// 这里用 CJK 感知的粗估，只为了和 DSH 的 token meter 对得上量级。
const CJK = /[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/

export function estimateTokens(text) {
  let wide = 0
  for (const ch of String(text || '')) {
    if (CJK.test(ch)) wide += 1
  }
  const narrow = String(text || '').length - wide
  return Math.ceil(wide + narrow / 4)
}

/** The message an event projects to, or null when it carries no content. */
function messageOf(event) {
  const data = event && event.data
  if (!data || typeof data !== 'object') return null
  if (event.type === 'user/message') return data
  const message = data.message
  return message && typeof message === 'object' ? message : null
}

function textOfMessage(message) {
  const parts = Array.isArray(message && message.content) ? message.content : []
  const out = []
  for (const part of parts) {
    if (!part || typeof part !== 'object') continue
    if (typeof part.text === 'string') out.push(part.text)
    else out.push(JSON.stringify(part))
  }
  if (typeof message.content === 'string') out.push(message.content)
  return out.join('')
}

function printable(event, message) {
  const parts = Array.isArray(message.content) ? message.content : []
  const kinds = parts
    .map((part) => (part && typeof part.type === 'string' ? part.type : ''))
    .filter(Boolean)
  const role = typeof message.role === 'string' ? message.role : 'unknown'
  return {
    seq: typeof event.seq === 'number' ? event.seq : null,
    type: event.type,
    role,
    kinds,
    text: textOfMessage(message),
  }
}

/**
 * Replay the surface from raw session events.
 * @returns {Array<{seq:number|null,type:string,role:string,kinds:string[],text:string}>}
 */
export function surfaceOf(events) {
  let nodes = []
  for (const event of events || []) {
    if (!event || !SURFACE_TYPES.has(event.type)) continue
    const op = event.surfaceOp
    if (op !== 'append' && !(op && typeof op === 'object' && op.op === 'replace')) continue
    if (op && typeof op === 'object') {
      // 压缩用一次替换把旧区间从 surface 上抹掉，被抹掉的不再发给模型
      nodes = nodes.filter((node) => node.seq === null || node.seq < op.startSeq || node.seq > op.endSeq)
    }
    const message = messageOf(event)
    if (!message) continue
    const row = printable(event, message)
    if (!row.text) continue
    nodes.push(row)
  }
  return nodes
}

function eventsOf(agent) {
  try {
    return agent && agent.session && typeof agent.session.snapshotEvents === 'function'
      ? agent.session.snapshotEvents()
      : []
  } catch {
    return []
  }
}

/**
 * The whole request view: every surface message, excerpted.
 *
 * Excerpts keep one response small; `full` fetches a single message when the user
 * actually wants to read it.
 */
export function requestView(agent, { seq = null } = {}) {
  const rows = surfaceOf(eventsOf(agent))
  const totalChars = rows.reduce((sum, row) => sum + row.text.length, 0)
  const totalTokens = rows.reduce((sum, row) => sum + estimateTokens(row.text), 0)

  if (seq !== null) {
    const row = rows.find((item) => item.seq === seq)
    if (!row) return { ok: false, error: `no surface message at seq ${seq}` }
    return { ok: true, seq, role: row.role, type: row.type, chars: row.text.length, text: row.text }
  }

  const messages = rows.map((row) => ({
    seq: row.seq,
    type: row.type,
    role: row.role,
    kinds: row.kinds,
    chars: row.text.length,
    tokens: estimateTokens(row.text),
    truncated: row.text.length > EXCERPT_CHARS,
    text: row.text.slice(0, EXCERPT_CHARS),
  }))
  return {
    ok: true,
    count: messages.length,
    totalChars,
    totalTokens,
    excerptChars: EXCERPT_CHARS,
    truncatedCount: messages.filter((row) => row.truncated).length,
    messages,
  }
}

export const REQUEST_EXCERPT_CHARS = EXCERPT_CHARS
