#!/usr/bin/env node
/* ai-wrapped CLI: instalasi skill ke lokasi agent standar.
   Lokasi user-level (terverifikasi dari sumber, lihat REPORT Worker 2):
   - Claude Code: ~/.claude/skills/ai-wrapped/SKILL.md
   - Codex: $CODEX_HOME/skills/ai-wrapped (default ~/.codex/skills)
   - OpenCode: $XDG_CONFIG_HOME/opencode/skills/ai-wrapped
     (default ~/.config/opencode/skills; satu sumber menulis "skill/"
     singular, belum terverifikasi, tidak dipakai)
   Project-level (--project): ./.claude/skills, ./.codex/skills,
   ./.opencode/skills.
   Tidak menimpa tanpa --force: isi identik dilewati (unchanged),
   isi berbeda ditolak dengan status conflict + kode keluar 1 di
   pemanggil; --force baru menimpa (updated). Tidak menyentuh skill lain.
   Isi skill yang dibundel adalah snapshot ai-wrapped/skills/ai-wrapped/
   (versi Worker 3, V0.7, disinkronkan saat merge). */
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const SKILL_NAME = "ai-wrapped";
const SKILL_FILE = path.join(__dirname, "..", "skills", "ai-wrapped", "SKILL.md");

function sha(buf) { return crypto.createHash("sha256").update(buf).digest("hex"); }

function targets(opts) {
  const home = os.homedir();
  const codexHome = process.env.CODEX_HOME || path.join(home, ".codex");
  const xdgConfig = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
  const all = [
    { agent: "claude-code", scope: "user", dir: path.join(home, ".claude", "skills", SKILL_NAME) },
    { agent: "codex", scope: "user", dir: path.join(codexHome, "skills", SKILL_NAME) },
    { agent: "opencode", scope: "user", dir: path.join(xdgConfig, "opencode", "skills", SKILL_NAME) },
  ];
  if (opts && opts.project) {
    const cwd = (opts && opts.cwd) || process.cwd();
    all.push(
      { agent: "claude-code", scope: "project", dir: path.join(cwd, ".claude", "skills", SKILL_NAME) },
      { agent: "codex", scope: "project", dir: path.join(cwd, ".codex", "skills", SKILL_NAME) },
      { agent: "opencode", scope: "project", dir: path.join(cwd, ".opencode", "skills", SKILL_NAME) },
    );
  }
  if (opts && opts.agent) {
    const want = String(opts.agent).toLowerCase();
    const map = { "claude-code": "claude-code", "claude": "claude-code", "codex": "codex", "opencode": "opencode" };
    const key = map[want];
    if (!key) throw new Error("Agent tidak dikenal: " + opts.agent + ". Pilihan: claude-code, codex, opencode.");
    return all.filter(function (t) { return t.agent === key; });
  }
  return all;
}

function installSkill(opts) {
  opts = opts || {};
  let content;
  try {
    content = fs.readFileSync(SKILL_FILE);
  } catch (e) {
    throw new Error("File skill bundel tidak ditemukan di paket (" + SKILL_FILE + ").");
  }
  const results = [];
  const conflicts = [];
  for (const t of targets(opts)) {
    const dest = path.join(t.dir, "SKILL.md");
    try {
      const existed = fs.existsSync(dest);
      if (existed && sha(fs.readFileSync(dest)) === sha(content)) {
        results.push({ agent: t.agent, scope: t.scope, dir: t.dir, file: dest, status: "unchanged" });
        continue;
      }
      if (existed && !opts.force) {
        // Skill ai-wrapped lain sudah ada dengan isi berbeda: JANGAN timpa
        // diam-diam. Berhenti dengan pesan jelas; --force untuk menimpa.
        results.push({ agent: t.agent, scope: t.scope, dir: t.dir, file: dest, status: "conflict" });
        conflicts.push(dest);
        continue;
      }
      fs.mkdirSync(t.dir, { recursive: true });
      fs.writeFileSync(dest, content);
      results.push({ agent: t.agent, scope: t.scope, dir: t.dir, file: dest, status: existed ? "updated" : "created" });
    } catch (e) {
      results.push({ agent: t.agent, scope: t.scope, dir: t.dir, file: dest, status: "error", error: String(e.message || e) });
    }
  }
  return { skill: SKILL_NAME, sha256: sha(content), results: results, conflicts: conflicts };
}

module.exports = { SKILL_NAME, SKILL_FILE, targets, installSkill };
