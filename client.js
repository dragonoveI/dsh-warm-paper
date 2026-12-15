/**
 * Warm-paper prompt drawer — Client half (UI rewrite).
 *
 * The browser module loader hands a plugin one factory, so this stays a single
 * artifact by contract, not by accident. Everything that can be reasoned about
 * without a DOM lives on the host instead: tool classification and the read-only
 * / lean kits come from `lib/toolset.js` via `/snapshot`, and the per-session
 * state is the host's, not this file's. What is left here is presentation:
 * theme CSS, the dictionary, the staged-edit store and the components.
 *
 * Data comes from the plugin's own same-origin HTTP surface (`/warm-paper`).
 */

window.__ModuleLoader__.load({
  id: 'dsh-warm-paper',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useSyncExternalStore } = React

    // Warm palette as a *registered theme*, not a stylesheet override.
    //
    // DSH's layout plugin applies `theme.getTheme().active.tokens` onto <body> as
    // inline CSS variables and re-applies them on `theme/change`, so a theme is
    // just an id, a colour scheme and a token table. Two ids because one theme
    // carries one scheme; the host only persists the built-in preferences
    // (light / dark / system), so we remember our own choice and restore it on boot.
    const WARM_THEME_LIGHT = 'warm-paper'
    const WARM_THEME_DARK = 'warm-paper-brown'
    const WARM_THEME_IDS = [WARM_THEME_LIGHT, WARM_THEME_DARK]

    const WARM_TOKENS_LIGHT = {
      '--dsw-alias-bg-base': '#f8f4ea',
      '--dsw-alias-bg-layer-1': '#fffdf8',
      '--dsw-alias-bg-layer-2': '#f1ebde',
      '--dsw-alias-bg-layer-3': '#eae2d2',
      '--dsw-alias-bg-document-preview': '#fffdf8',
      '--dsw-alias-bg-skeleton': '#eae2d2',
      '--dsw-alias-label-primary': '#232019',
      '--dsw-alias-label-secondary': '#6b6455',
      '--dsw-alias-label-tertiary': '#9a9181',
      '--dsw-alias-label-caption': '#9a9181',
      '--dsw-alias-label-dimmed': '#8a8272',
      '--dsw-alias-border-l1': '#e4ddcd',
      '--dsw-alias-border-l2': '#d7cebd',
      '--dsw-alias-border-l3': '#c9bfa9',
      '--dsw-alias-border-l4': '#bcb09a',
      '--dsw-alias-brand-primary': '#2f5d4a',
      '--dsw-alias-brand-text': '#2f5d4a',
      '--dsw-alias-link': '#3f7358',
      '--dsw-alias-interactive-bg-hover': 'rgba(47, 93, 74, 0.07)',
      '--dsw-alias-interactive-bg-active': 'rgba(47, 93, 74, 0.12)',
      '--dsw-alias-interactive-bg-hover-accent': 'rgba(47, 93, 74, 0.12)',
      '--dsw-alias-card-fill': '#fffdf8',
      '--dsw-alias-card-fill-hover': '#f6f0e2',
      '--dsw-alias-card-tile-fill': '#fffdf8',
      '--dsw-alias-turn-trigger-bg': '#f3ecdd',
      '--dsw-alias-turn-trigger-bg-hover': '#ece3d1',
      '--dsw-alias-menu-group-header-fill': '#efe8d9',
      '--dsw-alias-scrollbar-bg-l1': '#dcd2bd',
      '--dsw-alias-scrollbar-bg-l2': '#e7dfcd',
      '--dsw-alias-scrollbar-hover-l1': '#c6bba6',
      '--dsw-alias-scrollbar-hover-l2': '#d6cbb6',
      '--dsw-alias-markdown-code-block': '#f2ecdc',
      '--dsw-alias-markdown-code-block-banner': '#ebe3d1',
      '--dsw-alias-markdown-inline-code': '#efe7d6',
      '--dsw-alias-tooltip-bg': '#2b261e',
      '--dsw-alias-tooltip-label': '#f6efe0',
      '--dsw-alias-tooltip-key-bg': '#3a332a',
      '--dsw-alias-button-primary-fill': '#2f5d4a',
      '--dsw-alias-button-primary-hover': '#36694f',
      '--dsw-alias-button-primary-dimmed': '#cfdccf',
      '--dsw-alias-button-tool-bar-fill': '#f3ecdd',
      '--dsw-alias-button-tool-bar-hover': '#ece3d1',
      '--dsw-specific-sidebar-fill': '#f1ebde',
      '--dsw-specific-sidebar-tint': '#f1ebde',
      '--dsw-specific-sidebar-wash-top': 'rgba(47, 93, 74, 0.06)',
      '--dsw-specific-sidebar-wash-top-clear': 'rgba(47, 93, 74, 0)',
      '--dsw-specific-sidebar-wash-bottom': 'rgba(148, 99, 26, 0.05)',
      '--dsw-specific-sidebar-wash-bottom-clear': 'rgba(148, 99, 26, 0)',
      '--dsw-specific-sidebar-nav-item-active': '#e8efe7',
      '--dsw-specific-sidebar-nav-item-active-accent': '#2f5d4a',
      '--dsw-specific-sidebar-glass-fill': 'rgba(255, 253, 248, 0.55)',
      '--dsw-specific-sidebar-glass-hover': 'rgba(255, 253, 248, 0.35)',
      '--dsw-specific-sidebar-glass-collapsed-fill': 'transparent',
      '--dsw-specific-sidebar-glass-collapsed-hover': 'rgba(47, 93, 74, 0.07)',
      '--dsw-specific-sidebar-right-flash': '#2f5d4a',
      '--dsw-specific-menu': '#fffdf8',
      '--dsw-specific-input-major': '#f3ecdd',
      '--dsw-specific-login-input': '#fffdf8',
      '--dsw-specific-bubble': '#f1ebde',
      '--dsw-specific-bubble-highlight': '#e8efe7',
      '--dsw-specific-tip': '#f3ecdd',
      '--dsw-specific-selector': '#efe8d9',
      '--dsw-specific-file-upload-track': 'rgba(35, 29, 18, 0.08)',
      '--dsw-specific-guide-hero': '#f1ebde',
    }

    const WARM_TOKENS_DARK = {
      '--dsw-alias-bg-base': '#1f1b16',
      '--dsw-alias-bg-layer-1': '#26221b',
      '--dsw-alias-bg-layer-2': '#2e2820',
      '--dsw-alias-bg-layer-3': '#352e24',
      '--dsw-alias-bg-document-preview': '#26221b',
      '--dsw-alias-bg-skeleton': '#2e2820',
      '--dsw-alias-label-primary': '#ece4d4',
      '--dsw-alias-label-secondary': '#b3a893',
      '--dsw-alias-label-tertiary': '#8a8070',
      '--dsw-alias-label-caption': '#8a8070',
      '--dsw-alias-label-dimmed': '#9b9080',
      '--dsw-alias-border-l1': '#3a332a',
      '--dsw-alias-border-l2': '#4a4136',
      '--dsw-alias-border-l3': '#574c3e',
      '--dsw-alias-border-l4': '#645848',
      '--dsw-alias-brand-primary': '#7fae98',
      '--dsw-alias-brand-text': '#8fbea7',
      '--dsw-alias-link': '#8dbf9f',
      '--dsw-alias-interactive-bg-hover': 'rgba(127, 174, 152, 0.10)',
      '--dsw-alias-interactive-bg-active': 'rgba(127, 174, 152, 0.16)',
      '--dsw-alias-interactive-bg-hover-accent': 'rgba(127, 174, 152, 0.14)',
      '--dsw-alias-card-fill': '#26221b',
      '--dsw-alias-card-fill-hover': '#2f2a21',
      '--dsw-alias-card-tile-fill': '#26221b',
      '--dsw-alias-turn-trigger-bg': '#2a251d',
      '--dsw-alias-turn-trigger-bg-hover': '#332c23',
      '--dsw-alias-menu-group-header-fill': '#2e2820',
      '--dsw-alias-scrollbar-bg-l1': '#3a332a',
      '--dsw-alias-scrollbar-bg-l2': '#453c31',
      '--dsw-alias-scrollbar-hover-l1': '#574c3e',
      '--dsw-alias-scrollbar-hover-l2': '#645848',
      '--dsw-alias-markdown-code-block': '#241f19',
      '--dsw-alias-markdown-code-block-banner': '#2b2620',
      '--dsw-alias-markdown-inline-code': '#2b251d',
      '--dsw-alias-tooltip-bg': '#efe7d6',
      '--dsw-alias-tooltip-label': '#241f19',
      '--dsw-alias-tooltip-key-bg': '#e2d9c6',
      '--dsw-alias-button-primary-fill': '#3f7358',
      '--dsw-alias-button-primary-hover': '#4a8263',
      '--dsw-alias-button-primary-dimmed': '#2c3f35',
      '--dsw-alias-button-tool-bar-fill': '#2a251d',
      '--dsw-alias-button-tool-bar-hover': '#332c23',
      '--dsw-specific-sidebar-fill': '#241f19',
      '--dsw-specific-sidebar-tint': '#241f19',
      '--dsw-specific-sidebar-wash-top': 'rgba(127, 174, 152, 0.06)',
      '--dsw-specific-sidebar-wash-top-clear': 'rgba(127, 174, 152, 0)',
      '--dsw-specific-sidebar-wash-bottom': 'rgba(148, 99, 26, 0.06)',
      '--dsw-specific-sidebar-wash-bottom-clear': 'rgba(148, 99, 26, 0)',
      '--dsw-specific-sidebar-nav-item-active': '#2f2a21',
      '--dsw-specific-sidebar-nav-item-active-accent': '#8fbea7',
      '--dsw-specific-sidebar-glass-fill': 'rgba(38, 34, 27, 0.55)',
      '--dsw-specific-sidebar-glass-hover': 'rgba(38, 34, 27, 0.35)',
      '--dsw-specific-sidebar-glass-collapsed-fill': 'transparent',
      '--dsw-specific-sidebar-glass-collapsed-hover': 'rgba(127, 174, 152, 0.10)',
      '--dsw-specific-sidebar-right-flash': '#8fbea7',
      '--dsw-specific-menu': '#26221b',
      '--dsw-specific-input-major': '#2b251d',
      '--dsw-specific-login-input': '#26221b',
      '--dsw-specific-bubble': '#2b251d',
      '--dsw-specific-bubble-highlight': '#352e24',
      '--dsw-specific-tip': '#332c23',
      '--dsw-specific-selector': '#2b251d',
      '--dsw-specific-file-upload-track': 'rgba(255, 255, 255, 0.08)',
      '--dsw-specific-guide-hero': '#26221b',
    }

    // ------------------------------------------------------------ prefs
    //
    // Own namespace only: everything lives under `wp.*`. The first release was a
    // fork of dsh-prompt-inspector and used its `pi.*` keys and `pi-style`
    // stylesheet id, which silently shared state with that plugin when both were
    // installed. `legacy` lets an existing profile keep its settings once.

    const PREF_KEYS = {
      theme: ['wp.theme', 'pi.theme'],
      presets: ['wp.presets', 'pi.presets'],
    }

    function readPref(name) {
      const [key, legacy] = PREF_KEYS[name]
      try {
        const value = localStorage.getItem(key)
        if (value !== null) return value
        if (!legacy) return null
        const old = localStorage.getItem(legacy)
        if (old !== null) localStorage.setItem(key, old)
        return old
      } catch (err) {
        return null
      }
    }

    function writePref(name, value) {
      const key = PREF_KEYS[name][0]
      try {
        localStorage.setItem(key, value)
      } catch (err) {
        /* private mode */
      }
    }
    const NS = 'warm-paper'
    const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

    // ------------------------------------------------------------- dictionary

    const DICT = {
      zh: {
        title: '提示词体检',
        open: '提示词',
        close: '关闭',
        refresh: '重新读取',
        loading: '正在读取本轮的装配…',
        empty: '（空）',
        error: '读取失败',
        sections: '系统提示词',
        contexts: '上下文块',
        tools: '工具',
        hiddenTools: '其中已隐藏',
        totalContext: '总上下文',
        prefixLabel: '前缀',
        scopeTip: '总上下文 = 前缀 + 对话历史（含工具调用与结果）+ 注入消息，是这一轮真正发给模型的量。',
        prefixTip: '前缀 = 系统提示词 + 注入上下文 + 工具 schema。每轮都重发，是固定成本，不含对话历史。前缀这几项按「字符数 ÷ 4」估算（中文会偏低）；「总上下文」那项是 token meter 的实测值。',
        measuredUsage: '模型回报',
        measuredEstimate: '估算',
        meterState: 'tokenMeter 状态',        total: '前缀合计',
        prefixTotal: '前缀合计',
        requestTotal: '整份请求',
        history: '历史',
        scopeHint: '这一页只统计每轮固定的前缀（系统提示词 + 注入上下文 + 工具 schema）与消息注入；历史消息（含工具调用与结果）不在其中，看「完整文本」或右边整份请求的数。',
        scopeUnknown: '整份请求：宿主没有提供 token 计量（这个 DSH 版本没有 tokenMeter）',
        tokens: 'tok',
        estimated: '按 字符数 ÷ 4 估算',
        tabTools: '工具 schema',
        tabSections: '系统提示词分段',
        tabContexts: '上下文块',
        tabRendered: '完整请求',
        requestHint: '按当前会话的 surface 重建：系统提示词 + 工具 schema + 全部消息（含工具调用与结果）。被压缩掉的部分不会出现。重建要回放整条会话，所以点「加载」才生成，单条消息只给摘要。注意单位：列表里的「字」是字符数，不是 token；顶部的 tok 优先用 token meter 的实测值（和顶栏「总上下文」同源），只有拿不到时才退回估算并标注。',
        requestIdle: '尚未生成，避免为大上下文白白重建',
        requestLoad: '加载完整请求',
        requestLoading: '正在重建…',
        requestCount: '{n} 条消息 · {c} · {t}',
        requestActual: '实际',
        requestExpand: '展开全文',
        requestSystem: '系统提示词（前缀）',
        messageHint: '点这一行展开/收起消息正文',
        roleHint: '消息角色：user 用户 / assistant 模型 / tool 工具结果 / system 系统',
        kindsHint: '这条消息里的内容块类型：text 文本、tool-call 工具调用、reasoning 思考、tool-result 工具结果',
        seqHint: '会话事件序号。压缩后序号会跳号，被压缩掉的消息不会出现',
        requestEmpty: '这个会话还没有消息。',
        tabInjections: '注入消息',
        injections: '注入消息',
        injectionsHint: '会话里合成的 user 消息：技能目录、运行时/时间上下文等。它们不在上面的装配里，但每轮都在吃 token。',
        injectionsEmpty: '这个会话还没有消息级注入。',
        notInTotals: '不计入上面的前缀',
        truncated: '已截断',
        search: '搜索名称…',
        all: '全选',
        none: '全部隐藏',
        readonly: '只留只读',
        lean: '精简组合',
        onlyHidden: '仅看已隐藏',
        smart: '按最近调用',
        smartHint: '保留最近 10 轮真正调用过的工具和只读工具，其余隐藏',
        smartNote: '最近 {n} 轮没调用的已隐藏；保留 {m} 个（还能手动勾回来）',
        noUsageYet: '这个会话还没有工具调用记录，先跑一轮再用',
        usageNote: '最近 {n} 轮 · {c} 次调用',
        usageCalls: '最近 10 轮内的调用次数',
        suggestTop: '隐藏最贵 5 (−{x})',
        sortCost: '按成本',
        sortName: '按名称',
        presetNone: '方案…',
        presetName: '新方案名',
        presetSave: '存为方案',
        presetDelete: '删方案',
        presetSaved: '已存方案「{name}」',
        themeRowTitle: '暖纸主题',
        themeRowDesc: '注册成外观里的主题选项：选中才生效，不选与原生配色完全一致',
        themeLight: '暖纸',
        themeDark: '暖褐',
        themeFollow: '跟随系统',
        usageFailed: '读取用量失败',
        apply: '应用改动',
        resetAll: '全部还原',
        pending: '待应用',
        noPending: '没有未应用的改动',
        hiddenTag: '已隐藏',
        editedTag: '已改写',
        mutedTag: '已静音',
        edit: '编辑',
        mute: '静音',
        muteHint: '静音 = 之后的请求不再带这个分段（原文保留，随时可恢复）。只影响本会话后续请求，不改历史。',
        emptyBlock: '空',
        revert: '还原原文',
        saveDraft: '存为草稿',
        cancel: '取消',
        discard: '放弃本次编辑',
        description: '说明',
        schema: '参数 Schema',
        notRestrictable: '由外层作用域注册，无法在这里隐藏',
        noAgent: '这个会话还没有活动中的 agent，先发一条消息再看。',
        hint: '改动只影响之后的请求；历史对话不会变。',
        busy: '应用中…',
        copied: '已复制',
        copy: '复制全文',
        unsupported: '宿主没有提供 web 路由',
        groupHide: '隐藏该组',
        groupShow: '恢复该组',
        saveHint: '工具 schema 通常占了输入的大头，先把不用的隐藏掉。',
        sectionsHint: '点左边一行看全文；改写只对这个会话生效。',
        contextsHint: 'DSH 每轮注入到系统提示词里的动态上下文快照：工作目录、沙箱/审批策略、子代理身份、Web 外壳说明等。它们属于前缀（每轮固定重发），不是对话历史。「空」= 这一轮该块没有正文，不是被裁掉。',
        contextsScope: '属于前缀 · 合计 {n} tok · 对话历史不在此页',
        renderedHint: '这是把分段插值后拼起来的正文，不含工具 schema。',
        retry: '重试',
        count: '可见',
        hiddenCount: '隐藏',
        showAll: '显示全部',
        dragHint: '拖动标题栏移动；点外部或按 Esc 关闭',
        closeInfo: '收起',
      },
      en: {
        title: 'Prompt inspector',
        open: 'Prompt',
        close: 'Close',
        refresh: 'Reload',
        loading: 'Reading this turn’s assembly…',
        empty: '(empty)',
        error: 'Failed to read',
        sections: 'System prompt',
        contexts: 'Context blocks',
        tools: 'Tools',
        hiddenTools: 'hidden',
        totalContext: 'Total context',
        prefixLabel: 'Prefix',
        scopeTip: 'Total context = prefix + conversation history (tool calls and results included) + injected messages. It is what this request actually sends.',
        prefixTip: 'Prefix = system prompt + context blocks + tool schemas. Re-sent every turn; fixed cost, no history.',
        measuredUsage: 'from usage',
        measuredEstimate: 'estimated',
        meterState: 'tokenMeter',        total: 'Prefix total',
        prefixTotal: 'Prefix total',
        requestTotal: 'Whole request',
        history: 'history',
        scopeHint: 'This panel only counts the fixed per-request prefix (system prompt + contexts + tool schemas) and the injected messages. Conversation history — including tool calls and results — is not included; use Full text or read the whole-request number.',
        scopeUnknown: 'Whole request: the host exposes no token meter (this DSH build has none)',
        tokens: 'tok',
        estimated: 'estimated as chars ÷ 4',
        tabTools: 'Tool schemas',
        tabSections: 'System sections',
        tabContexts: 'Context',
        tabRendered: 'Full request',
        requestHint: 'Rebuilt from the session surface: system prompt + tool schemas + every message (tool calls and results included). Compacted ranges are not shown. The replay walks the whole session, so it runs only when you press Load; each message renders an excerpt first. Note the units: the per-row number is characters, and the tok figure comes from the token meter when available, otherwise a CJK-aware estimate is labelled as such.',
        requestIdle: 'Not generated yet — no point rebuilding a huge context up front',
        requestLoad: 'Load full request',
        requestLoading: 'Rebuilding…',
        requestCount: '{n} messages · {c} · {t}',
        requestActual: 'actual',
        requestExpand: 'Show all',
        requestSystem: 'System prompt (prefix)',
        messageHint: 'Click the row to expand or collapse the text',
        roleHint: 'Message role: user / assistant / tool / system',
        kindsHint: 'Content block types in this message: text, tool-call, reasoning, tool-result',
        seqHint: 'Session event sequence. Numbers skip after compaction; compacted messages are not shown',
        requestEmpty: 'This session has no messages yet.',
        tabInjections: 'Injected messages',
        injectionsHint: 'Synthetic user messages: the skill catalog, runtime/time context. They are not part of the assembly above, but they cost tokens every turn.',
        injectionsEmpty: 'No message-level injection in this session yet.',
        injections: 'injects',
        notInTotals: 'not in the prefix above',
        truncated: 'truncated',
        search: 'Search…',
        all: 'Select all',
        none: 'Hide all',
        readonly: 'Read-only only',
        lean: 'Lean set',
        onlyHidden: 'Hidden only',
        smart: 'Recently used',
        smartHint: 'Keep tools actually called in the last 10 turns plus the read-only kit; hide the rest',
        smartNote: 'Hid everything unused in the last {n} turns; kept {m} (re-tick any time)',
        noUsageYet: 'No tool calls recorded in this session yet — run a turn first',
        usageNote: 'last {n} turns · {c} calls',
        usageCalls: 'Calls in the last 10 turns',
        suggestTop: 'Hide priciest 5 (−{x})',
        sortCost: 'By cost',
        sortName: 'By name',
        presetNone: 'Preset…',
        presetName: 'New preset',
        presetSave: 'Save',
        presetDelete: 'Delete',
        presetSaved: 'Saved preset "{name}"',
        themeRowTitle: 'Warm paper theme',
        themeRowDesc: 'Registered as a theme option — applied only when selected',
        themeLight: 'Warm paper',
        themeDark: 'Warm brown',
        themeFollow: 'System',
        usageFailed: 'Usage read failed',
        apply: 'Apply',
        resetAll: 'Reset all',
        pending: 'pending',
        noPending: 'Nothing staged',
        hiddenTag: 'hidden',
        editedTag: 'rewritten',
        mutedTag: 'muted',
        edit: 'Edit',
        mute: 'Mute',
        muteHint: 'Mute = this section is left out of later requests (text kept, reversible). Later requests only; history is untouched.',
        emptyBlock: 'empty',
        revert: 'Revert',
        saveDraft: 'Stage draft',
        cancel: 'Cancel',
        discard: 'Discard',
        description: 'Description',
        schema: 'Parameters',
        notRestrictable: 'Registered in an outer scope; cannot be hidden here',
        noAgent: 'No live agent for this session yet — send a message first.',
        hint: 'Changes affect later requests only; history stays untouched.',
        busy: 'Applying…',
        copied: 'Copied',
        copy: 'Copy text',
        unsupported: 'Host route unavailable',
        groupHide: 'Hide group',
        groupShow: 'Restore group',
        saveHint: 'Tool schemas are usually the bulk of the input. Hide what you do not use.',
        sectionsHint: 'Pick a row on the left to read it; rewrites apply to this session only.',
        contextsHint: 'Dynamic context blocks DSH injects into the system prompt each turn: working directory, sandbox/approval policy, subagent identity, web-shell notes. They belong to the prefix (re-sent every turn), not to the conversation history. Empty = no text this turn, nothing trimmed.',
        contextsScope: 'Prefix · {n} tok total · history is not shown here',
        renderedHint: 'Sections after interpolation, without tool schemas.',
        retry: 'Retry',
        count: 'visible',
        hiddenCount: 'hidden',
        showAll: 'Show all',
        dragHint: 'Drag the header to move; click outside or press Esc to close',
        closeInfo: 'Collapse',
      },
    }

    let translate = null

    function t(key) {
      if (translate) {
        try {
          const value = translate(key)
          if (typeof value === 'string' && value !== key) return value
        } catch {
          /* fall through */
        }
      }
      const lang = ((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
      return DICT[lang][key] || DICT.en[key] || key
    }

    // ------------------------------------------------------------------ store

    let snap = {
      open: false,
      sessionId: null,
      data: null,
      loading: false,
      busy: false,
      error: null,
      notice: null,
      tab: 'tools',
      qTools: '',
      qSections: '',
      selSection: null,
      editing: false,
      editText: '',
      draft: {},
      hidden: {},
      infoTool: null,
      infoAt: null,
      infoPos: null,
      onlyHidden: false,
      expanded: {},
      usage: null,
      usageLoading: false,
      sort: 'cost',
      presets: readPresets(),
      presetName: '',
      presetPick: '',
    }
    const listeners = new Set()

    function getSnap() {
      return snap
    }

    function set(patch) {
      snap = Object.assign({}, snap, patch)
      listeners.forEach((fn) => fn())
    }

    function subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    }

    function useStore() {
      return useSyncExternalStore(subscribe, getSnap, getSnap)
    }

    function fmt(n) {
      if (!n) return '0'
      if (n < 1000) return String(n)
      return (n / 1000).toFixed(1) + 'k'
    }

    async function api(path, options) {
      const opts = options || {}
      const headers = Object.assign({ 'x-warm-paper': '1' }, opts.headers || {})
      const response = await fetch('/warm-paper' + path, Object.assign({
        credentials: 'same-origin',
        cache: 'no-store',
      }, opts, { headers }))
      const raw = await response.text()
      let body = null
      try {
        body = raw ? JSON.parse(raw) : null
      } catch {
        body = { error: raw }
      }
      if (!response.ok) {
        const error = new Error((body && body.error) || 'HTTP ' + response.status)
        error.known = body && body.known
        throw error
      }
      return body
    }

    function hiddenMapOf(data) {
      const out = {}
      for (const name of (data && data.hidden) || []) out[name] = true
      return out
    }

    function seed(data, extra) {
      return Object.assign({
        data,
        hidden: hiddenMapOf(data),
        draft: {},
        editing: false,
        notice: null,
      }, extra || {})
    }

    async function load(sessionId) {
      if (!sessionId) return
      set({ loading: true, error: null, notice: null })
      try {
        const data = await api('/snapshot?session=' + encodeURIComponent(sessionId))
        set(seed(data, { loading: false, sessionId, selSection: (data.sections[0] || {}).name || null }))
      } catch (err) {
        set({ loading: false, error: String((err && err.message) || err), data: null })
      }
    }

    function pendingOf(state) {
      const data = state.data
      if (!data) return { hide: [], restore: [], edits: [], tokens: 0, any: false }
      const applied = hiddenMapOf(data)
      const hide = []
      const restore = []
      let tokens = 0
      const byName = new Map((data.tools || []).map((row) => [row.name, row]))
      for (const name of Object.keys(state.hidden)) {
        if (!applied[name]) {
          hide.push(name)
          tokens += (byName.get(name) || {}).tokens || 0
        }
      }
      for (const name of Object.keys(applied)) {
        if (!state.hidden[name]) restore.push(name)
      }
      const edits = Object.keys(state.draft)
      return { hide, restore, edits, tokens, any: hide.length + restore.length + edits.length > 0 }
    }

    async function apply() {
      const current = snap
      if (!current.data || !current.sessionId) return
      set({ busy: true, error: null, notice: null })
      try {
        const pending = pendingOf(current)
        const data = await api('/apply', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            sessionId: current.sessionId,
            edits: Object.keys(current.draft).map((name) => ({ name, text: current.draft[name] })),
            // Deltas, not the whole set: another tab may have staged its own
            // changes against the same session in the meantime.
            hide: pending.hide,
            restore: pending.restore,
          }),
        })
        const problems = []
        if (data.errors && data.errors.length) problems.push(...data.errors)
        if (data.skippedTools && data.skippedTools.length) {
          problems.push(t('notRestrictable') + ': ' + data.skippedTools.join(', '))
        }
        set(seed(data, { busy: false, notice: problems.length ? problems.join('; ') : null }))
      } catch (err) {
        set({ busy: false, error: String((err && err.message) || err) })
      }
    }

    async function resetAll() {
      const current = snap
      if (!current.sessionId) return
      set({ busy: true, error: null, notice: null })
      try {
        const data = await api('/reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: current.sessionId }),
        })
        set(seed(data, { busy: false }))
      } catch (err) {
        set({ busy: false, error: String((err && err.message) || err) })
      }
    }

    function toggleTool(name) {
      const hidden = Object.assign({}, snap.hidden)
      if (hidden[name]) delete hidden[name]
      else hidden[name] = true
      set({ hidden })
    }

    function setManyHidden(names, hide) {
      const hidden = Object.assign({}, snap.hidden)
      for (const name of names) {
        if (hide) hidden[name] = true
        else delete hidden[name]
      }
      set({ hidden })
    }

    // ---- theme / usage / presets (client-local prefs live in localStorage) ----

    function readPresets() {
      try {
        const raw = readPref('presets')
        const list = raw ? JSON.parse(raw) : []
        return Array.isArray(list)
          ? list.filter((item) => item && typeof item.name === 'string' && Array.isArray(item.keep))
          : []
      } catch (err) {
        return []
      }
    }

    function writePresets(list) {
      writePref('presets', JSON.stringify(list))
    }

    async function loadUsage(sessionId) {
      if (!sessionId) return
      set({ usageLoading: true })
      try {
        const usage = await api('/usage?session=' + encodeURIComponent(sessionId) + '&turns=10')
        set({ usage, usageLoading: false })
      } catch (err) {
        set({ usageLoading: false, notice: t('usageFailed') + ': ' + String((err && err.message) || err) })
      }
    }

    /** Keep what the model actually called in the window plus the read-only kit. */
    function applySmart() {
      const s = snap
      if (!s.data) return
      const usage = s.usage
      if (!usage || !usage.totalCalls) {
        set({ notice: t('noUsageYet') })
        return
      }
      const hidden = {}
      let kept = 0
      const readonlyKit = (s.data.kits && s.data.kits.readonly) || []
      for (const row of s.data.tools) {
        if (!row.restrictable) continue
        const used = usage.tools && usage.tools[row.name]
        if ((used && used.calls > 0) || readonlyKit.indexOf(row.name) >= 0) {
          kept++
          continue
        }
        hidden[row.name] = true
      }
      set({
        hidden,
        notice: t('smartNote').replace('{n}', String(usage.turns)).replace('{m}', String(kept)),
      })
    }

    function suggestTop(count) {
      const s = snap
      if (!s.data) return
      const candidates = s.data.tools
        .filter((row) => row.restrictable && !s.hidden[row.name])
        .sort((a, b) => b.tokens - a.tokens)
        .slice(0, count)
      if (!candidates.length) return
      const hidden = Object.assign({}, s.hidden)
      for (const row of candidates) hidden[row.name] = true
      set({ hidden })
    }

    function savePreset() {
      const s = snap
      const name = (s.presetName || '').trim()
      if (!name || !s.data) return
      const keep = s.data.tools.filter((row) => !s.hidden[row.name]).map((row) => row.name)
      const presets = s.presets.filter((item) => item.name !== name).concat([{ name, keep }])
      writePresets(presets)
      set({ presets, presetName: '', presetPick: name, notice: t('presetSaved').replace('{name}', name) })
    }

    function applyPreset(name) {
      const s = snap
      const preset = s.presets.find((item) => item.name === name)
      if (!preset || !s.data) return
      const keep = new Set(preset.keep)
      const hidden = {}
      for (const row of s.data.tools) {
        if (!row.restrictable) continue
        if (!keep.has(row.name)) hidden[row.name] = true
      }
      set({ hidden, presetPick: name })
    }

    function deletePreset(name) {
      const s = snap
      const presets = s.presets.filter((item) => item.name !== name)
      writePresets(presets)
      set({ presets, presetPick: '', notice: null })
    }
    function stageEdit(name, text) {
      const draft = Object.assign({}, snap.draft)
      if (text === null) delete draft[name]
      else draft[name] = text
      set({ draft, editing: false })
    }

    // ------------------------------------------------------------------- CSS

    const CSS = String.raw`
/*CSS-BEGIN*/
.pi-root {
  --pi-text: var(--dsw-alias-label-primary, #1f2328);
  --pi-dim: var(--dsw-alias-label-secondary, #6b7280);
  --pi-faint: var(--dsw-alias-label-tertiary, #9ca3af);
  --pi-line: var(--dsw-alias-border-l1, #e6e8eb);
  --pi-line-2: var(--dsw-alias-border-l2, #d4d8dd);
  --pi-bg: var(--dsw-alias-bg-base, #ffffff);
  --pi-panel: var(--dsw-alias-bg-layer-1, #fbfbfc);
  --pi-sub: var(--dsw-alias-bg-layer-2, #f3f4f6);
  --pi-brand: var(--dsw-alias-brand-primary, #2f6bdb);
  --pi-brand-soft: var(--dsw-alias-brand-secondary, rgba(47,107,219,.10));
  --pi-warn: var(--dsw-alias-state-warn-primary, #a4620b);
  --pi-err: var(--dsw-alias-state-error-primary, #b3261e);
  --pi-ok: var(--dsw-alias-state-success-primary, #227a4d);
  color: var(--pi-text);
  font-size: 13px;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
}
.pi-overlay { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; }
.pi-scrim { position: absolute; inset: 0; background: rgba(0,0,0,.22); pointer-events: auto; }
.pi-panel {
  position: absolute; top: 0; right: 0; bottom: 0;
  width: min(920px, 96vw);
  display: flex; flex-direction: column;
  background: var(--pi-bg);
  border-left: 1px solid var(--pi-line-2);
  box-shadow: -24px 0 60px rgba(0,0,0,.18);
  pointer-events: auto;
  overflow: hidden;
}
.pi-panel:focus { outline: none; }
.pi-head {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 18px; flex: 0 0 auto;
  border-bottom: 1px solid var(--pi-line);
  background: var(--pi-panel);
}
.pi-title { font-size: 15px; font-weight: 650; letter-spacing: -.01em; }
.pi-tag {
  font-size: 11px; padding: 2px 8px; border-radius: 999px;
  border: 1px solid var(--pi-line); background: var(--pi-sub); color: var(--pi-dim);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pi-spacer { flex: 1 1 auto; }
.pi-icon {
  width: 28px; height: 28px; padding: 0; border-radius: 8px;
  border: 1px solid var(--pi-line); background: transparent; color: var(--pi-dim);
  cursor: pointer; font-size: 14px; line-height: 1;
}
.pi-icon:hover { color: var(--pi-brand); border-color: var(--pi-brand); }
.pi-sum {
  display: flex; align-items: flex-end; gap: 22px;
  padding: 14px 18px 12px; border-bottom: 1px solid var(--pi-line);
  background: var(--pi-bg); flex: 0 0 auto; flex-wrap: wrap;
}
.pi-stat { display: flex; flex-direction: column; gap: 2px; min-width: 78px; }
.pi-stat .k { font-size: 11px; color: var(--pi-dim); letter-spacing: .02em; }
.pi-stat .v { font-size: 20px; font-weight: 650; letter-spacing: -.02em; line-height: 1.15; }
.pi-stat .u { font-size: 10.5px; color: var(--pi-faint); }
.pi-stat.is-total .v { color: var(--pi-brand); }
.pi-barwrap { flex: 1 1 220px; min-width: 180px; display: flex; flex-direction: column; gap: 6px; }
.pi-bar { display: flex; height: 8px; border-radius: 999px; overflow: hidden; background: var(--pi-sub); }
.pi-bar i { display: block; height: 100%; }
.pi-legend { display: flex; gap: 12px; font-size: 10.5px; color: var(--pi-dim); flex-wrap: wrap; }
.pi-legend b { font-weight: 600; color: var(--pi-text); }
.pi-dot { display: inline-block; width: 7px; height: 7px; border-radius: 2px; margin-right: 4px; vertical-align: 1px; }
.pi-tabs { display: flex; gap: 2px; padding: 0 12px; border-bottom: 1px solid var(--pi-line); flex: 0 0 auto; background: var(--pi-panel); }
.pi-tab {
  border: none; background: transparent; cursor: pointer;
  padding: 10px 12px; font: inherit; font-size: 12.5px; color: var(--pi-dim);
  border-bottom: 2px solid transparent; margin-bottom: -1px;
}
.pi-tab:hover { color: var(--pi-text); }
.pi-tab.on { color: var(--pi-brand); border-bottom-color: var(--pi-brand); font-weight: 600; }
.pi-tab .n { margin-left: 6px; font-size: 10.5px; color: var(--pi-faint); }
.pi-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.pi-toolbar {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 10px 18px; border-bottom: 1px solid var(--pi-line);
  background: var(--pi-bg); flex: 0 0 auto;
}
.pi-search {
  flex: 1 1 190px; min-width: 150px; height: 30px; padding: 0 11px;
  border-radius: 9px; border: 1px solid var(--pi-line-2); background: var(--pi-sub);
  color: inherit; font: inherit; font-size: 12.5px; outline: none;
}
.pi-search:focus { border-color: var(--pi-brand); background: var(--pi-bg); }
.pi-chip {
  height: 26px; padding: 0 10px; border-radius: 999px;
  border: 1px solid var(--pi-line); background: transparent; color: var(--pi-dim);
  font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap;
}
.pi-chip:hover { color: var(--pi-brand); border-color: var(--pi-brand); background: var(--pi-brand-soft); }
.pi-chip.on { color: var(--pi-brand); border-color: var(--pi-brand); background: var(--pi-brand-soft); }
.pi-count { font-size: 11.5px; color: var(--pi-dim); margin-left: auto; white-space: nowrap; }
.pi-row2 {
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
  padding: 8px 18px; border-bottom: 1px solid var(--pi-line);
  background: var(--pi-panel); flex: 0 0 auto;
}
.pi-mini {
  height: 26px; padding: 0 9px; border-radius: 7px;
  border: 1px solid var(--pi-line); background: transparent; color: var(--pi-dim);
  font: inherit; font-size: 11.5px; cursor: pointer; white-space: nowrap;
}
.pi-mini:hover { color: var(--pi-brand); border-color: var(--pi-brand); background: var(--pi-brand-soft); }
.pi-mini.on { color: var(--pi-brand); border-color: var(--pi-brand); background: var(--pi-brand-soft); }
.pi-mini:disabled { opacity: .5; cursor: not-allowed; }
.pi-sel, .pi-txt {
  height: 26px; border-radius: 7px; border: 1px solid var(--pi-line-2);
  background: var(--pi-bg); color: inherit; font: inherit; font-size: 11.5px; padding: 0 7px;
}
.pi-txt { width: 98px; }
.pi-sep { width: 1px; height: 18px; background: var(--pi-line); margin: 0 3px; }
.pi-use { font-size: 10.5px; color: var(--pi-faint); white-space: nowrap; }
.pi-use.on { color: var(--pi-ok); }
.pi-count b { color: var(--pi-text); font-weight: 600; }
.pi-scroll { flex: 1 1 auto; overflow: auto; padding: 4px 0 10px; }
.pi-group { padding: 2px 18px 10px; }
.pi-group-head {
  display: flex; align-items: center; gap: 8px; padding: 12px 0 6px;
  font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--pi-dim);
}
.pi-group-head .sum { color: var(--pi-faint); letter-spacing: 0; text-transform: none; font-size: 11px; }
.pi-group-head .gbtn {
  margin-left: 2px; border: none; background: transparent; color: var(--pi-faint);
  font: inherit; font-size: 11px; cursor: pointer; text-decoration: underline dotted;
}
.pi-group-head .gbtn:hover { color: var(--pi-brand); }
.pi-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 1px 12px;
  border: 1px solid var(--pi-line); border-radius: 10px; padding: 7px 9px;
  background: var(--pi-panel);
}
.pi-tool {
  display: flex; align-items: center; gap: 7px;
  padding: 4px 6px; border-radius: 7px; font-size: 12.5px;
}
.pi-tool:hover { background: var(--pi-sub); }
.pi-tool input { margin: 0; accent-color: var(--pi-brand); cursor: pointer; }
.pi-tool .nm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pi-tool.hid .nm { text-decoration: line-through; color: var(--pi-dim); }
.pi-tool.locked { opacity: .55; }
.pi-tool .tok { font-size: 11px; color: var(--pi-dim); flex: none; width: 42px; text-align: right; }
.pi-tool .tok.heavy { color: var(--pi-warn); font-weight: 600; }
.pi-tool.hid .tok { color: var(--pi-faint); }
.pi-tool .bar { width: 56px; height: 5px; border-radius: 3px; background: var(--pi-line); flex: none; overflow: hidden; }
.pi-tool .bar i { display: block; height: 100%; border-radius: 3px; background: var(--pi-line-2); }
.pi-tool .bar i.hot { background: var(--pi-warn); }
.pi-i {
  width: 19px; height: 19px; flex: none; border-radius: 50%;
  border: 1px solid var(--pi-line); background: transparent; color: var(--pi-faint);
  font: inherit; font-size: 11px; line-height: 1; cursor: pointer; padding: 0;
}
.pi-i:hover { color: var(--pi-brand); border-color: var(--pi-brand); background: var(--pi-brand-soft); }
.pi-tool.on { background: var(--pi-brand-soft); }
.pi-split { display: flex; flex: 1 1 auto; min-height: 0; }
.pi-list { width: 330px; flex: none; overflow: auto; border-right: 1px solid var(--pi-line); padding: 8px; }
.pi-row {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 9px; border-radius: 8px; cursor: pointer;
}
.pi-row:hover { background: var(--pi-sub); }
.pi-row.on { background: var(--pi-brand-soft); }
.pi-row .ord { font-size: 10px; color: var(--pi-faint); width: 34px; flex: none; text-align: right; }
.pi-row .nm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pi-row .tok { margin-left: auto; font-size: 11px; color: var(--pi-dim); flex: none; }
.pi-row .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pi-warn); flex: none; }
.pi-detail { flex: 1 1 auto; overflow: auto; padding: 16px 20px 20px; }
.pi-detail-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.pi-detail-head .nm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13.5px; font-weight: 600; }
.pi-badge {
  font-size: 10px; padding: 1px 7px; border-radius: 999px;
  border: 1px solid var(--pi-line); color: var(--pi-dim); white-space: nowrap;
}
.pi-badge.warn { color: var(--pi-warn); border-color: var(--pi-warn); }
.pi-badge.brand { color: var(--pi-brand); border-color: var(--pi-brand); }
.pi-pre {
  margin: 0; white-space: pre-wrap; word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px; line-height: 1.65; color: var(--pi-text);
  background: var(--pi-sub); border: 1px solid var(--pi-line);
  border-radius: 10px; padding: 12px 14px; max-height: 52vh; overflow: auto;
}
.pi-ta {
  width: 100%; min-height: 240px; resize: vertical; box-sizing: border-box;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px; line-height: 1.65; color: var(--pi-text);
  background: var(--pi-sub); border: 1px solid var(--pi-line-2);
  border-radius: 10px; padding: 12px 14px;
}
.pi-ta:focus { outline: none; border-color: var(--pi-brand); background: var(--pi-bg); }
.pi-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.pi-btn {
  height: 30px; padding: 0 12px; border-radius: 8px;
  border: 1px solid var(--pi-line-2); background: transparent; color: var(--pi-text);
  font: inherit; font-size: 12.5px; cursor: pointer; white-space: nowrap;
}
.pi-btn:hover { border-color: var(--pi-brand); color: var(--pi-brand); }
.pi-btn.pri { background: var(--pi-brand); border-color: var(--pi-brand); color: #fff; }
.pi-btn.pri:hover { filter: brightness(1.06); color: #fff; }
.pi-btn.danger:hover { border-color: var(--pi-err); color: var(--pi-err); }
.pi-btn:disabled { opacity: .45; cursor: not-allowed; }
.pi-foot {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 10px 18px; border-top: 1px solid var(--pi-line); background: var(--pi-panel);
  flex: 0 0 auto;
}
.pi-note { font-size: 11.5px; color: var(--pi-dim); }
.pi-note.warn { color: var(--pi-warn); }
.pi-tipwrap { position: relative; display: inline-flex; vertical-align: middle; margin-left: 5px; }
.pi-bubble { position: absolute; left: 0; top: calc(100% + 6px); width: 300px; padding: 10px 12px; white-space: pre-line;
  background: var(--pi-panel); border: 1px solid var(--pi-line); border-radius: 10px;
  box-shadow: 0 10px 24px rgba(0, 0, 0, .16); font-size: 11.5px; line-height: 1.55; font-weight: 400;
  color: var(--pi-ink); z-index: 30; text-align: left; }
.pi-bubble.flip { left: auto; right: 0; }
.pi-i.sm { width: 16px; height: 16px; min-width: 16px; font-size: 10px; line-height: 14px; }
.pi-drag { cursor: move; user-select: none; touch-action: none; }
.pi-drag-grip { color: var(--pi-dim); font-size: 11px; margin-right: 2px; }
.pi-pop { position: fixed; max-height: 70vh; overflow: auto; background: var(--pi-panel);
  border: 1px solid var(--pi-line); border-radius: 12px; box-shadow: 0 16px 40px rgba(0, 0, 0, .22);
  padding: 12px 14px; z-index: 61; }
.pi-scope { margin-top: 6px; font-variant-numeric: tabular-nums; }
.pi-scope-sub { opacity: .72; margin-top: 2px; line-height: 1.45; }
.pi-empty { padding: 30px 20px; color: var(--pi-dim); font-size: 13px; line-height: 1.9; }
.pi-empty b { display: block; color: var(--pi-text); font-weight: 600; margin-bottom: 4px; }
.pi-info {
  border-top: 1px solid var(--pi-line); background: var(--pi-panel);
  padding: 12px 18px; max-height: 30%; overflow: auto; flex: 0 0 auto;
}
.pi-info-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.pi-info-head .nm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 600; }
.pi-desc { font-size: 12.5px; color: var(--pi-dim); line-height: 1.7; margin-bottom: 8px; white-space: pre-wrap; }
.pi-trigger {
  display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px;
  border: 1px solid var(--pi-line, var(--dsw-alias-border-l1, #e6e8eb)); border-radius: 999px;
  background: transparent; color: var(--pi-dim, var(--dsw-alias-label-secondary, #6b7280));
  font: inherit; font-size: 12px; cursor: pointer; line-height: 1;
}
.pi-trigger:hover { color: var(--pi-brand, var(--dsw-alias-brand-primary, #2f6bdb)); border-color: var(--pi-brand, var(--dsw-alias-brand-primary, #2f6bdb)); }
.pi-trigger.on { color: var(--pi-brand, var(--dsw-alias-brand-primary, #2f6bdb)); border-color: var(--pi-brand, var(--dsw-alias-brand-primary, #2f6bdb)); background: rgba(47,107,219,.08); }
/*CSS-END*/
`

    function useStyles() {
      useEffect(() => {
        if (typeof document === 'undefined') return undefined
        if (document.getElementById('wp-style')) return undefined
        const el = document.createElement('style')
        el.id = 'wp-style'
        el.textContent = CSS
        document.head.appendChild(el)
        return () => {
          const node = document.getElementById('wp-style')
          if (node) node.remove()
        }
      }, [])
    }

    // -------------------------------------------------------------- utilities

    function groupTools(tools, sort, order) {
      const map = new Map()
      for (const row of tools) {
        const key = row.family || '其他'
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(row)
      }
      const out = []
      for (const key of order || []) {
        const list = map.get(key)
        if (!list) continue
        list.sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name))
        out.push({ key, list, tokens: list.reduce((sum, row) => sum + row.tokens, 0) })
        map.delete(key)
      }
      for (const [key, list] of map) out.push({ key, list, tokens: list.reduce((s, r) => s + r.tokens, 0) })
      return out
    }

    function Tok(props) {
      return h('span', { className: props.className || 'tok' }, fmt(props.value) + ' ' + t('tokens'))
    }

    function Tip(props) {
      const [open, setOpen] = useState(false)
      const [flip, setFlip] = useState(false)
      const wrapRef = useRef(null)
      const entryRef = useRef(null)
      useEffect(() => {
        const entry = () => setOpen(false)
        entryRef.current = entry
        overlayClosers.add(entry)
        return () => { overlayClosers.delete(entry) }
      }, [])
      const toggle = (event) => {
        event.stopPropagation()
        if (!open) {
          closeOtherOverlays(entryRef.current)
          if (wrapRef.current && typeof window !== 'undefined') {
            const rect = wrapRef.current.getBoundingClientRect()
            setFlip(rect.left + 310 > window.innerWidth - 16)
          }
        }
        setOpen(!open)
      }
      return h('span', { className: 'pi-tipwrap', ref: wrapRef },
        h('button', {
          className: 'pi-i sm',
          type: 'button',
          title: props.text,
          'aria-label': props.text,
          onClick: toggle,
        }, 'i'),
        open ? h('span', { className: 'pi-bubble' + (flip ? ' flip' : ''), role: 'tooltip' }, props.text) : null,
      )
    }

    function Stat(props) {
      return h('div', { className: 'pi-stat' + (props.total ? ' is-total' : '') },
        h('span', { className: 'k' }, props.label, props.tip ? h(Tip, { text: props.tip }) : null),
        h('span', { className: 'v' }, fmt(props.value)),
        h('span', { className: 'u' }, props.note || t('tokens')),
      )
    }

    // ------------------------------------------------------------- components

    function Summary(props) {
      const data = props.data
      const totals = data.totals || {}
      const tools = totals.tools || 0
      const hidden = totals.toolsHidden || 0
      const sections = totals.sections || 0
      const contexts = totals.contexts || 0
      const all = totals.all || (tools + sections + contexts)
      const pct = (n) => (all > 0 ? Math.max(0, Math.min(100, (n / all) * 100)) : 0)
      const seg = (n, color) => h('i', { style: { width: pct(n) + '%', background: color } })
      const req = totals.request
      const win = totals.contextWindow || 0
      // 口径一行说清：前缀 + 历史 + 注入 = 总上下文
      const formula = req == null ? t('scopeTip') : t('scopeTip') + '\n'
        + t('prefixLabel') + ' ' + fmt(all) + ' + ' + t('history') + ' ' + fmt(totals.history || 0)
        + ' + ' + t('injections') + ' ' + fmt(totals.injections || 0) + ' = ' + fmt(req)
      return h('div', { className: 'pi-sum' },
        req != null
          ? h(Stat, {
            label: t('totalContext'), value: req, total: true, tip: formula,
            note: (win ? Math.round((req / win) * 100) + '% / ' + fmt(win) : t('tokens'))
              + ' · ' + (totals.measuredFrom === 'usage' ? t('measuredUsage') : t('measuredEstimate')),
          })
          : null,
        h(Stat, { label: t('prefixLabel'), value: all, tip: t('prefixTip') }),
        h(Stat, { label: t('sections'), value: sections }),
        h(Stat, { label: t('contexts'), value: contexts }),
        h(Stat, { label: t('tools'), value: tools, note: hidden ? '−' + fmt(hidden) + ' ' + t('tokens') : t('tokens') }),
        h('div', { className: 'pi-barwrap' },
          h('div', { className: 'pi-bar' },
            seg(sections, 'var(--pi-brand)'),
            seg(contexts, 'var(--pi-ok)'),
            seg(tools, 'var(--pi-warn)'),
            seg(hidden, 'var(--pi-line-2)'),
          ),
          h('div', { className: 'pi-legend' },
            h('span', null, h('i', { className: 'pi-dot', style: { background: 'var(--pi-brand)' } }), t('sections'), ' ', h('b', null, fmt(sections))),
            h('span', null, h('i', { className: 'pi-dot', style: { background: 'var(--pi-ok)' } }), t('contexts'), ' ', h('b', null, fmt(contexts))),
            h('span', null, h('i', { className: 'pi-dot', style: { background: 'var(--pi-warn)' } }), t('tools'), ' ', h('b', null, fmt(tools))),
            hidden ? h('span', null, h('i', { className: 'pi-dot', style: { background: 'var(--pi-line-2)' } }), t('hiddenTools'), ' ', h('b', null, '−' + fmt(hidden))) : null,
          ),
          (totals.injections || 0) > 0
            ? h('div', { className: 'pi-note' }, t('tabInjections') + ' ' + fmt(totals.injections) + ' ' + t('tokens') + ' · ' + t('notInTotals'))
            : null,
          req == null
            ? h('div', { className: 'pi-note' },
              t('scopeUnknown') + ' · ' + t('meterState') + ' ' + ((data.diagnostics && data.diagnostics.meter) || '?'))
            : null,
        ),
      )
    }

    function ToolRow(props) {
      const s = useStore()
      const row = props.row
      const hidden = !!s.hidden[row.name]
      const pending = hidden !== !!s.data.hidden.includes(row.name)
      const use = s.usage && s.usage.tools ? s.usage.tools[row.name] : null
      return h('div', {
        className: 'pi-tool' + (hidden ? ' hid' : '') + (row.restrictable ? '' : ' locked') + (s.infoTool === row.name ? ' on' : ''),
      },
        h('input', {
          type: 'checkbox',
          checked: !hidden,
          disabled: !row.restrictable,
          title: row.restrictable ? (hidden ? t('hiddenTag') : t('count')) : t('notRestrictable'),
          onChange: () => toggleTool(row.name),
        }),
        h('span', { className: 'nm', title: row.name }, row.name),
        use && use.calls > 0 ? h('span', { className: 'pi-use on', title: t('usageCalls') }, '×' + use.calls) : null,
        pending ? h('span', { className: 'pi-badge brand' }, t('pending')) : null,
        row.restrictable ? null : h('span', { className: 'pi-badge' }, '🔒'),
        h('span', { className: 'bar' },
          h('i', {
            className: row.tokens >= 400 ? 'hot' : '',
            style: { width: Math.max(3, Math.min(100, (row.tokens / (props.max || 1)) * 100)) + '%' },
          }),
        ),
        h('span', { className: 'tok' + (row.tokens >= 400 ? ' heavy' : '') }, fmt(row.tokens)),
        h('button', {
          className: 'pi-i',
          title: t('description'),
          onClick: (event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            set({
              infoTool: s.infoTool === row.name ? null : row.name,
              infoAt: { x: rect.left, y: rect.bottom + 8 },
            })
          },
        }, 'i'),
      )
    }

    function ToolsTab() {
      const s = useStore()
      const data = s.data
      useEffect(() => {
        if (!s.usage && !s.usageLoading && s.sessionId) loadUsage(s.sessionId)
      }, [s.sessionId])
      const q = s.qTools.trim().toLowerCase()
      const { groups, scoped } = useMemo(() => {
        const rows = (data.tools || []).filter(
          (row) => (!q || row.name.toLowerCase().includes(q)) && (!s.onlyHidden || s.hidden[row.name]),
        )
        return {
          groups: groupTools(rows, s.sort, data.familyOrder),
          scoped: rows.filter((row) => row.restrictable).map((row) => row.name),
        }
      }, [data.tools, data.familyOrder, q, s.onlyHidden, s.hidden, s.sort])
      const visible = (data.tools || []).filter((row) => !s.hidden[row.name])
      const hiddenRows = (data.tools || []).filter((row) => s.hidden[row.name])
      const hiddenTokens = hiddenRows.reduce((sum, row) => sum + row.tokens, 0)
      const info = s.infoTool ? (data.tools || []).find((row) => row.name === s.infoTool) : null

      const maxTok = (data.tools || []).reduce((m, row) => Math.max(m, row.tokens), 1)
      const top5 = (data.tools || [])
        .filter((row) => row.restrictable && !s.hidden[row.name])
        .sort((a, b) => b.tokens - a.tokens)
        .slice(0, 5)
      const top5Tokens = top5.reduce((sum, row) => sum + row.tokens, 0)
      // Bulk actions apply to what the search / filter currently shows, so
      // “全部隐藏” after typing `ego` cannot wipe the rest of the list.
      const pick = (keep) => {
        const hidden = Object.assign({}, s.hidden)
        for (const name of scoped) {
          if (keep.indexOf(name) >= 0) delete hidden[name]
          else hidden[name] = true
        }
        set({ hidden })
      }

      return h('div', { className: 'pi-body' },
        h('div', { className: 'pi-toolbar' },
          h('input', {
            className: 'pi-search',
            'aria-label': t('search'),
            placeholder: t('search'),
            value: s.qTools,
            onChange: (event) => set({ qTools: event.target.value }),
          }),
          h('button', { className: 'pi-chip', onClick: () => pick(scoped) }, t('all')),
          h('button', { className: 'pi-chip', onClick: () => pick([]) }, t('none')),
          h('button', { className: 'pi-chip', onClick: () => pick((data.kits && data.kits.readonly) || []) }, t('readonly')),
          h('button', { className: 'pi-chip', onClick: () => pick((data.kits && data.kits.lean) || []) }, t('lean')),
          h('button', {
            className: 'pi-chip' + (s.onlyHidden ? ' on' : ''),
            onClick: () => set({ onlyHidden: !s.onlyHidden }),
          }, t('onlyHidden')),
          h('span', { className: 'pi-count' },
            t('count'), ' ', h('b', null, visible.length + '/' + (data.tools || []).length),
            hiddenRows.length ? h('span', null, ' · ', t('hiddenCount'), ' ', h('b', null, String(hiddenRows.length)), ' −' + fmt(hiddenTokens)) : null,
          ),
        ),
        h('div', { className: 'pi-row2' },
          h('button', { className: 'pi-mini', onClick: applySmart, title: t('smartHint') },
            s.usageLoading ? t('loading') : t('smart')),
          s.usage && s.usage.totalCalls
            ? h('span', { className: 'pi-use' }, t('usageNote').replace('{n}', String(s.usage.turns)).replace('{c}', String(s.usage.totalCalls)))
            : null,
          h('button', { className: 'pi-mini', onClick: () => suggestTop(5), disabled: !top5.length },
            t('suggestTop').replace('{x}', fmt(top5Tokens))),
          h('span', { className: 'pi-sep' }),
          h('button', { className: 'pi-mini' + (s.sort === 'cost' ? ' on' : ''), onClick: () => set({ sort: 'cost' }) }, t('sortCost')),
          h('button', { className: 'pi-mini' + (s.sort === 'name' ? ' on' : ''), onClick: () => set({ sort: 'name' }) }, t('sortName')),
          h('span', { className: 'pi-sep' }),
          h('select', {
            className: 'pi-sel',
            value: s.presetPick,
            onChange: (event) => {
              const value = event.target.value
              set({ presetPick: value })
              if (value) applyPreset(value)
            },
          },
            h('option', { value: '' }, t('presetNone')),
            s.presets.map((preset) => h('option', { key: preset.name, value: preset.name }, preset.name)),
          ),
          h('input', {
            className: 'pi-txt',
            placeholder: t('presetName'),
            value: s.presetName,
            onChange: (event) => set({ presetName: event.target.value }),
          }),
          h('button', { className: 'pi-mini', onClick: savePreset, disabled: !(s.presetName || '').trim() }, t('presetSave')),
          s.presetPick ? h('button', { className: 'pi-mini', onClick: () => deletePreset(s.presetPick) }, t('presetDelete')) : null,
        ),        h('div', { className: 'pi-scroll' },
          groups.length === 0
            ? h('div', { className: 'pi-empty' }, t('empty'))
            : groups.map((group) => {
              const allHidden = group.list.every((row) => s.hidden[row.name] || !row.restrictable)
              return h('div', { className: 'pi-group', key: group.key },
                h('div', { className: 'pi-group-head' },
                  h('span', null, group.key),
                  h('span', { className: 'sum' }, group.list.length + ' · ' + fmt(group.tokens) + ' ' + t('tokens')),
                  h('button', {
                    className: 'gbtn',
                    onClick: () => {
                      const target = group.list.filter((row) => row.restrictable).map((row) => row.name)
                      setManyHidden(target, !allHidden)
                    },
                  }, allHidden ? t('groupShow') : t('groupHide')),
                ),
                h('div', { className: 'pi-grid' }, group.list.map((row) => h(ToolRow, { key: row.name, row, max: maxTok }))),
              )
            }),
        ),
        info ? h(ToolPop, { info, at: s.infoAt, pos: s.infoPos, onClose: () => set({ infoTool: null }), onMove: (next) => set({ infoPos: next }) }) : null,
      )
    }

    // 工具详情浮层：无遮罩、可拖动。遮罩会挡住网格与底部按钮，用户点外面就该关掉。
    function ToolPop(props) {
      const { info, at, pos, onClose, onMove } = props
      const popRef = useRef(null)
      const dragRef = useRef(null)

      const entryRef = useRef(null)
      useEffect(() => {
        const entry = () => onClose()
        entryRef.current = entry
        overlayClosers.add(entry)
        closeOtherOverlays(entry)
        return () => { overlayClosers.delete(entry) }
      }, [onClose])

      useEffect(() => {
        const onDown = (event) => {
          const node = popRef.current
          if (!node) return
          if (event.target instanceof Node && node.contains(event.target)) return
          onClose()
        }
        const onKey = (event) => {
          if (event.key === 'Escape') onClose()
        }
        document.addEventListener('pointerdown', onDown)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onDown)
          document.removeEventListener('keydown', onKey)
        }
      }, [onClose])

      const startDrag = (event) => {
        if (event.target && typeof event.target.closest === 'function' && event.target.closest('button')) return
        const node = popRef.current
        if (!node) return
        const rect = node.getBoundingClientRect()
        dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top }
        node.setPointerCapture?.(event.pointerId)
      }
      const onDrag = (event) => {
        const drag = dragRef.current
        if (!drag) return
        onMove({ x: event.clientX - drag.dx, y: event.clientY - drag.dy })
      }
      const endDrag = (event) => {
        dragRef.current = null
        popRef.current?.releasePointerCapture?.(event.pointerId)
      }

      return h('div', {
        ref: popRef,
        className: 'pi-pop',
        role: 'dialog',
        'aria-label': info.name,
        style: popStyle(pos || at),
        onPointerMove: onDrag,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
      },
        h('div', {
          className: 'pi-info-head pi-drag',
          onPointerDown: startDrag,
          title: t('dragHint'),
        },
          h('span', { className: 'pi-drag-grip', 'aria-hidden': 'true' }, '⣿'),
          h('span', { className: 'nm' }, info.name),
          h('span', { className: 'pi-badge' }, fmt(info.tokens) + ' ' + t('tokens')),
          h('span', { className: 'pi-spacer', style: { flex: 1 } }),
          h('button', { className: 'pi-btn', onClick: onClose }, t('closeInfo')),
        ),
        info.description ? h('div', { className: 'pi-desc' }, info.description) : null,
        h('div', { className: 'pi-note', style: { margin: '6px 0 4px' } }, t('schema')),
        h('pre', { className: 'pi-pre', style: { maxHeight: '46vh' } }, JSON.stringify(info.parameters || {}, null, 2)),
      )
    }

    // 浮层定位：贴着被点的 i 图标，越界时翻到视口内
    function popStyle(at) {
      const base = at || { x: 120, y: 120 }
      const width = Math.min(420, (typeof window !== 'undefined' ? window.innerWidth : 900) - 24)
      const maxX = (typeof window !== 'undefined' ? window.innerWidth : 900) - width - 12
      const maxY = (typeof window !== 'undefined' ? window.innerHeight : 700) - 180
      return {
        left: Math.max(12, Math.min(base.x, maxX)) + 'px',
        top: Math.max(12, Math.min(base.y, maxY)) + 'px',
        width: width + 'px',
      }
    }

    function SectionDetail() {
      const s = useStore()
      const data = s.data
      const row = (data.sections || []).find((item) => item.name === s.selSection)
      if (!row) return h('div', { className: 'pi-detail pi-empty' }, t('sectionsHint'))
      const staged = Object.prototype.hasOwnProperty.call(s.draft, row.name)
      return h('div', { className: 'pi-detail' },
        h('div', { className: 'pi-detail-head' },
          h('span', { className: 'nm' }, row.name),
          h('span', { className: 'pi-badge' }, 'order ' + row.order),
          h('span', { className: 'pi-badge' }, fmt(row.tokens) + ' ' + t('tokens')),
          row.muted ? h('span', { className: 'pi-badge warn' }, t('mutedTag')) : null,
          row.edited && !row.muted ? h('span', { className: 'pi-badge' }, t('editedTag')) : null,
          staged ? h('span', { className: 'pi-badge brand' }, t('pending')) : null,
        ),
        s.editing
          ? h('div', null,
            h('textarea', {
              className: 'pi-ta',
              spellCheck: false,
              value: s.editText,
              onChange: (event) => set({ editText: event.target.value }),
            }),
            h('div', { className: 'pi-actions' },
              h('button', {
                className: 'pi-btn pri',
                onClick: () => stageEdit(row.name, s.editText),
              }, t('saveDraft')),
              h('button', { className: 'pi-btn', onClick: () => set({ editing: false }) }, t('cancel')),
              h('button', { className: 'pi-btn danger', onClick: () => stageEdit(row.name, null) }, t('revert')),
            ),
          )
          : h('div', null,
            h('pre', { className: 'pi-pre' }, row.text || t('empty')),
            h('div', { className: 'pi-actions' },
              h('button', {
                className: 'pi-btn',
                onClick: () => set({ editing: true, editText: staged ? s.draft[row.name] : row.text }),
              }, t('edit')),
              h('button', {
                className: 'pi-btn',
                onClick: () => {
                  const text = staged ? s.draft[row.name] : row.text
                  stageEdit(row.name, text.trim() === '' ? row.text : '')
                },
              }, t('mute')),
              staged || row.edited
                ? h('button', { className: 'pi-btn danger', onClick: () => stageEdit(row.name, null) }, t('revert'))
                : null,
              h(Tip, { text: t('muteHint') }),
            ),
          ),
      )
    }

    function SectionsTab() {
      const s = useStore()
      const data = s.data
      const q = s.qSections.trim().toLowerCase()
      const rows = (data.sections || []).filter((row) => !q || row.name.toLowerCase().includes(q))
      return h('div', { className: 'pi-body' },
        h('div', { className: 'pi-toolbar' },
          h('input', {
            className: 'pi-search',
            placeholder: t('search'),
            'aria-label': t('search'),
            value: s.qSections,
            onChange: (event) => set({ qSections: event.target.value }),
          }),
          h(Tip, { text: t('sectionsHint') }),
        ),
        h('div', { className: 'pi-split' },
          h('div', { className: 'pi-list' },
            rows.map((row) => {
              const staged = Object.prototype.hasOwnProperty.call(s.draft, row.name)
              return h('div', {
                key: row.name,
                className: 'pi-row' + (row.name === s.selSection ? ' on' : ''),
                onClick: () => set({ selSection: row.name, editing: false }),
              },
                h('span', { className: 'nm', title: row.name }, row.name),
                row.order ? h('span', { className: 'pi-badge' }, 'order ' + row.order) : null,
                row.muted ? h('span', { className: 'pi-badge warn' }, 'M') : null,
                staged ? h('span', { className: 'dot' }) : null,
                h('span', { className: 'tok' }, fmt(row.tokens)),
              )
            }),
          ),
          h(SectionDetail, null),
        ),
      )
    }

    function ContextsTab() {
      const s = useStore()
      const data = s.data
      const total = (data.contexts || []).reduce((sum, row) => sum + row.tokens, 0)
      return h('div', { className: 'pi-body' },
        h('div', { className: 'pi-toolbar' },
          h(Tip, { text: t('contextsHint') }),
          h('span', { className: 'pi-note' }, t('contextsScope').replace('{n}', fmt(total))),
        ),
        h('div', { className: 'pi-scroll', style: { padding: '8px 18px 18px' } },
          (data.contexts || []).map((row) => {
            const key = 'c:' + row.name
            const open = !!s.expanded[key]
            return h('div', { key: row.name, style: { borderBottom: '1px solid var(--pi-line)' } },
              h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 8, padding: '9px 2px', cursor: 'pointer' },
                onClick: () => {
                  const expanded = Object.assign({}, s.expanded)
                  expanded[key] = !open
                  set({ expanded })
                },
              },
                h('span', { style: { color: 'var(--pi-dim)', fontSize: 10, width: 10 } }, open ? '▾' : '▸'),
                h('span', { style: { fontFamily: MONO, fontSize: 12 } }, row.name),
                h('span', { style: { flex: 1 } }),
                row.tokens > 0 ? h(Tok, { value: row.tokens }) : h('span', { className: 'pi-badge' }, t('emptyBlock')),
              ),
              open ? h('div', { style: { padding: '0 2px 10px 20px' } }, h('pre', { className: 'pi-pre' }, row.text || t('empty'))) : null,
            )
          }),
        ),
      )
    }

    function InjectionsTab() {
      const s = useStore()
      const data = s.data
      const rows = data.injections || []
      return h('div', { className: 'pi-body' },
        h('div', { className: 'pi-toolbar' },
          h(Tip, { text: t('injectionsHint') }),
          h('span', { className: 'pi-count' },
            rows.length + ' · ' + fmt((data.totals || {}).injections || 0) + ' ' + t('tokens')),
        ),
        h('div', { className: 'pi-scroll', style: { padding: '8px 18px 18px' } },
          rows.length === 0
            ? h('div', { className: 'pi-empty' }, t('injectionsEmpty'))
            : rows.map((row) => {
              const key = 'i:' + (row.seq === null ? row.kind + ':' + row.chars : row.seq)
              const open = !!s.expanded[key]
              return h('div', { key, style: { borderBottom: '1px solid var(--pi-line)' } },
                h('div', {
                  style: { display: 'flex', alignItems: 'center', gap: 8, padding: '9px 2px', cursor: 'pointer' },
                  onClick: () => {
                    const expanded = Object.assign({}, s.expanded)
                    expanded[key] = !open
                    set({ expanded })
                  },
                },
                  h('span', { style: { color: 'var(--pi-dim)', fontSize: 10, width: 10 } }, open ? '▾' : '▸'),
                  h('span', { className: 'pi-badge brand' }, row.kind),
                  row.form ? h('span', { className: 'pi-badge' }, row.form) : null,
                  row.seq !== null ? h('span', { className: 'pi-use' }, '#' + row.seq) : null,
                  h('span', { style: { flex: 1 } }),
                  h(Tok, { value: row.tokens }),
                ),
                open
                  ? h('div', { style: { padding: '0 2px 10px 20px' } },
                    h('pre', { className: 'pi-pre' }, row.text || t('empty')),
                    row.truncated ? h('div', { className: 'pi-note' }, t('truncated')) : null,
                  )
                  : null,
              )
            }),
        ),
      )
    }

    // 完整请求：默认不重建。一次 surface 回放是 O(事件数)，200k token 的会话
    // 光文本就几十万字，所以只在用户点「加载」时生成，单条也只回摘要。
    // token 数优先取 token meter 的实测值（和顶栏「总上下文」同源），
    // 只有拿不到时才退回对回放文本的估算，并明确标注"估算"。
    function tokenText(data, view) {
      const actual = data && data.totals ? data.totals.request : null
      if (actual != null && actual > 0) return fmt(actual) + ' tok · ' + t('requestActual')
      if (view && view.totalTokens) return '≈' + fmt(view.totalTokens) + ' tok · ' + t('measuredEstimate')
      return '—'
    }

    function RenderedTab() {
      const s = useStore()
      const data = s.data
      const [view, setView] = useState(null)
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState('')
      const [full, setFull] = useState({})
      const [opened, setOpened] = useState({})
      const load = async () => {
        setBusy(true)
        setErr('')
        try {
          setView(await api('/request?session=' + encodeURIComponent(s.sessionId)))
        } catch (error) {
          setErr(error && error.message ? error.message : String(error))
        } finally {
          setBusy(false)
        }
      }
      const expand = async (seq) => {
        if (full[seq] !== undefined) return
        try {
          const res = await api('/request?session=' + encodeURIComponent(s.sessionId) + '&seq=' + seq)
          setFull(Object.assign({}, full, { [seq]: res.text }))
        } catch { /* 单条取不到就保持摘要 */ }
      }
      const messages = view && Array.isArray(view.messages) ? view.messages : null
      return h('div', { className: 'pi-body' },
        h('div', { className: 'pi-toolbar' },
          h(Tip, { text: t('requestHint') }),
          messages
            ? h('span', { className: 'pi-count' }, t('requestCount')
              .replace('{n}', String(view.count))
              .replace('{c}', fmt(view.totalChars) + ' 字符')
              .replace('{t}', tokenText(data, view)))
            : h('span', { className: 'pi-count' }, t('requestIdle')),
          h('button', { className: 'pi-btn', disabled: busy, onClick: load },
            busy ? t('requestLoading') : (messages ? t('refresh') : t('requestLoad'))),
        ),
        err ? h('div', { className: 'pi-note warn', style: { padding: '0 18px 8px' } }, err) : null,
        h('div', { className: 'pi-scroll', style: { padding: '12px 18px 18px' } },
          messages === null
            ? h('div', { className: 'pi-empty' }, t('requestEmpty'))
            : h('div', null,
              h('details', { style: { marginBottom: 12 } },
                h('summary', { style: { cursor: 'pointer', fontSize: 12, color: 'var(--pi-dim)' } },
                  t('requestSystem') + ' · ' + fmt(data.totals.rendered) + ' ' + t('tokens')),
                h('pre', { className: 'pi-pre' }, data.rendered || t('empty')),
              ),
              messages.map((row) => {
                const key = String(row.seq)
                const open = !!opened[key]
                return h('div', { key, style: { borderBottom: '1px solid var(--pi-line)' } },
                  h('div', {
                    style: { display: 'flex', gap: 8, alignItems: 'center', padding: '7px 0', cursor: 'pointer' },
                    onClick: () => setOpened(Object.assign({}, opened, { [key]: !open })),
                    title: t('messageHint'),
                  },
                    h('span', { style: { color: 'var(--pi-dim)', fontSize: 10, width: 10 } }, open ? '▾' : '▸'),
                    h('span', { className: 'pi-badge brand', title: t('roleHint') }, row.role),
                    row.kinds && row.kinds.length ? h('span', { className: 'pi-badge', title: t('kindsHint') }, row.kinds.join('+')) : null,
                    row.seq !== null ? h('span', { className: 'pi-badge', title: t('seqHint') }, '#' + row.seq) : null,
                    h('span', { style: { flex: 1 } }),
                    h('span', { className: 'pi-note' }, fmt(row.chars) + ' 字'),
                    row.truncated && full[row.seq] === undefined
                      ? h('button', {
                        className: 'pi-btn',
                        onClick: (event) => { event.stopPropagation(); expand(row.seq); setOpened(Object.assign({}, opened, { [key]: true })) },
                      }, t('requestExpand'))
                      : null,
                  ),
                  open ? h('pre', { className: 'pi-pre', style: { maxHeight: 320, margin: '0 0 8px 18px' } }, full[row.seq] !== undefined ? full[row.seq] : row.text) : null,
                )
              }),
            ),
        ),
      )
    }

    function Footer() {
      const s = useStore()
      const pending = pendingOf(s)
      const parts = []
      if (pending.hide.length) parts.push(t('hiddenCount') + ' ' + pending.hide.length + ' (−' + fmt(pending.tokens) + ')')
      if (pending.restore.length) parts.push(t('showAll') + ' ' + pending.restore.length)
      if (pending.edits.length) parts.push(t('editedTag') + ' ' + pending.edits.length)
      return h('div', { className: 'pi-foot' },
        h('span', { className: 'pi-note' + (pending.any ? ' warn' : '') },
          pending.any ? t('pending') + '：' + parts.join(' · ') : t('noPending'),
        ),
        s.notice ? h('span', { className: 'pi-note warn', role: 'status' }, s.notice) : null,
        h('span', { className: 'pi-spacer' }),
        pending.any || s.data.hidden.length || s.data.edited.length
          ? h('button', { className: 'pi-btn danger', disabled: s.busy, onClick: resetAll }, t('resetAll'))
          : null,
        h('button', { className: 'pi-btn pri', disabled: !pending.any || s.busy, onClick: apply },
          s.busy ? t('busy') : t('apply')),
      )
    }

    function Drawer() {
      const s = useStore()
      const panelRef = useRef(null)
      useStyles()

      // Modal focus handling: move focus into the drawer on open, give it back
      // to whatever the user was typing in on close.
      useEffect(() => {
        if (!s.open) return undefined
        const previous = document.activeElement
        const node = panelRef.current
        if (node) node.focus()
        return () => {
          if (previous && typeof previous.focus === 'function') previous.focus()
        }
      }, [s.open])

      useEffect(() => {
        if (!s.open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') {
            // First Escape leaves the editor, the second closes the drawer: the
            // draft is never dropped by a stray key press.
            if (s.editing) {
              set({ editing: false, editText: '' })
              return
            }
            set({ open: false })
            return
          }
          if (event.key !== 'Tab') return
          const panel = panelRef.current
          if (!panel) return
          const focusable = Array.from(panel.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])'))
            .filter((node) => !node.disabled && node.offsetParent !== null)
          if (!focusable.length) return
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [s.open, s.editing])

      if (!s.open) return null
      const data = s.data

      const tabs = data ? [
        { id: 'tools', label: t('tabTools'), n: (data.tools || []).length },
        { id: 'sections', label: t('tabSections'), n: (data.sections || []).length },
        { id: 'contexts', label: t('tabContexts'), n: (data.contexts || []).length },
        { id: 'injections', label: t('tabInjections'), n: (data.injections || []).length },
        { id: 'rendered', label: t('tabRendered'), n: null },
      ] : []

      const body = s.loading
        ? h('div', { className: 'pi-empty' }, t('loading'))
        : s.error
          ? h('div', { className: 'pi-empty' },
            h('b', null, t('error')),
            h('div', { style: { fontFamily: MONO, fontSize: 12, color: 'var(--pi-err)' } }, s.error),
            h('div', { style: { marginTop: 8 } }, t('noAgent')),
            h('div', { className: 'pi-actions' },
              h('button', { className: 'pi-btn pri', onClick: () => load(s.sessionId) }, t('retry')),
            ),
          )
          : data
            ? h('div', { className: 'pi-body' },
              h(Summary, { data }),
              h('div', { className: 'pi-tabs' },
                tabs.map((tab) => h('button', {
                  key: tab.id,
                  className: 'pi-tab' + (s.tab === tab.id ? ' on' : ''),
                  onClick: () => set({ tab: tab.id }),
                }, tab.label, tab.n !== null ? h('span', { className: 'n' }, String(tab.n)) : null)),
              ),
              s.tab === 'tools' ? h(ToolsTab, null)
                : s.tab === 'sections' ? h(SectionsTab, null)
                  : s.tab === 'contexts' ? h(ContextsTab, null)
                    : s.tab === 'injections' ? h(InjectionsTab, null)
                      : h(RenderedTab, null),
              h(Footer, null),
            )
            : h('div', { className: 'pi-empty' }, t('loading'))

      return h('div', { className: 'pi-overlay pi-root' },
        h('div', { className: 'pi-scrim', onClick: () => set({ open: false }) }),
        h('aside', {
          className: 'pi-panel',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('title'),
          tabIndex: -1,
          ref: panelRef,
        },
          h('div', { className: 'pi-head' },
            h('span', { className: 'pi-title' }, t('title')),
            s.sessionId ? h('span', { className: 'pi-tag', title: s.sessionId }, s.sessionId.replace(/^session-/, '').slice(0, 8)) : null,

            h('span', { className: 'pi-spacer' }),
            h('button', { className: 'pi-icon', title: t('refresh'), onClick: () => load(s.sessionId) }, '↻'),
            h('button', { className: 'pi-icon', title: t('close'), onClick: () => set({ open: false }) }, '✕'),
          ),
          body,
        ),
      )
    }

    function Trigger(props) {
      const s = useStore()
      const sessionId = props.sessionId
      const active = s.open && s.sessionId === sessionId
      useStyles()
      return h('button', {
        className: 'pi-trigger' + (active ? ' on' : ''),
        title: t('title'),
        onClick: () => {
          set({ open: true, sessionId, tab: s.sessionId === sessionId ? s.tab : 'tools' })
          load(sessionId)
        },
      },
        h('svg', {
          width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
        },
          h('circle', { cx: 7, cy: 7, r: 4.2 }),
          h('path', { d: 'M10.2 10.2 14 14' }),
        ),
        h('span', null, t('open')),
      )
    }

    // ------------------------------------------------------------ theme row
    //
    // The built-in Appearance row hardcodes its three cubes, so a registered theme
    // never gets a cube there. This row sits directly under it and offers the two
    // warm variants plus "follow the system", which returns to the stock palettes.

    // 同一时刻只允许一个浮层：打开新的会关掉旧的，避免多个气泡互相遮挡。
    const overlayClosers = new Set()
    function closeOtherOverlays(mine) {
      for (const closer of [...overlayClosers]) {
        if (closer === mine) continue
        try { closer() } catch { /* 已被卸载 */ }
      }
    }

    let themeRuntime = null
    let themeSnapshot = null
    // 待恢复的主题：宿主会在启动后应用自己的偏好，用一次性守卫压住它
    let themeRestorePending = null
    let themeAutoRestore = null
    let themeUserPicked = false
    const themeWatchers = new Set()

    function themeSubscribe(fn) {
      themeWatchers.add(fn)
      return () => themeWatchers.delete(fn)
    }

    function themeRead() {
      if (themeSnapshot) return themeSnapshot
      try {
        return themeRuntime ? themeRuntime.getTheme() : null
      } catch {
        return null
      }
    }

    function themePublish(next) {
      themeSnapshot = next
      for (const fn of themeWatchers) {
        try { fn() } catch { /* 一个监听器坏了不影响别的 */ }
      }
    }

    const ROW_STYLE = {
      row: { display: 'flex', alignItems: 'center', gap: '8px', padding: '16px 0',
             borderBottom: '0.5px solid var(--dsw-alias-border-l2)' },
      text: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px', paddingRight: '48px' },
      title: { color: 'var(--dsw-alias-label-primary)', fontSize: '14px', lineHeight: '22px' },
      desc: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px', lineHeight: '18px' },
      cubes: { display: 'flex', gap: '8px' },
      cube: { border: '0.5px solid var(--dsw-alias-border-l4)', borderRadius: '20px', background: 'transparent',
              color: 'var(--dsw-alias-label-primary)', padding: '8px 18px', cursor: 'pointer', font: 'inherit' },
      cubeOn: { background: 'var(--dsw-alias-bg-module-platform)', borderColor: 'var(--dsw-alias-border-selected)' },
    }

    function ThemeRow() {
      const snapshot = useSyncExternalStore(themeSubscribe, themeRead, themeRead)
      const preference = snapshot ? snapshot.preference : ''
      const pick = (id) => {
        themeUserPicked = true
        themeRestorePending = null
        themeAutoRestore = null
        try {
          if (themeRuntime) themeRuntime.setTheme(id)
          const value = WARM_THEME_IDS.includes(id) ? id : ''
          writePref('theme', value)
          // 同时写宿主文件：重启后 origin 变了也还认得
          api('/theme', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: value }),
          }).catch(() => { /* 老 host 没有这个端点 */ })
        } catch { /* 主题服务不可用时保持原样 */ }
      }
      const cube = (id, label) => h('button', {
        key: id,
        type: 'button',
        'aria-pressed': preference === id,
        onClick: () => pick(id),
        style: Object.assign({}, ROW_STYLE.cube, preference === id ? ROW_STYLE.cubeOn : null),
      }, label)
      return h('div', { style: ROW_STYLE.row },
        h('div', { style: ROW_STYLE.text },
          h('div', { style: ROW_STYLE.title }, t('themeRowTitle')),
          h('div', { style: ROW_STYLE.desc }, t('themeRowDesc')),
        ),
        h('div', { style: ROW_STYLE.cubes },
          cube(WARM_THEME_LIGHT, t('themeLight')),
          cube(WARM_THEME_DARK, t('themeDark')),
          cube('system', t('themeFollow')),
        ),
      )
    }

    // -------------------------------------------------------------- lifecycle

    return {
      inject: ['slots', 'locale', 'theme'],
      apply(ctx) {
        // 词典先注册，下面主题注册时才能把「暖纸 / 暖褐」作为主题名交给宿主。
        try {
          translate = ctx.locale.bind(NS)
        } catch {
          translate = null
        }

        ctx.effect(() => {
          try {
            return ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en })
          } catch {
            return () => {}
          }
        }, 'warm-paper: dictionaries')

        // Register the two warm themes. Disposing (disable / reload / uninstall)
        // unregisters them, and the runtime falls back to the default preference if
        // one of them was selected — no leftover palette.
        ctx.effect(() => {
          const theme = ctx.theme
          if (!theme) return
          themeRuntime = theme
          const hostManaged = !!theme.hostManaged
          const light = { id: WARM_THEME_LIGHT, colorScheme: 'light', tokens: WARM_TOKENS_LIGHT }
          const dark = { id: WARM_THEME_DARK, colorScheme: 'dark', tokens: WARM_TOKENS_DARK }
          if (hostManaged && translate) {
            // 宿主（solo）统一主题表里的显示名；真实 DSH 不读这个字段。
            light.name = translate('themeLight')
            dark.name = translate('themeDark')
          }
          const disposers = [
            theme.register(light),
            theme.register(dark),
          ]
          if (hostManaged) {
            // solo 宿主的用户设置里有唯一主题列表；插件不再自己加设置行，
            // 也不在启动时/回填窗口里抢着 setTheme，避免两个选择器打架。
            themePublish(theme.getTheme())
            return () => {
              for (const dispose of disposers) {
                try { dispose() } catch { /* 已释放 */ }
              }
              themeRuntime = null
              themePublish(null)
            }
          }
          const saved = readPref('theme')
          if (WARM_THEME_IDS.includes(saved)) {
            themeAutoRestore = saved
            try { theme.setTheme(saved) } catch { /* 旧主题名不再存在时忽略 */ }
          }
          // 宿主侧才是可靠记录：web origin 会随端口变，localStorage 跟着换一份空的。
          // 恢复要压住宿主自己的初始应用（它存的是 light/dark），所以留一个一次性守卫：
          // 第一次 theme/change 如果是别的偏好，就再应用一次我们的选择，然后放手。
          api('/theme').then((res) => {
            const id = res && res.id
            if (!WARM_THEME_IDS.includes(id)) return
            if (id !== readPref('theme')) writePref('theme', id)
            themeRestorePending = id
            themeAutoRestore = id
            // 宿主启动后还会再应用一次它自己的偏好；重试几次直到偏好确实是我们的，
            // 用户一手动切换 pick() 就会清掉 pending，不会打架。
            let tries = 0
            const attempt = () => {
              if (themeRestorePending !== id) return
              let snap = null
              try { snap = theme.getTheme() } catch { /* 主题服务还没就绪 */ }
              if (snap && snap.preference === id) { themeRestorePending = null; return }
              try { theme.setTheme(id) } catch { /* 注册已被回收 */ }
              tries += 1
              if (tries < 3) setTimeout(attempt, 150 * tries)
              else themeRestorePending = null
            }
            attempt()
          }).catch(() => { /* 老 host 没有这个端点 */ })
          themePublish(theme.getTheme())
          // 启动后 8 秒是宿主的"回填窗口"：它可能在这段时间里再应用一次自己的
          // light/dark。窗口内只要偏好不是我们保存的那个，就再应用一次；
          // 用户一旦在窗口内自己点过主题，立即停手。
          const bootAt = Date.now()
          const off = ctx.on('theme/change', (snapshot) => {
            themePublish(snapshot)
            if (themeUserPicked) return
            if (!themeAutoRestore) return
            if (Date.now() - bootAt > 8000) return
            if (snapshot && snapshot.preference === themeAutoRestore) return
            try { theme.setTheme(themeAutoRestore) } catch { /* 注册已回收 */ }
          })
          return () => {
            try { off && off() } catch { /* 已释放 */ }
            for (const dispose of disposers) {
              try { dispose() } catch { /* 已释放 */ }
            }
            themeRuntime = null
            themePublish(null)
          }
        }, 'warm-paper: theme registration')

        if (!(ctx.theme && ctx.theme.hostManaged)) {
          ctx.slots.inject('settings.general.item', () => ctx.slots.register({
            name: 'settings.general.item',
            id: 'warm-paper.theme',
            order: 12,
          }, ThemeRow))
        }

        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'warm-paper.trigger',
          order: 20,
          inject: (sessionId) => ({ sessionId }),
        }, Trigger))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'warm-paper.drawer',
          order: 200,
        }, Drawer))
      },
    }
  },
})
