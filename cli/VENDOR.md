# Vendored files (@meowlabs-id/ai-wrapped)

Do not edit files in `vendor/`. They are byte-identical copies of proven
sources; re-copy them when the source changes.

| File | Source | sha256 (copy == source) |
|---|---|---|
| `vendor/engine/ai-wrapped-engine.js` | `ai-wrapped/engine/ai-wrapped-engine.js` (Worker 1) | `6f1e8d93b13f525b7422c3f2676875fea60e07cd192a65bfe95e66a6dd1ca17e` |
| `vendor/site/sql-wasm.js`, `sql-wasm.wasm` | `deploy-gen/sql-wasm.js`, `sql-wasm.wasm` | js `694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3` |
| `vendor/site/` | `deploy-test/` minus `harness.html`, `harness-r.html`, `index.html.gz` | built page + fonts + vendor scripts, for headless PNG render; `index.html` sha256 `38283053351ad4da6472846231c4fc5b5c9dad89160c5bc61f6193a184be08fe` (V0.7 merge build, source pill per `stats.source`) |

Dedup (V0.7 merge): `vendor/sql/` removed, its contents byte-identical to
`vendor/site/sql-wasm.js` + `.wasm`. `lib/engine.js` requires sql.js from
`../vendor/site/sql-wasm.js`; the wasm resolves from the same directory,
proven by `parseDB` 22/11760 and `importSingle` 9Router 22/11760.

`skills/ai-wrapped/SKILL.md` is a snapshot of
`ai-wrapped/skills/ai-wrapped/SKILL.md` (Worker 3 CLI version, synced at
merge V0.7, re-synced V0.10 rename). sha256 `847d567095fdccdf3f78b7945a7997589b808ee61dc7845fb49072b976adeade`
(62.410 byte, same as canonical).

Tarball shasums are NOT recorded in this file (recording removed in V0.10,
4 Dec 2026): `npm pack` is not deterministic (mtime goes into the archive), so
recording a tarball sha inside a file that gets packed creates an endless
pack, record, repack loop. Each round's tarball sha is recorded only in that
round's report. `npm i -g` test from a tarball in an isolated prefix: see
`work/v08/REPORT.md` and `work/v10/repack/REPORT.md`.
Note: VENDOR.md INSIDE the V0.10 tarball still cites the old shasums
(`1330b283...` / `f7fcba75...`) and the old skill snapshot (`cd8b30e0...`),
because that file was packed before this edit and not repacked after,
deliberately, so the loop does not repeat.
