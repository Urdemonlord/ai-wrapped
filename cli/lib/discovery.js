#!/usr/bin/env node
/* ai-wrapped CLI: auto-discovery path standar tiap sumber.
   Linux dibuktikan di sandbox; macOS/Windows hanya dari docs resmi dan
   dilabeli belum teruji di OS itu (lihat README + REPORT Worker 2).
   Dua koreksi terhadap DIAGNOSIS §5 didokumentasikan di sini:
   - Cursor: globalStorage/state.vscdb kanonik sejak Cursor 3.0;
     workspaceStorage per-workspace state.vscdb hanya fallback legacy pra-3.0.
   - Ollama: ~/.ollama/logs/server.log hanya aplikasi macOS; Linux
     systemd tidak punya file log (journalctl); Windows
     %LOCALAPPDATA%\Ollama\server.log.
   Yang tidak ditemukan dilewati dengan jujur, tidak ditebak.
*/
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");

function homeDir(opts) {
  return (opts && opts.home) || os.homedir();
}
function joinHome(home, rel) {
  return path.join(home, ...rel.split("/"));
}
function exists(p) {
  try { return fs.existsSync(p); } catch (e) { return false; }
}
function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch (e) { return false; }
}
function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch (e) { return false; }
}
function walkDir(dir, pred, out) {
  out = out || [];
  let items;
  try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  items.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  for (const it of items) {
    const p = path.join(dir, it.name);
    if (it.isDirectory()) {
      if (it.name === "subagents") continue; // transkrip subagent tidak ikut (keputusan adapter V0.3)
      walkDir(p, pred, out);
    } else if (it.isFile() && pred(it.name, p)) out.push(p);
  }
  return out;
}

/* Satu sumber, satu/lebih lokasi kanonik per OS. `rel` relatif ke home.
   `kind`: file | dir (pindai rekursif) | journal (khusus Ollama Linux)
   | candidate (hanya ~/Downloads, bukan path standar) | none. */
const SOURCES = [
  {
    id: "9router", label: "9Router", kind: "file",
    rel: { linux: [".9router/db/data.sqlite"], darwin: [".9router/db/data.sqlite"], win32: [".9router/db/data.sqlite"] },
    note: "Database gateway 9Router. Path sama di semua OS (home user).",
  },
  {
    id: "codex", label: "Codex", kind: "dir",
    rel: { linux: [".codex/sessions", ".codex/archived_sessions"], darwin: [".codex/sessions", ".codex/archived_sessions"], win32: [".codex/sessions", ".codex/archived_sessions"] },
    match: /^rollout-.*\.jsonl$/,
    env: "CODEX_HOME",
    note: "Rollout JSONL. $CODEX_HOME mengganti ~/.codex bila diset.",
  },
  {
    id: "claudecode", label: "Claude Code", kind: "dir",
    rel: { linux: [".claude/projects"], darwin: [".claude/projects"], win32: [".claude/projects"] },
    match: /\.jsonl$/,
    note: "Transkrip JSONL per sesi. Folder subagents/ dikecualikan.",
  },
  {
    id: "opencode", label: "OpenCode", kind: "file",
    rel: {
      linux: [".local/share/opencode/opencode.db"],
      darwin: [".local/share/opencode/opencode.db", "Library/Application Support/opencode/opencode.db"],
      win32: [".local/share/opencode/opencode.db", "AppData/Local/opencode/opencode.db"],
    },
    env: "OPENCODE_DB",
    xdg: "XDG_DATA_HOME",
    note: "$XDG_DATA_HOME/opencode/opencode.db bila XDG diset; OPENCODE_DB menimpa nama/path file.",
  },
  {
    id: "cursor", label: "Cursor", kind: "file",
    rel: {
      linux: [".config/Cursor/User/globalStorage/state.vscdb"],
      darwin: ["Library/Application Support/Cursor/User/globalStorage/state.vscdb"],
      win32: ["AppData/Roaming/Cursor/User/globalStorage/state.vscdb"],
    },
    legacyGlob: {
      linux: [".config/Cursor/User/workspaceStorage"],
      darwin: ["Library/Application Support/Cursor/User/workspaceStorage"],
      win32: ["AppData/Roaming/Cursor/User/workspaceStorage"],
    },
    env: "CURSOR_DATA_PATH",
    note: "Kanonik sejak Cursor 3.0: User/globalStorage/state.vscdb. workspaceStorage/*/state.vscdb hanya legacy pra-3.0.",
  },
  {
    id: "ollama", label: "Ollama", kind: "file",
    rel: {
      linux: [".ollama/logs/server.log"],
      darwin: [".ollama/logs/server.log"],
      win32: ["AppData/Local/Ollama/server.log"],
    },
    rotated: true,
    journal: true,
    note: "server.log hanya file di aplikasi macOS (dan Windows). Linux systemd: tidak ada file, pakai journalctl -u ollama.",
  },
  {
    id: "lmstudio", label: "LM Studio", kind: "dir",
    rel: {
      linux: [".lmstudio/conversations", ".cache/lm-studio/conversations"],
      darwin: [".lmstudio/conversations", ".cache/lm-studio/conversations"],
      win32: [".lmstudio/conversations"],
    },
    match: /\.conversation\.json$/,
    pointer: ".lmstudio-home-pointer",
    note: "Docs resmi LM Studio. Build lama memakai ~/.cache/lm-studio/conversations/. File pointer home dihormati bila ada.",
  },
  { id: "chatgpt", label: "ChatGPT", kind: "candidate", note: "Tidak ada path standar; hanya kandidat ~/Downloads." },
  { id: "claude", label: "Claude", kind: "candidate", note: "Tidak ada path standar; hanya kandidat ~/Downloads." },
  { id: "gemini", label: "Gemini", kind: "candidate", note: "Tidak ada path standar; hanya kandidat ~/Downloads." },
  { id: "openrouter", label: "OpenRouter", kind: "candidate", note: "Tidak ada path standar; hanya kandidat ~/Downloads." },
  { id: "litellm", label: "LiteLLM", kind: "candidate", note: "Tidak ada path standar; hanya kandidat ~/Downloads." },
  { id: "generic", label: "File generik", kind: "none", note: "Tidak ada path standar; tidak ditebak." },
];

/* Pola nama file ekspor yang dikenal di ~/Downloads. Ini KANDIDAT,
   bukan kepastian: nama cocok belum berarti isi cocok (deteksi tetap
   dari isi file saat impor). */
const DOWNLOAD_PATTERNS = [
  { platform: "chatgpt", re: /chatgpt/i, ext: [".zip"], desc: "nama mengandung chatgpt + .zip" },
  { platform: "chatgpt", re: /^conversations(-\d+)?\.json$/i, ext: [], desc: "conversations.json" },
  { platform: "claude", re: /claude/i, ext: [".zip"], desc: "nama mengandung claude + .zip" },
  { platform: "claude", re: /^usage\.json$/i, ext: [], desc: "usage.json" },
  { platform: "gemini", re: /takeout/i, ext: [".zip"], desc: "nama mengandung takeout + .zip" },
  { platform: "gemini", re: /^MyActivity\.json$/i, ext: [], desc: "MyActivity.json" },
  { platform: "gemini", re: /gemini/i, ext: [".zip"], desc: "nama mengandung gemini + .zip" },
  { platform: "openrouter", re: /openrouter/i, ext: [".csv", ".json"], desc: "nama mengandung openrouter + .csv/.json" },
  { platform: "litellm", re: /litellm/i, ext: [".csv", ".json"], desc: "nama mengandung litellm + .csv/.json" },
  { platform: "litellm", re: /spend/i, ext: [".csv", ".json"], desc: "nama mengandung spend + .csv/.json" },
];

function platformPaths(src, platform) {
  const list = (src.rel && src.rel[platform]) || [];
  return list.map(function (r) { return { rel: r, os: platform }; });
}

function findOllamaJournal() {
  // Linux systemd: log tidak ada sebagai file. Ekspor journal ke teks
  // dengan -o cat supaya baris [GIN] mulai di kolom 0 (yang dipindai
  // adapter). Best-effort: gagal = dilewati, bukan error.
  try {
    const out = execFileSync("journalctl", ["-u", "ollama", "--no-pager", "-o", "cat"],
      { encoding: "utf8", timeout: 15000, maxBuffer: 64 * 1024 * 1024 });
    if (out && out.indexOf("[GIN]") >= 0) return { ok: true, text: out };
    return { ok: false, reason: "journalctl -u ollama tidak berisi baris [GIN]" };
  } catch (e) {
    return { ok: false, reason: "journalctl tidak tersedia / unit ollama tidak ada (" + (e.status || e.code || "gagal") + ")" };
  }
}

function scan(opts) {
  opts = opts || {};
  const home = homeDir(opts);
  const platform = process.platform;
  const found = [];      // {source, file, via}
  const notFound = [];   // {source, checked: [path tampil]}
  const candidates = []; // {source, file, match}
  let journal = null;

  for (const src of SOURCES) {
    if (src.kind === "none" || src.kind === "candidate") continue;
    const checked = [];
    let hits = [];
    if (src.kind === "file") {
      // Override env (file penuh atau dir User untuk Cursor).
      if (src.env && process.env[src.env]) {
        const v = process.env[src.env];
        if (src.id === "cursor") {
          const p = path.join(v, "globalStorage", "state.vscdb");
          checked.push(p + " (env " + src.env + ")");
          if (isFile(p)) hits.push({ file: p, via: "env " + src.env });
        } else {
          checked.push(v + " (env " + src.env + ")");
          if (isFile(v)) hits.push({ file: v, via: "env " + src.env });
        }
      }
      if (!hits.length && src.id === "opencode" && src.xdg && process.env[src.xdg]) {
        const p = path.join(process.env[src.xdg], "opencode", "opencode.db");
        checked.push(p + " (env " + src.xdg + ")");
        if (isFile(p)) hits.push({ file: p, via: "env " + src.xdg });
      }
      if (!hits.length) {
        for (const cand of platformPaths(src, platform)) {
          const p = joinHome(home, cand.rel);
          checked.push(p);
          if (isFile(p)) { hits.push({ file: p, via: "path standar " + platform }); break; }
        }
      }
      // Fallback legacy Cursor: workspaceStorage/*/state.vscdb.
      if (!hits.length && src.legacyGlob) {
        const bases = src.legacyGlob[platform] || [];
        for (const b of bases) {
          const dir = joinHome(home, b);
          checked.push(dir + "/*/state.vscdb (legacy pra-3.0)");
          if (isDir(dir)) {
            const subs = fs.readdirSync(dir).sort();
            for (const s of subs) {
              const p = path.join(dir, s, "state.vscdb");
              if (isFile(p)) hits.push({ file: p, via: "fallback legacy workspaceStorage" });
            }
          }
          if (hits.length) break;
        }
      }
      // File rotasi Ollama: server-1.log, server-2.log, ...
      if (!hits.length && src.rotated) {
        const base = joinHome(home, (platformPaths(src, platform)[0] || {}).rel || "");
        const dir = path.dirname(base);
        if (isDir(dir)) {
          const rot = fs.readdirSync(dir).filter(function (n) { return /^server-\d+\.log$/.test(n); }).sort();
          for (const n of rot) hits.push({ file: path.join(dir, n), via: "file rotasi server.log" });
        }
      }
    } else if (src.kind === "dir") {
      // Pointer home LM Studio: ~/.lmstudio-home-pointer berisi path home.
      let extraDirs = [];
      if (src.pointer) {
        const pf = joinHome(home, src.pointer);
        checked.push(pf + " (pointer home LM Studio)");
        try {
          const target = fs.readFileSync(pf, "utf8").trim();
          if (target && isDir(path.join(target, "conversations")))
            extraDirs.push(path.join(target, "conversations"));
        } catch (e) { /* tidak ada pointer: wajar */ }
      }
      const dirs = platformPaths(src, platform).map(function (c) { return joinHome(home, c.rel); }).concat(extraDirs);
      for (const d of dirs) {
        checked.push(d + "/ (rekursif " + (src.match || "") + ")");
        if (isDir(d)) {
          const files = walkDir(d, function (name) { return src.match.test(name); });
          for (const f of files) hits.push({ file: f, via: "path standar " + platform });
        }
      }
    }
    if (hits.length) {
      for (const h of hits) found.push({ source: src.id, label: src.label, file: h.file, via: h.via });
    } else {
      notFound.push({ source: src.id, label: src.label, checked: checked });
    }
  }

  // Ollama Linux: journalctl sebagai sumber tambahan (bukan file).
  const ollamaSrc = SOURCES.find(function (s) { return s.id === "ollama"; });
  if (platform === "linux" && !found.some(function (f) { return f.source === "ollama"; })) {
    journal = findOllamaJournal();
    if (journal.ok) found.push({ source: "ollama", label: "Ollama", file: "journalctl -u ollama", via: "journal systemd", journalText: journal.text });
  }

  // Kandidat ~/Downloads (bukan path standar; dilabeli kandidat).
  const downloads = (opts && opts.downloads) || path.join(home, "Downloads");
  if (isDir(downloads)) {
    const names = fs.readdirSync(downloads).sort();
    for (const name of names) {
      const full = path.join(downloads, name);
      if (!isFile(full)) continue;
      for (const pat of DOWNLOAD_PATTERNS) {
        const extOk = !pat.ext.length || pat.ext.some(function (e) { return name.toLowerCase().endsWith(e); });
        if (extOk && pat.re.test(name)) {
          candidates.push({ source: pat.platform, file: full, match: pat.desc });
          break;
        }
      }
    }
  }

  return { home, platform, found, notFound, candidates, journal: journal || null };
}

function describeSources(platform) {
  return SOURCES.map(function (src) {
    const paths = [];
    if (src.rel) {
      for (const osName of ["linux", "darwin", "win32"]) {
        for (const r of (src.rel[osName] || [])) paths.push({ os: osName, path: "~/" + r });
      }
    }
    if (src.env) paths.push({ os: "all", path: "env " + src.env });
    if (src.xdg) paths.push({ os: "all", path: "env " + src.xdg + "/opencode/opencode.db" });
    if (src.legacyGlob) {
      for (const osName of ["linux", "darwin", "win32"]) {
        for (const r of (src.legacyGlob[osName] || [])) paths.push({ os: osName, path: "~/" + r + "/*/state.vscdb (legacy pra-3.0)" });
      }
    }
    if (src.journal) paths.push({ os: "linux", path: "journalctl -u ollama (systemd, bukan file)" });
    if (src.pointer) paths.push({ os: "all", path: "~/.lmstudio-home-pointer -> <home>/conversations" });
    return {
      id: src.id, label: src.label, status: "live",
      kind: src.kind, paths: paths, note: src.note,
    };
  });
}

module.exports = { SOURCES, scan, describeSources, findOllamaJournal, DOWNLOAD_PATTERNS };
