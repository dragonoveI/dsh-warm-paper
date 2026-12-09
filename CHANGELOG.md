# Changelog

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
