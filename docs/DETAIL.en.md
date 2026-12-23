# Warm-paper prompt drawer

**In one line**: tool schemas are usually ~90% of what gets sent each turn. This drawer shows you that breakdown, lets you hide what you do not use, and does it in a soft paper palette instead of staring at dozens of JSON rows on white or black.

## What it solves

Before your first word in a turn, Harness already injected the system-prompt sections, the context blocks (working directory, sandbox policy, approval policy), and the full JSON schema of every tool. It all costs input tokens and is normally invisible.

Open the drawer and you see something like this (an example — the counts depend on the plugins you have installed):

```
sections 1.8k · context 42 · tools 19.5k (80 items) · total 21.3k
```

So roughly nine tenths of the input is tool definitions. Trim tools first, not prose.

## Five tabs

| Tab | Content |
|---|---|
| Tools | Grouped by 文件 / 终端 / 网络 / 任务 / 团队 / 子代理 / 浏览器 / 文档 / 编排 / MCP; each row shows token size, a cost bar, recent call count `×N`, and `i` for description + parameter schema |
| Sections | Master/detail: list shows order, tokens, rewritten marks; right pane shows full text with edit / mute / revert |
| Context | Per-turn context blocks, read-only, expandable |
| Injects | Synthetic user messages — the skill catalog, runtime/time context — expanded on click; counted separately, not in the total above |
| Full text | Interpolated prompt body, copyable, without tool schemas |

**Where the skills are**: the `skill` tool sits in the Tools tab under 编排与插件, but the catalog itself (which skills exist, what each is) is a `user/message` with `source.kind = skill-catalog`, written before the first request — so it only shows up under Injects, never under Sections. A skill's instructions enter history as the tool result once the model calls `skill`.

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
- The paper palette is a **registered theme, not an override**. Two themes are registered through the host's theme service — `warm-paper` (light paper) and `warm-paper-brown` (dark) — 64 tokens each, covering the `--dsw-alias-*` layer plus the `--dsw-specific-*` surfaces that bypass it (sidebar, composer, menus, bubbles). The host writes the active theme's tokens onto `<body>` as inline variables, so nothing changes until you select it in **Settings → General → Warm paper theme**, directly under the built-in Appearance row; picking Light / Dark / System leaves DSH completely stock. The chosen id is stored in `wp.theme` and restored on boot; disabling the plugin unregisters both themes.
- The drawer has no separate colour switch any more; it follows the interface palette.
- **Keyboard**: `Esc` leaves the editor first and only closes the drawer on a second press (a stray key never drops a draft); focus moves into the drawer on open and back to the composer on close, and `Tab` cycles inside it.
- **Namespace**: the HTTP surface is `/warm-paper` (header `x-warm-paper`), the stylesheet id is `wp-style`, and browser storage is `wp.*` (`pi.*` from earlier versions is migrated on first read). Nothing is shared with the upstream `dsh-prompt-inspector` any more, so installing both no longer means stolen routes or overwritten settings.
- **Multiple tabs**: apply posts `hide` / `restore` deltas, so two windows staging their own tools merge instead of silently restoring each other's hidden tools.
- Grouping, the read-only kit and the lean kit are computed on the host and shipped with the snapshot; the drawer no longer guesses families from tool names (`create_goal` is filed under 任务, not 文件).

## Install

Published on npm:

```
dsh plugin --profile web add dsh-warm-paper
```

Or install straight from GitHub (no npm account needed):

```
dsh plugin --profile web add github:dragonoveI/dsh-warm-paper
```

Local path during development:

```
git clone https://github.com/dragonoveI/dsh-warm-paper
dsh plugin --profile web add <absolute path of the clone>
```

Refresh the page, then use the 「提示词」 chip on the right of the composer.
