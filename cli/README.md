# ai-wrapped CLI

Command line tool for AI Wrapped: turn a year of AI usage into one identity
(total requests, total tokens, streak, peak hour, top models and providers,
a personality archetype) without opening a browser. The CLI uses the same
engine module as the site (`../engine/ai-wrapped-engine.js`, vendored
byte-identical into this package), so the numbers match the site for the
same file. Local-first: files are read on your machine, nothing is
uploaded, no server, no API key for file import.

Status: V0.7.1, published 5 Dec 2026 as `@meowlabs-id/ai-wrapped@0.7.1` (`npm i -g @meowlabs-id/ai-wrapped`). Full English site and CLI.

Previous release: V0.7.0, published 4 Dec 2026 as `@meowlabs-id/ai-wrapped@0.7.0`. Everything below is proven by the V0.7 CLI check suite (88 checks, 0 fail, 4 Dec 2026), except the items explicitly labelled untested.

> Package name: **`@meowlabs-id/ai-wrapped`** (renamed V0.10, 4 Dec 2026; was `@meowlabs/ai-wrapped`, decided V0.9, because the npm org `@meowlabs` belongs to MeowPass).
> The name `ai-wrapped` is already taken
> on npm by an unrelated product (v1.9.0, "Your year in AI", a dashboard
> for AI coding agents). Do not install `ai-wrapped` from npm: that is
> someone else's product. The binary installed by this package is still
> `ai-wrapped`.

## Install

```sh
npm i -g @meowlabs-id/ai-wrapped
```

Then install the agent skill pack once:

```sh
ai-wrapped skill
```

That copies `skills/ai-wrapped/SKILL.md` to the verified skill locations
(Claude Code `~/.claude/skills/`, Codex `$CODEX_HOME/skills/`, OpenCode
`~/.config/opencode/skills/`). It is idempotent: only the `ai-wrapped`
folder is touched, identical content is left alone, and an existing
different skill named `ai-wrapped` stops the command with a clear message
instead of being overwritten (pass `--force` to overwrite it).

PNG needs one Chromium on your machine (see below). Without Chromium,
`import` still works fully; only `--png` refuses with clear instructions.

Node >= 18. No runtime `dependencies`: the import engine and sql.js are
vendored inside the package.

## Commands

| Command | What it does |
|---|---|
| `ai-wrapped import [file]` | Import one explicit file, print statistics and personality as JSON. |
| `ai-wrapped import [dir]` | Import every recognised file inside a directory, merged. |
| `ai-wrapped import --auto` | Discover local sources in their standard paths, import everything found, merge at row level. Sources that are not found are skipped honestly and listed in `notFound`. |
| `ai-wrapped list-sources [--json]` | 13 adapters + status + standard path per source + whether it was found on this machine. |
| `ai-wrapped skill [--agent ...] [--project] [--dest ...] [--force]` | Install the skill pack (see above). |
| `ai-wrapped --help` / `--version` | Usage / version. |

Flags for `import`: `--out <file.json>` (write JSON to a file instead of
stdout), `--png <dir>` (render 18 PNGs, see below), `--html <file.html>`
(standalone summary HTML), `--style <style>` (limit PNG to one style),
`--handle <name>` (name shown on cards, default `@you`).
Flags for `--auto`: `--home <dir>` (override home, for testing),
`--downloads <dir>` (override Downloads).

Detection uses file contents, not the file name or extension, exactly like
the site: SQLite magic bytes, ZIP `PK` bytes, JSON/JSONL sniffing, CSV
headers, and Ollama `[GIN]` lines. One platform per file; a file mixing
two platforms is rejected with a clear error. See
`skills/ai-wrapped/SKILL.md` section A1 for the full detection order and
`../docs/ADAPTER-GUIDE.md` for the adapter contract.

## Example outputs (real, from the check run)

```sh
$ TZ=Asia/Jakarta ai-wrapped import chatgpt.zip --out result.json
Written to result.json: 4 request, 106 token (estimated), THE SPECIALIST.
```

`result.json` (trimmed; the full object is in the file):

```json
{
  "tool": "ai-wrapped",
  "version": "0.7.1",
  "command": "import",
  "generatedAt": "2026-12-04T00:00:00.000Z",
  "sources": [
    {
      "platform": "chatgpt",
      "label": "ChatGPT",
      "file": "chatgpt.zip",
      "records": 4,
      "total": 4,
      "tokens": 106,
      "tokensAccuracy": "estimated",
      "costAccuracy": "unavailable",
      "costTotal": null,
      "skipped": [
        { "reason": "branch_off_current_path", "count": 2 },
        { "reason": "unreadable_timestamp", "count": 1 }
      ],
      "notes": ["1 user messages at the end of the current path without an assistant reply do not become rows.", "Token estimated from text (ceil(characters/4)); cost unavailable (flat subscription, the export records no cost).", "Provider null in all rows: ChatGPT does not record a provider."]
    }
  ],
  "stats": { "source": "chatgpt", "year": 2026, "total": 4, "tokens": 106 },
  "personality": { "primary": { "name": "THE SPECIALIST", "score": 0.5385 } },
  "accuracyNotes": ["Total tokens are estimated (computed from text), not recorded counts.", "Cost is not available from this source."]
}
```

Without `--out`, the same JSON goes to stdout (pipe it to `jq`).

```sh
$ TZ=Asia/Jakarta ai-wrapped import --auto --out auto.json
Written to auto.json: 47 request, 42568 token (estimated), THE EXPLORER.
```

(47 requests from 8 sources in the check's fake home: 9Router 22,
Codex 4, Claude Code 3, OpenCode 4, Cursor 4, Ollama 4, LM Studio 2,
ChatGPT 4.)

## Honesty rules (same as the web)

- Three accuracy tiers: `actual` (recorded by the source), `estimated`
  (computed from text / typed in), `unavailable` (the source gives no
  number).
- An estimate is never shown as actual; `unavailable` is never shown as
  0. In JSON, Ollama token sums stay 0 the way the web engine computes
  them, but `tokensAccuracy: "unavailable"` plus `accuracyNotes` say
  "not available", and the CLI one-liner prints "tokens not available",
  not "0 token".
- A cost with a null currency is never shown with a currency symbol.
- Multi-source merge uses conservative accuracy (estimated wins over
  actual). Merged cost is only summed when every cost-bearing source
  uses the same currency; when they differ (e.g. 9Router with no unit +
  OpenRouter USD), merged `costTotal` is `null` and each source's cost
  stays listed. This deviates from the engine's `mergeAdapterResults`,
  which sums blindly (safe in the engine because it is only used for
  one platform at a time).

## Auto-discovery paths (`import --auto`)

| Source | Linux | macOS | Windows |
|---|---|---|---|
| 9Router | `~/.9router/db/data.sqlite` | same | same |
| Codex | `~/.codex/sessions/` (recursive `rollout-*.jsonl`; + `archived_sessions/`) | same | same |
| Claude Code | `~/.claude/projects/` (recursive `*.jsonl`; `subagents/` excluded) | same | same |
| OpenCode | `$XDG_DATA_HOME/opencode/opencode.db` or `~/.local/share/opencode/opencode.db` | same (+ `~/Library/Application Support/opencode/opencode.db` as second candidate) | `%USERPROFILE%\.local\share\opencode\opencode.db` (+ `%LOCALAPPDATA%\opencode\opencode.db`) |
| Cursor | `~/.config/Cursor/User/globalStorage/state.vscdb` | `~/Library/Application Support/Cursor/User/globalStorage/state.vscdb` | `%APPDATA%\Cursor\User\globalStorage\state.vscdb` |
| Ollama | `~/.ollama/logs/server.log` if present; otherwise `journalctl -u ollama` | `~/.ollama/logs/server.log` | `%LOCALAPPDATA%\Ollama\server.log` (+ `server-*.log`) |
| LM Studio | `~/.lmstudio/conversations/` (`*.conversation.json`; + `~/.cache/lm-studio/conversations/` for old builds; `~/.lmstudio-home-pointer` honoured) | same | `%USERPROFILE%\.lmstudio\conversations` |
| ChatGPT, Claude, Gemini, OpenRouter, LiteLLM | No standard path; only `~/Downloads` candidates by known filename, labelled candidates | same | same |
| Generic | No standard path, never guessed | same | same |

Two corrections to older assumptions, proven from sources (full
citations in the V0.7 CLI check report, not included in this package):

- **Cursor:** since Cursor 3.0 (April 2026) the canonical database is
  `User/globalStorage/state.vscdb`; `workspaceStorage/*/state.vscdb`
  is legacy pre-3.0 metadata and is only used as a fallback.
- **Ollama:** `~/.ollama/logs/server.log` only exists for the macOS app
  (and Windows). A Linux systemd install has no log file at all; its
  logs live in the journal (`journalctl -u ollama`).

Linux paths are proven in the sandbox. macOS/Windows paths come from
official docs only and are labelled untested on those systems. The
`journalctl` path is also untested (no ollama unit in the sandbox).

Env overrides honoured: `CODEX_HOME`, `OPENCODE_DB`, `XDG_DATA_HOME`,
`CURSOR_DATA_PATH`, `AI_WRAPPED_CHROMIUM`, `AI_WRAPPED_PLAYWRIGHT_CORE`.

## Card PNG (`--png <dir>`)

Renders through the page's own export path in headless Chromium
(`downloadCardPNG` / story / personality), so PNG numbers equal the web
numbers by construction. One run produces 18 files:

- 8 main cards `ai-wrapped-<year>-<style>.png` (1080x1350),
- 8 9:16 stories `ai-wrapped-<year>-story-<style>.png` (1080x1920),
- `ai-wrapped-<year>-personality.png` (1080x1350) +
  `ai-wrapped-<year>-personality-story.png` (1080x1920).

Styles: `bento headline poster og brutalist terminal cybernetic swiss`
(`--style` limits to one style). The QR on every card decodes to
`https://aiwrapped.meowlabs.id/` (proven on all 18 files, both paths:
single file and `--auto`).

Package cost of PNG:

- `playwright-core` is an `optionalDependency` (~8.4 MB installed,
  v1.55.1). It does **not** bundle a browser.
- Chromium is resolved in order: env `AI_WRAPPED_CHROMIUM` →
  `~/.cache/ms-playwright/chromium-*/chrome-linux/chrome` (also
  `chromium_headless_shell-*`) → system Chromium on PATH → macOS/Windows
  Chrome. If none is found, `--png` fails honestly with instructions;
  stats JSON + HTML preview still work.
- If you have no Chromium at all: `npx playwright install chromium`
  (one-time network, ~160 MB download) or install system Chromium. The
  full `playwright` package is not used in v1 because of install weight;
  recorded as an option.

Note: the source pill on cards follows `stats.source` since the V0.7
merge (`SOURCE_PILL` in the page template): demo/9Router shows
"9ROUTER", other platforms show their uppercase label ("CODEX",
"CLAUDE CODE", "LM STUDIO"), manual shows "MANUAL", generic shows
"GENERIC", and a merged multi-source import shows "MERGED". PNGs
reproduce the page as-is, so CLI cards now carry the honest label.

## HTML preview (`--html <file>`)

A standalone summary HTML (sources table + tiers + import notes). Not
the full card page; the full card page only exists in the browser / via
PNG.

## Timezone

Hour/day/streak statistics use the process's local timezone. Match the
web: `TZ=Asia/Jakarta ai-wrapped import ...`.

## Proven limits

Proven (V0.7 CLI check suite, 88 checks):

- 24 fixtures across all adapters: numbers + tiers identical to the web
  (numbers identical to the web engine checks).
- Merge of 15 sources: totals/tokens equal the sum of singles;
  mixed-currency cost becomes null + a note; a USD-only merge sums.
- `import --auto` in a fake home finds 8/8 sources, total 47.
- PNG 18 files x 2 paths, dimensions + QR all correct.
- `npm pack` + `npm i -g` from the local tarball in a clean directory.

Not yet tested / guesses:

- macOS/Windows paths (docs only), real-Linux `journalctl` Ollama,
  a real `opencode.db` (fixtures only), real exports from
  ChatGPT/Claude/Gemini/OpenRouter/LiteLLM (synthetic fixtures only),
  QR scanned with a physical phone camera (offline decode only).
- The bundled skill snapshot is the CLI version, synced at the V0.7
  merge (sha256 `847d567095fd...`, identical to the canonical
  `skills/ai-wrapped/SKILL.md`); the V0.8 repack verified it again.
  It is not the web version.
- Publishing needs Arya's npm account (see below).

## How it works

```js
const engine = require("../engine/ai-wrapped-engine.js");
// SQLite only: init the vendored sql.js, then engine.setSQL(instance).
// const stats = await engine.importFile(buffer, fileName);
// const personality = engine.computePersonality(stats);
```

Single-file import uses `importFile` directly (the proven path).
Multi-source merge replays routing at row level (`rowsForFile`, a
mirror of `routeImport` using only exported engine functions) plus one
documented row reconstruction for 9Router (its rows are internal to
`parseDB`); equivalence with `importFile` is asserted per fixture in
the check suite. The engine file itself is never modified.

The engine exports 111 names (`importFile`, `routeImport`,
`computeStats`, `computePersonality`, `parseDB`, `parseTs`,
`ADAPTER_STATUS`, `ADAPTER_META`, `setSQL`, `getSQL`, 13 adapters, and
helpers). Full contract: `../docs/ADAPTER-GUIDE.md`.

## Verifying the package (before publish)

From a clean directory, as decided in the V0.7 diagnosis:

```sh
npm pack
npm i -g ./meowlabs-ai-wrapped-*.tgz
ai-wrapped list-sources
```

This check was run in V0.8 (V0.8 check report, not included in this package): tarball install
in a clean prefix works, `import`/`list-sources`/`skill` pass, and
`--png` works when a Chromium is present. Publishing needs Arya's npm
account and 2FA if enabled. The Worker 3 skill swap is done: the
bundled snapshot is the CLI version since the V0.7 merge (see Proven
limits). Do not publish from this round.

Publish command, ready to run once unblocked:

```sh
cd ai-wrapped/cli
npm publish --access public
```

Advertised install after publish: `npm i -g @meowlabs-id/ai-wrapped`
(binary `ai-wrapped`). Names checked and not used: `ai-wrapped`
(taken by an unrelated product, v1.9.0), `aiwrapped`, `wrapped-ai`.
The scoped name was chosen in V0.9 as `@meowlabs/ai-wrapped` and renamed to `@meowlabs-id/ai-wrapped` in V0.10, because the npm org `@meowlabs` belongs to MeowPass.

## Links

- Site: https://aiwrapped.meowlabs.id/
- Agent skill pack: `../docs/skills/ai-wrapped/SKILL.md`
- Short docs: `../docs/llms.txt`
- Full docs: `../docs/llms-full.txt`
- Adapter guide: `../docs/ADAPTER-GUIDE.md`
- Adapter and engine contract: `../docs/ADAPTER-GUIDE.md`
- CLI check suite: V0.7 check suite (88 checks, 0 fail, 4 Dec 2026), not included in this package.
