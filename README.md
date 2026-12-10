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
- **Staged apply**: the footer sums `待应用：隐藏 3 (−1.2k)`; nothing is sent until you
  press 应用改动. 全部还原 clears the session.
- **Warm paper palette for the whole interface** by default. It maps the
  `--dsw-alias-*` tokens **and** the `--dsw-specific-*` surfaces that bypass them
  (sidebar frame, composer, menus, bubbles) in a light paper and a warm-brown dark
  variant. The header's 界面·暖 / 界面·原 toggle restores the stock palette.
- The override wins by **selector specificity** (`html body`), not `!important`, and
  it is injected once at load — no DOM observers, no repeated style recalculation.

## Install

```
dsh plugin --profile web add github:dragonoveI/dsh-warm-paper
```

pnpm fetches the tarball from GitHub, so no npm account and no SSH key are needed.

Or from a local checkout, which is what you want while developing:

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

- Host half registers one guarded HTTP prefix (`/warm-paper`): `GET /snapshot`,
  `GET /usage`, `POST /apply`, `POST /reset`. The fence pins the loopback `Host`,
  rejects cross-site `Sec-Fetch-Site`/`Origin`, and requires `x-warm-paper: 1`.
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
