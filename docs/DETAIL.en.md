# Warm-paper prompt drawer

**In one line**: tool schemas are usually ~90% of what gets sent each turn. This drawer shows you that breakdown, lets you hide what you do not use, and does it in a soft paper palette instead of staring at 80 JSON rows on white or black.

## What it solves

Before your first word in a turn, Harness already injected the system-prompt sections, the context blocks (working directory, sandbox policy, approval policy), and the full JSON schema of every tool. It all costs input tokens and is normally invisible.

Open the drawer and you see something like:

```
sections 1.8k · context 42 · tools 19.5k (80 items) · total 21.3k
```

So ~92% of the input is tool definitions. Trim tools first, not prose.

## Four tabs

| Tab | Content |
|---|---|
| Tools | Grouped by 文件 / 终端 / 网络 / 任务 / 子代理 / 浏览器 / MCP / 编排; each row shows token size, a cost bar, recent call count `×N`, and `i` for description + parameter schema |
| Sections | Master/detail: list shows order, tokens, rewritten marks; right pane shows full text with edit / mute / revert |
| Context | Per-turn context blocks, read-only, expandable |
| Full text | Interpolated prompt body, copyable, without tool schemas |

## Three ways to trim

- **Recently used** — reads the last 10 turns of `tool/call` events, keeps what the model actually called plus the read-only kit, stages hiding the rest. Re-tick anything before applying when you switch tasks.
- **Hide priciest 5 (−X)** — the label shows the token saving; one click stages hiding the five most expensive visible tools.
- **Presets** — save the current visible set under a name ("lean", "browser task") and switch later. Stored per browser; newly installed tools stay visible so old presets cannot hide them by accident.

Every change is **staged**: the footer reads `待应用：隐藏 3 (−1.2k)` and only 应用改动 sends it; 全部还原 clears the session's overrides.

## Boundaries

- Affects later requests only; history is untouched.
- State is per session and cleared on plugin reload/restart.
- Hiding uses `agent.ctx.tools.restrict({ deny })`; rewriting registers a same-name section shadow. Both are disposed with the agent.
- Tokens are `chars ÷ 4` estimates, same order of magnitude as the official meter, not exact.
- The paper palette applies to the **whole interface** by default (sessions, settings, plugins, sidebar all read the same tokens): the drawer header has one 界面·暖 / 界面·原 switch that restores the stock DSH palette immediately (choice stored per browser). It maps the `body`-level alias tokens (surfaces, text, borders, brand, code chrome, scrollbars, tooltips) with a warm-brown dark variant; success/warn/error and chart colours keep DSH's tuned values so nothing becomes unreadable.
- Declarations carry `!important` and the stylesheet re-appends itself when `<head>` changes, so a later DSH theme re-injection cannot shadow the palette.
- The drawer has no separate colour switch any more; it follows the interface palette.

## Install

Marketplace: search `dsh-warm-paper`, or

```
dsh plugin --profile web add dsh-warm-paper
```

Local path during development:

```
plugin_manager install_bundle  target=D:\agent\workspace\dsh-warm-paper
```

Refresh the page, then use the 「提示词」 chip on the right of the composer.
