/**
 * Tool classification — the one place that knows how a tool name maps to a
 * family, to the read-only kit, and to the lean kit.
 *
 * It used to live three times in the client (a family regex, a READONLY list
 * and a LEAN list), which is how `create_goal` ended up filed under 文件 and
 * `list_agents` / `send_message` under 其他. Names are still matched by prefix
 * as a fallback, because plugins can add tools we have never seen; every known
 * exception is listed explicitly above that fallback.
 *
 * Pure functions only: no DOM, no host services. The host imports this to
 * annotate each tool in `/snapshot`; the client renders `row.family` instead of
 * re-deriving it; `node --test` imports it directly.
 */

export const FAMILY_ORDER = [
  '文件',
  '终端',
  '网络',
  '任务',
  '团队',
  '子代理',
  '浏览器 · ego',
  '文档',
  '编排与插件',
  'MCP',
  '其他',
]

/**
 * Explicit family overrides. Anything not listed here falls through to the
 * prefix rules in `familyOf`.
 */
export const TOOL_FAMILY = {
  // goal + task bookkeeping reads like 任务, not like 文件 (the prefix rule
  // used to file create_goal under 文件 because it starts with `create`).
  create_goal: '任务',
  get_goal: '任务',
  update_goal: '任务',
  todo_write: '任务',
  job_list: '任务',
  job_output: '任务',
  job_kill: '任务',
  // Sub-agent control plane: the regex only catches subagent*/spawn*/fork*.
  list_agents: '子代理',
  send_message: '子代理',
  wait_agent: '子代理',
  list_subagent_models: '子代理',
  // Office documents.
  office_render: '文档',
  office_convert: '文档',
  office_recalculate: '文档',
  // Session plumbing that would otherwise pile up in 其他.
  ask_user_question: '编排与插件',
  working_directory: '编排与插件',
  exit_plan_mode: '编排与插件',
  skill: '编排与插件',
  plugin_manager: '编排与插件',
  present: '编排与插件',
  load_workspace_dependencies: '编排与插件',
}

const PREFIX_RULES = [
  [/^team_task/, '团队'],
  [/^ego[_-]/, '浏览器 · ego'],
  [/^mcp__|^mcp:/, 'MCP'],
  [/^office_/, '文档'],
  [/^subagent|^spawn|^fork/, '子代理'],
  [/^(pwsh|bash|shell|terminal)/, '终端'],
  [/^(read|write|edit|glob|grep|multiedit|str_replace|view)/, '文件'],
  [/^(web_|fetch|search)/, '网络'],
  [/^(job|schedule|todo|goal|task|reminder)/, '任务'],
  [/^(workflow|worktree|ralph|plugin_|skill|tool_)/, '编排与插件'],
]

export function familyOf(name) {
  if (Object.prototype.hasOwnProperty.call(TOOL_FAMILY, name)) return TOOL_FAMILY[name]
  for (const [pattern, family] of PREFIX_RULES) {
    if (pattern.test(name)) return family
  }
  return '其他'
}

/** Tools kept by the “只留只读” chip: inspection without side effects. */
export const READONLY_KIT = [
  'read',
  'glob',
  'grep',
  'read_image',
  'web_search',
  'web_fetch',
  'list_agents',
  'list_subagent_models',
  'job_list',
  'job_output',
  'schedule_list',
  'schedule_view',
  'get_goal',
  'team_task_list',
  'team_task_get',
  'ego_snapshot',
  'ego_status',
  'ego_page_info',
  'ego_tabs',
  'ego_read_element',
  'ego_help',
]

/** Tools kept by the “精简组合” chip: the everyday edit/run loop. */
export const LEAN_KIT = ['read', 'write', 'edit', 'glob', 'grep', 'pwsh', 'bash', 'todo_write']

/**
 * The kits, narrowed to the tools that actually exist in this session so the
 * client can use them as keep-sets without knowing any tool name itself.
 */
export function kits(names) {
  const present = new Set(names)
  const pick = (list) => list.filter((name) => present.has(name))
  return { readonly: pick(READONLY_KIT), lean: pick(LEAN_KIT) }
}
