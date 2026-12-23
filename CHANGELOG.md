# Changelog

## 0.8.4

First npm release. Changes since 0.6.1:

### Added

- **Whole-request accounting in the drawer.** The header separates the whole context
  (from the host `tokenMeter`) from the fixed prefix, and the former "Full text"
  tab is now an on-demand **Full request** including history.
- The chosen warm theme persists and restores across restarts; the host-managed
  theme picker is supported without overriding the user's stock preference.

### Fixed

- Prefix totals are labelled 前缀合计 and are no longer shown as the whole context;
  full-request token counts use the measured value and label estimates separately.
- Theme restore no longer fights the host preference; overlay, info-bubble and
  meter-discovery fixes; the tool detail popover is draggable.
- `engines.dsh: ^0.3.0-rc.2` declares the DSH compatibility that is actually checked.

### Security

- The `/warm-paper` HTTP prefix now declares route admission (`auth: 'required'`)
  and refuses any non-owner Peer before reading or mutating state (cea9631).

## 0.6.1

### Fixed

- **"合计" read as the whole context.** The summary counted only the fixed prefix
  (system prompt + context blocks + visible tool schemas), so 11.9k sat next to a
  652k meter reading and looked wrong. The label is now 前缀合计, and a second line
  reports the whole request taken from the harness `tokenMeter`:
  `整份请求 ≈ 652k / 1.0M（62%） · 前缀 11.9k + 历史 475k + 注入 14.7k`, plus one line
  of scope text explaining that history (tool calls and results included) is not in
  the panel's per-tab numbers.
- `totals.request` / `totals.contextWindow` / `totals.history` are read defensively
  through `ctx.get('tokenMeter')`: a DSH build without the meter (or a meter that
  throws) yields `null`, and the panel says "host exposes no token meter" instead of
  inventing a number.

## 0.6.0

### Changed

- **The warm palette is a theme now, not a stylesheet override.** 0.2–0.5 injected
  a `html body { --dsw-alias-*: … }` sheet that won by specificity, so the interface
  was warm whether or not you wanted it. It is now registered through the host's
  theme service (`ctx.theme.register`): DSH writes `active.tokens` onto `<body>` as
  inline variables, so the palette only exists while one of our theme ids is the
  preference. Selecting 浅色 / 深色 / 跟随系统 leaves it completely stock.
- Two ids, because one theme carries one colour scheme: `warm-paper` (light) and
  `warm-paper-brown` (dark). 64 tokens each, same values as the old sheet.
- The host only persists its own preferences (light/dark/system), so the plugin
  remembers the chosen id in `wp.theme` and restores it after registering on boot.
- The drawer's `界面·暖 / 界面·原` chip is gone; the choice lives in
  **设置 → 通用设置 → 暖纸主题**, directly under the built-in Appearance row.
- Unregistering (disable / reload / uninstall) disposes both themes; if one was
  selected the runtime falls back to the default preference, so no palette is left
  behind.

## 0.5.0

### Added

- **消息注入 tab.** The drawer only ever showed the prompt assembly (sections,
  context blocks, tool schemas), so it silently omitted the synthetic user
  messages DSH writes into the conversation — the skill catalog
  (`source.kind = skill-catalog`), the runtime context and the time context. Those
  are `user/message` events with a `source` marker; `/snapshot` now returns them
  as `injections` (kind, form, seq, chars, tokens, text) with their own
  `totals.injections`, kept out of the assembly total on purpose. This is why a
  session can look like it has no skills at all when the catalog is right there in
  the transcript.
- `lib/prompt.js` exports `readInjections()`; long injections are truncated at
  4000 chars for transport while `chars`/`tokens` still count the whole message.

## 0.4.0

Review fixes. The HTTP surface and the browser storage moved to the plugin's own
names and the apply call is now incremental, so this is a breaking change for
anyone who scripted the old endpoint.

### Fixed

- **Docs and market card**: dropped the hardcoded “80 个工具 / 19.5k” numbers and
  the stale `!important` claim that contradicted the section three lines below it.
  The example breakdown is now explicitly labelled as an example.
- **Namespace**: plugin `name`, HTTP prefix (`/warm-paper`), guard header
  (`x-warm-paper`), stylesheet id (`wp-style`) and prefs (`wp.*`) no longer share
  anything with `dsh-prompt-inspector`. Existing `pi.*` settings are migrated on
  first read.
- **Theme lifecycle**: removed the unreachable `[data-theme="paper"]` palette,
  `readTheme`/`writeTheme` and their dictionary entries; the injected palette now
  lives in `ctx.effect`, so disabling the plugin restores the stock colours.
- **Multi-tab state**: `POST /apply` takes `hide` / `restore` deltas instead of a
  full set, so two tabs staging different tools merge instead of overwriting each
  other. Session state is pruned once its agent is gone.
- **Accessibility**: the drawer is a `role="dialog"` with `aria-modal`, moves focus
  in on open and back on close, traps Tab, and Escape now leaves the editor first
  instead of throwing the draft away.
- **Paper cuts**: per-tab search state, a single footer (not two), bulk actions
  respect the active filter, tool rows re-render from one memoised grouping.

### Changed

- Host split into `lib/fence.js`, `lib/prompt.js`, `lib/usage.js`; `index.js` is a
  route table. Tool classification and the read-only / lean kits moved to
  `lib/toolset.js` and are sent with `/snapshot`, so the client no longer guesses
  families from tool names (`create_goal` is filed under 任务, not 文件).
- `POST /apply` / `POST /reset` return 400 for malformed JSON instead of 500.

### Added

- `node --test` suite over the fence, the apply deltas, usage folding, the
  toolset, and a mounted host half driven through its own routes (27 cases);
  `npm test` runs it.
