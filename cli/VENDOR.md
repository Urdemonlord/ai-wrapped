# Vendored files (@meowlabs-id/ai-wrapped)

Do not edit files in `vendor/`. They are byte-identical copies of proven
sources; re-copy them when the source changes.

| File | Source | sha256 (copy == source) |
|---|---|---|
| `vendor/engine/ai-wrapped-engine.js` | `ai-wrapped/engine/ai-wrapped-engine.js` (Worker 1) | `b4b3c757be04aa8a13336a772e46ebcab7cdfc012b213635233c99be4e9021e8` |
| `vendor/site/sql-wasm.js`, `sql-wasm.wasm` | `deploy-gen/sql-wasm.js`, `sql-wasm.wasm` | js `694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3` |
| `vendor/site/` | `deploy-test/` minus `harness.html`, `harness-r.html`, `index.html.gz` | built page + fonts + vendor scripts, for headless PNG render; `index.html` sha256 `38283053351ad4da6472846231c4fc5b5c9dad89160c5bc61f6193a184be08fe` (V0.7 merge build, pill sumber per `stats.source`) |

Dedup (merge V0.7): `vendor/sql/` dihapus, isinya byte-identik dengan
`vendor/site/sql-wasm.js` + `.wasm`. `lib/engine.js` require sql.js dari
`../vendor/site/sql-wasm.js`; wasm di-resolve dari direktori yang sama,
terbukti `parseDB` 22/11760 dan `importSingle` 9Router 22/11760.

`skills/ai-wrapped/SKILL.md` is a snapshot of
`ai-wrapped/skills/ai-wrapped/SKILL.md` (Worker 3 CLI version, synced at
merge V0.7, re-synced V0.10 rename). sha256 `406eab6172a04f9b084c8d88d909421badb704a1a808efaa2173fe2778411742`
(62.575 byte, sama dengan kanonik).

Shasum tarball TIDAK dicatat di file ini (pencatatan dihapus V0.10,
4 Des 2026): `npm pack` tidak deterministik (mtime ikut ke arsip), jadi
mencatat sha tarball di dalam file yang ikut di-pack menciptakan loop
pack, catat, pack-ulang tanpa henti. Sha tarball tiap ronde dicatat
hanya di laporan ronde. Uji `npm i -g` dari tarball di prefix
terisolasi: lihat `work/v08/REPORT.md` dan `work/v10/repack/REPORT.md`.
Catatan: VENDOR.md DI DALAM tarball V0.10 masih mengutip shasum lama
(`1330b283...` / `f7fcba75...`) dan snapshot skill lama (`cd8b30e0...`),
karena file itu di-pack sebelum edit ini dan tidak di-repack sesudahnya,
sengaja, supaya loop tidak terulang.
