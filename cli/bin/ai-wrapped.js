#!/usr/bin/env node
/* ai-wrapped CLI.
   Local-first: tidak mengunggah apa pun, tidak butuh server, tidak butuh
   API key. Membaca file lokal, menghitung statistik + personality dari
   ai-wrapped-engine.js, dan (bila diminta) merender kartu PNG lewat
   jalur ekspor halaman di headless Chromium.
   Perintah: import, list-sources, skill. Lihat --help. */
"use strict";
const fs = require("fs");
const path = require("path");

const pkg = require("../package.json");
const VERSION = pkg.version;
const core = require("../lib/engine.js");
const disc = require("../lib/discovery.js");
const render = require("../lib/render.js");
const skillLib = require("../lib/skill.js");
const out = require("../lib/output.js");

const SITE_DIR = path.join(__dirname, "..", "vendor", "site");
const KNOWN_EXT = [".jsonl", ".conversation.json", ".db", ".sqlite", ".sqlite3", ".vscdb", ".log", ".csv", ".json", ".zip"];

function fail(msg, code) {
  console.error("ai-wrapped: " + msg);
  process.exit(code || 1);
}
function parseArgs(argv) {
  const args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { args._.push(...argv.slice(i + 1)); break; }
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const eq = key.indexOf("=");
      if (eq >= 0) args.flags[key.slice(0, eq)] = key.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) args.flags[key] = argv[++i];
      else args.flags[key] = true;
    } else if (a.startsWith("-") && a.length > 1) {
      args.flags[a.slice(1)] = true;
    } else args._.push(a);
  }
  return args;
}
function help() {
  console.log([
    "ai-wrapped " + VERSION + " - AI Wrapped in the terminal (local-first)",
    "",
    "Usage:",
    "  ai-wrapped import <file> [--out <file.json>] [--png <dir>] [--html <file.html>] [--style <style>] [--handle <name>]",
    "  ai-wrapped import <dir>                      import every recognised file inside the directory",
    "  ai-wrapped import --auto [--home <dir>] [--downloads <dir>] [--out ...] [--png <dir>] [--html ...]",
    "  ai-wrapped list-sources [--json]             13 adapters + status + standard path per source",
    "  ai-wrapped skill [--agent <claude-code|codex|opencode>] [--project] [--dest <dir>] [--force]",
    "  ai-wrapped --help | --version",
    "",
    "import: read one export file (contents are detected, not the name),",
    "  compute statistics + personality, print JSON to stdout.",
    "  --out writes JSON to a file. --png renders 8 cards + 8 stories + 2 personality",
    "  through the page export path (needs playwright-core + Chromium).",
    "  --html writes a standalone HTML summary. --style limits PNGs to one style.",
    "  --handle name shown on cards (default @you).",
    "import --auto: scan each source's standard paths in home, merging",
    "  everything found (row level; conservative accuracy, cost only",
    "  summed when currencies match). --home overrides home for testing.",
    "list-sources: status of each adapter and whether its standard path was found",
    "  on this machine. macOS/Windows from docs only (untested on those OSes).",
    "skill: install the ai-wrapped skill to the standard agent locations.",
    "  Identical content is skipped; a different ai-wrapped skill with",
    "  different content is not overwritten (exit code 1); use --force to overwrite,",
    "  or delete/move it first.",
    "",
    "Timezone: hour/day/streak statistics use the process's local timezone.",
    "  Match the web: TZ=Asia/Jakarta ai-wrapped import ...",
    "npm package name: @meowlabs-id/ai-wrapped (the name ai-wrapped is already taken by someone else).",
    "  Install: npm i -g @meowlabs-id/ai-wrapped",
  ].join("\n"));
}

function perSourceStats(result) {
  const stats = core.eng.computeStats(result.rows);
  const cost = core.sourceCost(result);
  stats.source = result.platform;
  stats.tokensAccuracy = core.resolveAccuracy(result.report, result.platform, "tokensAccuracy");
  stats.costAccuracy = cost.costAccuracy;
  stats.costTotal = cost.costTotal;
  stats.costCurrency = cost.costCurrency;
  stats.hasRealProviders = stats.uniqueProviders > 0;
  stats.importReport = result.report;
  return stats;
}

function collectDirFiles(dir) {
  const found = [];
  const walk = function (d) {
    let items;
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    items.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    for (const it of items) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) { if (it.name !== "subagents") walk(p); }
      else if (it.isFile()) {
        const low = it.name.toLowerCase();
        if (KNOWN_EXT.some(function (e) { return low.endsWith(e); }) || low === "server.log") found.push(p);
      }
    }
  };
  walk(dir);
  return found;
}

async function importOneFile(file) {
  const buf = fs.readFileSync(file);
  const stats = await core.importSingle(buf, path.basename(file));
  const personality = core.eng.computePersonality(stats);
  const result = {
    platform: stats.source,
    label: core.labelOf(stats.source),
    file: file,
    rows: [],
    report: stats.importReport || {},
    costTotal: stats.costTotal,
    costCurrency: stats.costCurrency || null,
    tokensAccuracy: stats.tokensAccuracy,
    costAccuracy: stats.costAccuracy,
  };
  return { results: [result], stats: stats, personality: personality, single: true };
}

async function importMany(files) {
  // files: [{file, buf?, journalText?}] -> rows per file -> merge.
  const results = [];
  const errors = [];
  for (const f of files) {
    try {
      const buf = f.buf || fs.readFileSync(f.file);
      const r = await core.rowsForFile(buf, path.basename(f.file));
      results.push({
        platform: r.platform, label: core.labelOf(r.platform),
        file: f.file, rows: r.rows, report: r.report,
        costTotal: (r.report && typeof r.report.costTotal === "number") ? r.report.costTotal : null,
        costCurrency: (r.report && r.report.costCurrency) || null,
        tokensAccuracy: core.resolveAccuracy(r.report, r.platform, "tokensAccuracy"),
        costAccuracy: core.sourceCost({ platform: r.platform, report: r.report }).costAccuracy,
        via: f.via || null,
      });
    } catch (e) {
      errors.push({ file: f.file, error: String(e.message || e) });
    }
  }
  if (!results.length) {
    const msg = errors.length
      ? "No files imported successfully:\n" + errors.map(function (e) { return "  " + e.file + ": " + e.error; }).join("\n")
      : "No files could be imported.";
    throw new Error(msg);
  }
  const merged = core.mergeSources(results);
  const sources = results.map(function (r) {
    const st = perSourceStats(r);
    const s = out.sourceSummary(r, st);
    s.via = r.via || null;
    return s;
  });
  return { results: results, sources: sources, stats: merged.stats, personality: merged.personality, errors: errors, single: false };
}

async function cmdImport(args) {
  const flags = args.flags;
  const target = args._[0];
  let bundle;
  let notFound = null, candidates = null;

  if (flags.auto) {
    if (target) fail("import --auto takes no file argument.");
    const res = disc.scan({ home: flags.home || null, downloads: flags.downloads || null });
    notFound = res.notFound.map(function (n) { return { source: n.source, label: n.label, checked: n.checked }; });
    candidates = res.candidates;
    const files = [];
    for (const f of res.found) {
      if (f.journalText) files.push({ file: f.file, buf: Buffer.from(f.journalText, "utf8"), via: f.via });
      else files.push({ file: f.file, via: f.via });
    }
    for (const c of res.candidates) files.push({ file: c.file, via: "candidate ~/Downloads (" + c.match + ")" });
    if (!files.length) {
      fail("No sources found in standard paths.\n"
        + "Checked:\n"
        + notFound.map(function (n) { return "  " + n.label + ": " + (n.checked[0] || "(no path)") + (n.checked.length > 1 ? " (+" + (n.checked.length - 1) + " more)" : ""); }).join("\n")
        + "\nSee full paths: ai-wrapped list-sources");
    }
    bundle = await importMany(files);
    bundle.notFound = notFound;
    bundle.candidates = candidates;
  } else {
    if (!target) fail("import needs one file/directory argument, or --auto. See --help.");
    let st;
    try { st = fs.statSync(target); } catch (e) { fail("File not found: " + target); }
    if (st.isDirectory()) {
      const files = collectDirFiles(target);
      if (!files.length) fail("Directory contains no recognised files: " + target);
      bundle = await importMany(files.map(function (f) { return { file: f }; }));
    } else {
      bundle = await importOneFile(target);
      bundle.sources = [out.sourceSummary(bundle.results[0], bundle.stats)];
    }
  }

  const envelope = out.buildEnvelope({
    version: VERSION,
    command: "import" + (flags.auto ? " --auto" : ""),
    sources: bundle.sources,
    stats: bundle.stats,
    personality: bundle.personality,
    notFound: bundle.notFound || null,
    candidates: bundle.candidates || null,
    errors: bundle.errors || null,
  });

  if (flags.png) {
    const styles = flags.style ? [String(flags.style)] : null;
    if (styles && render.CARD_STYLES.indexOf(styles[0]) < 0)
      fail("Unknown style: " + styles[0] + ". Choices: " + render.CARD_STYLES.join(", "));
    try {
      const png = await render.renderPngs({
        stats: bundle.stats,
        sourceFile: bundle.single ? target : null,
        outDir: String(flags.png),
        styles: styles,
        handle: flags.handle ? String(flags.handle) : "@you",
        siteDir: SITE_DIR,
      });
      envelope.png = { dir: String(flags.png), chromium: png.chromium, files: png.files };
    } catch (e) {
      envelope.png = null;
      envelope.errors = (envelope.errors || []).concat([{ file: "--png", error: String(e.message || e) }]);
      console.error("ai-wrapped: PNG failed: " + (e.message || e));
    }
  }
  if (flags.html) {
    render.writePreviewHtml(envelope, String(flags.html));
    envelope.html = String(flags.html);
  }
  const json = JSON.stringify(envelope, null, 2);
  if (flags.out) {
    fs.writeFileSync(String(flags.out), json + "\n");
    const s = envelope.stats || {};
    const tokStr = s.tokensAccuracy === "unavailable" ? "tokens not available" : (s.tokens == null ? "?" : s.tokens) + " token (" + (s.tokensAccuracy || "?") + ")";
    console.log("Written to " + flags.out + ": " + (s.total == null ? "?" : s.total) + " request, "
      + tokStr + ", "
      + (envelope.personality && envelope.personality.primary ? envelope.personality.primary.name : "no personality") + ".");
  } else {
    console.log(json);
  }
}

function cmdListSources(args) {
  const res = disc.scan({});
  const foundById = {};
  for (const f of res.found) {
    if (!foundById[f.source]) foundById[f.source] = [];
    foundById[f.source].push(f.file);
  }
  const rows = disc.describeSources(process.platform).map(function (d) {
    const mine = (d.paths || []).filter(function (p) { return p.os === process.platform || p.os === "all"; });
    return {
      id: d.id, label: d.label, status: d.status, kind: d.kind,
      standardPaths: mine.map(function (p) { return p.path; }),
      found: foundById[d.id] || [],
      note: d.note,
    };
  });
  if (args.flags.json) {
    console.log(JSON.stringify({ tool: "ai-wrapped", version: VERSION, platform: process.platform, home: res.home, sources: rows }, null, 2));
    return;
  }
  console.log("ai-wrapped list-sources (" + process.platform + ", home " + res.home + ")");
  console.log("");
  for (const r of rows) {
    console.log(r.label + " (" + r.id + ") - " + r.status);
    for (const p of r.standardPaths) console.log("  path: " + p);
    if (r.found.length) for (const f of r.found) console.log("  found: " + f);
    else console.log("  found: none");
    console.log("  " + r.note);
  }
  if (res.candidates.length) {
    console.log("");
    console.log("Candidates in ~/Downloads (not standard paths, contents not guaranteed to match):");
    for (const c of res.candidates) console.log("  " + c.source + ": " + c.file + " (" + c.match + ")");
  }
}

function cmdSkill(args) {
  const sub = args._[0];
  if (sub && sub !== "install") fail("Unknown skill command: " + sub + ". Usage: ai-wrapped skill [--agent ...] [--project]");
  // --dest: HANYA pasang ke direktori yang diminta (untuk pengujian).
  // Aturan konflik yang sama: isi berbeda tidak ditimpa tanpa --force.
  if (args.flags.dest) {
    const destDir = String(args.flags.dest);
    const dest = path.join(destDir, "SKILL.md");
    const crypto = require("crypto");
    const sha = function (b) { return crypto.createHash("sha256").update(b).digest("hex"); };
    const content = fs.readFileSync(skillLib.SKILL_FILE);
    if (fs.existsSync(dest) && sha(fs.readFileSync(dest)) === sha(content)) {
      console.log("ai-wrapped skill " + skillLib.SKILL_NAME);
      console.log("  custom [dest] " + dest + " - unchanged");
      return;
    }
    if (fs.existsSync(dest) && !args.flags.force) {
      console.error("ai-wrapped: a different skill named ai-wrapped already exists at " + dest + " with different content; not overwritten. Delete/move it first, or use --force.");
      process.exit(1);
    }
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(skillLib.SKILL_FILE, dest);
    const res = { skill: skillLib.SKILL_NAME, results: [{ agent: "custom", scope: "dest", dir: destDir, file: dest, status: "installed" }] };
    if (args.flags.json) { console.log(JSON.stringify({ tool: "ai-wrapped", version: VERSION, command: "skill", ...res }, null, 2)); return; }
    console.log("ai-wrapped skill " + res.skill);
    console.log("  custom [dest] " + dest + " - installed");
    return;
  }
  const res = skillLib.installSkill({
    agent: args.flags.agent || null,
    project: !!args.flags.project,
    force: !!args.flags.force,
    cwd: process.cwd(),
  });
  if (args.flags.json) {
    console.log(JSON.stringify({ tool: "ai-wrapped", version: VERSION, command: "skill", ...res }, null, 2));
    return;
  }
  console.log("ai-wrapped skill " + res.skill + " (sha256 " + res.sha256.slice(0, 12) + "...)");
  for (const r of res.results) {
    console.log("  " + r.agent + " [" + r.scope + "] " + r.file + " - " + r.status + (r.error ? " (" + r.error + ")" : ""));
  }
  if (res.conflicts && res.conflicts.length) {
    console.error("ai-wrapped: a different skill named ai-wrapped already exists with different content at:");
    for (const c of res.conflicts) console.error("  " + c);
    console.error("Not overwritten. Delete/move it first, or use --force to overwrite.");
    process.exit(1);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.flags.help || args.flags.h || args._[0] === "help") { help(); return; }
  if (args.flags.version || args.flags.v) { console.log("ai-wrapped " + VERSION); return; }
  const cmd = args._[0];
  if (!cmd) { help(); return; }
  if (cmd === "import") { args._ = args._.slice(1); await cmdImport(args); return; }
  if (cmd === "list-sources") { await cmdListSources(args); return; }
  if (cmd === "skill") { args._ = args._.slice(1); cmdSkill(args); return; }
  fail("Unknown command: " + cmd + ". See --help.");
}

main().catch(function (e) {
  console.error("ai-wrapped: " + (e && e.message ? e.message : e));
  process.exit(1);
});
