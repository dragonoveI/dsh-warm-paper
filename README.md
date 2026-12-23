# dsh-warm-paper

Warm-paper prompt drawer for **DeepSeek Harness** — see and trim everything injected
before a turn (system-prompt sections, context blocks, tool schemas), in a soft paper
palette instead of white/black.

[简体中文详情](docs/DETAIL.md) · [English detail](docs/DETAIL.en.md)

## Why

Tool schemas usually make up ~90% of a turn's input. The drawer shows that
breakdown, then lets you hide what you do not use — with a real apply step, not a
per-click round trip.

## What you get

- **Five tabs**: Tools (grouped, with cost bars and recent `×N` call counts),
  Sections (master/detail editor), Context (read-only), Injects (synthetic user
  messages — the skill catalog, runtime/time context — that never show up in the
  assembly), Full text (copyable).
- **Trim presets**: 「按最近调用」 (keep what the last 10 turns actually called plus
  the read-only kit), 「隐藏最贵 5 (−X)」 with the saving on the button, and named
  presets stored per browser.
- **总上下文 vs 前缀：两个数都标出来。** 顶栏第一行是**总上下文**（宿主 token meter 的
  totalTokens，带「百分比 / 窗口」与「模型回报 / 估算」标注），第二行才是**前缀**（系统提示词 +
  注入上下文 + 工具 schema）。两者的定义收在行内的 `i` 气泡里，标题栏保持一行；前缀不是上下文，
  小的那个数不会再被当成全部。
- **Staged apply**: the footer sums `待应用：隐藏 3 (−1.2k)`; nothing is sent until you
  press 应用改动. 全部还原 clears the session.
- **Warm paper is a registered theme, not an override.** The plugin registers two
  themes through the host's theme service — `warm-paper` (light paper) and
  `warm-paper-brown` (dark) — each a table of the `--dsw-alias-*` tokens plus the
  `--dsw-specific-*` surfaces that bypass them (sidebar frame, composer, menus,
  bubbles). The host writes the active theme's tokens onto `<body>` as inline
  variables, so nothing changes until you pick one in
  **设置 → 通用设置 → 暖纸主题** (right under the built-in Appearance row);
  picking 浅色 / 深色 / 跟随系统 leaves DSH completely stock.
- Because the host persists only its own preferences, the chosen theme id is kept
  in `wp.theme` and restored on boot; disabling the plugin unregisters both themes
  and the interface falls back to the default palette.

## Install

Published on npm as [`dsh-warm-paper`](https://www.npmjs.com/package/dsh-warm-paper):

```
dsh plugin --profile web add dsh-warm-paper
```

Or install straight from GitHub (no npm account is needed; pnpm downloads the repo):

```
dsh plugin --profile web add github:dragonoveI/dsh-warm-paper
```

For development, install from a local checkout:

```
git clone https://github.com/dragonoveI/dsh-warm-paper
dsh plugin --profile web add <path-to-the-clone>
```

Refresh the page; the 「提示词」 chip sits to the right of the composer.

## Structure

```
index.js            route table only: fence -> snapshot / apply / reset / usage / ping
lib/fence.js        the confused-deputy fence for the whole prefix
lib/prompt.js       assembly snapshot, section shadows, tool hiding, store pruning
lib/usage.js        foldCalls() window arithmetic + the /usage handler
lib/toolset.js      tool -> family / read-only kit / lean kit (pure, unit-tested)
client.js           the drawer: one artifact because the browser loader hands
                    each plugin a single factory; presentation only
docs/ locale/       detail pages and the market card text
```

## Design notes

- Host half registers one admitted HTTP prefix (`/warm-paper`): `GET /snapshot`,
  `GET /usage`, `POST /apply`, `POST /reset`. The route declares
  `auth: 'required'`, accepts only an owner Peer, pins the loopback `Host`, rejects
  cross-site `Sec-Fetch-Site`/`Origin`, and requires `x-warm-paper: 1`.
- Tools are hidden with `agent.ctx.tools.restrict({ deny })`; sections are rewritten by
  registering a same-name shadow on the agent context — never by touching the
  assembly waterfall. Both dispose with the agent.
- `apply` posts `hide` / `restore` deltas, so two tabs staging different tools on
  the same session merge instead of overwriting each other; state whose agent is
  gone is pruned on the next request.
- `usage` is folded from `session.snapshotEvents()` over a turn window; no session
  event is written by this plugin, so logs stay readable by stock DSH.

## License

MIT. UI fork of [turboegg1145/dsh-prompt-inspector](https://github.com/turboegg1145/dsh-prompt-inspector)
(MIT): the host half follows the original contract, the client half is rewritten.
