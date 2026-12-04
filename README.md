# AI Wrapped

Your AI usage, wrapped. Import usage exports from 13 sources, get stats,
a personality, and shareable cards. Local-first: your data never leaves
your machine. No server, no API key.

Live site: https://aiwrapped.meowlabs.id/

## Install the CLI

```sh
npm i -g @meowlabs-id/ai-wrapped
ai-wrapped --version
ai-wrapped list-sources
ai-wrapped import <file>
```

## Watch the name

The npm name `ai-wrapped` is already taken by an unrelated product
(v1.9.0, a desktop app). This package ships under the scoped name
`@meowlabs-id/ai-wrapped`, with the binary still called `ai-wrapped`.
Do not install `ai-wrapped` from npm without the scope.

## Sources (13 adapters)

9Router, ChatGPT, Claude, OpenCode, Gemini, Codex, Claude Code,
OpenRouter, LiteLLM, Cursor, Ollama, LM Studio, and generic JSON/CSV.
See `docs/ADAPTER-GUIDE.md` for the export format of each source, and
`docs/DATA-SCHEMA.md` for the shared schema.

## Build the web app

```sh
python3 build.py
```

This writes `deploy-gen/index.html` (and `deploy-test/index.html` for
local checks) from `generator.html`, `bento.html`, and
`engine/ai-wrapped-engine.js`. Serve the repo root with any static
server, or open `deploy-gen/index.html` after the build. The page
accepts a 9Router `data.sqlite` upload in the browser, or manual input,
and renders the same cards the CLI exports.

## Layout

- `generator.html`, `bento.html`, `arya.html`: web templates.
- `build.py`: web build, no dependencies beyond Python 3.
- `engine/ai-wrapped-engine.js`: the shared engine used by the web
  page and the CLI.
- `cli/`: the npm package `@meowlabs-id/ai-wrapped` (bin, lib, vendor,
  skills). See `cli/README.md`.
- `docs/`: design doc, data schema, adapter guide, export formats,
  and the canonical agent skill in `docs/skills/ai-wrapped/SKILL.md`.
- `gallery/gallery.json`: public gallery list, empty by default.

One note on the skill: `cli/skills/ai-wrapped/SKILL.md` is the snapshot
shipped inside the npm package, while `docs/skills/ai-wrapped/SKILL.md`
is the canonical skill. They can drift by a version; the docs copy is
the one to edit.

## Honesty rules

- The CLI never uploads your data anywhere. Imports run locally, and
  the `--png` render uses a local headless browser.
- Card numbers come from your own export files. If an export is
  incomplete, the CLI says so instead of guessing.
- The vendored site snapshot in `cli/vendor/site/` is the V0.7 build,
  while the web app in this repo is newer. Card rendering in the CLI
  uses that snapshot until the next release re-syncs it.

## License

MIT, Copyright (c) 2026 Meow Labs. See `LICENSE`.
