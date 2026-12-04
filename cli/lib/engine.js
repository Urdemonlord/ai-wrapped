#!/usr/bin/env node
/* ai-wrapped CLI, mesin impor + statistik.
   Membungkus ai-wrapped-engine.js (vendored, byte-identik, jangan diedit)
   dan sql.js (vendored dari deploy-gen/, lewat salinan vendor/site/ yang
   sama persis; vendor/sql/ dihapus saat merge V0.7 karena duplikat).
   TIDAK mengubah engine.js: bila ada bug engine, laporkan, jangan patch.
*/
"use strict";
const fs = require("fs");
const path = require("path");

const eng = require("../vendor/engine/ai-wrapped-engine.js");
const initSqlJs = require("../vendor/site/sql-wasm.js");

let sqlReady = false;
async function ensureSQL() {
  if (sqlReady) return;
  if (!eng.getSQL()) eng.setSQL(await initSqlJs());
  sqlReady = true;
}

const VALID_ACC = { actual: 1, estimated: 1, unavailable: 1 };
function accOf(v, fallback) {
  return v && VALID_ACC[v] ? v : (fallback || "unavailable");
}

/* Impor satu file lewat jalur engine yang sudah terbukti (dipakai web).
   Mengembalikan stats lengkap persis seperti importFile. */
async function importSingle(buf, fileName) {
  await ensureSQL();
  return eng.importFile(buf, fileName);
}

/* --- Rows 9Router: rekonstruksi dari usageHistory ---
   Satu-satunya adapter yang tidak mengembalikan rows (parseDB mengembalikan
   stats langsung). Query + pembangunan rows di bawah ini menyalin persis
   parseDB (kolom + default, engine.js baris ~1010) dan parseDBSlow
   (parseTs, fallback tokens->prompt, model/provider null jadi "unknown",
   engine.js baris ~857). Dipakai HANYA untuk merge multi-sumber; impor
   satu file tetap lewat importSingle di atas. Kesetaraan dibuktikan di
   work/v07-cli/check-cli.js: computeStats(rows) harus identik dengan
   parseDB(buf) di semua fixture 9Router. */
function rows9Router(buf) {
  const SQL = eng.getSQL();
  if (!SQL) throw new Error("Mesin SQLite belum siap, coba lagi sebentar.");
  const db = new SQL.Database(new Uint8Array(buf));
  try {
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    const names = tables.length ? tables[0].values.map(function (r) { return r[0]; }) : [];
    if (names.indexOf("usageHistory") < 0)
      throw new Error("Tabel usageHistory tidak ketemu. Pastikan ini file data.sqlite 9Router.");
    const cols = db.exec("PRAGMA table_info(usageHistory)")[0].values.map(function (r) { return r[1]; });
    const has = function (c) { return cols.indexOf(c) >= 0; };
    const sel = [];
    sel.push(has("timestamp") ? "timestamp" : "NULL");
    sel.push(has("model") ? "model" : "NULL");
    sel.push(has("provider") ? "provider" : "NULL");
    sel.push(has("promptTokens") ? "promptTokens" : "0");
    sel.push(has("completionTokens") ? "completionTokens" : "0");
    sel.push(has("tokens") ? "tokens" : "0");
    sel.push(has("cost") ? "cost" : "0");
    const res = db.exec("SELECT " + sel.join(",") + " FROM usageHistory");
    if (!res.length || !res[0].values.length)
      throw new Error("usageHistory kosong, tidak ada request yang tercatat.");
    let costTotal = 0;
    const all = res[0].values.map(function (r) {
      const d = eng.parseTs(r[0]);
      let prompt = +r[3] || 0, comp = +r[4] || 0;
      const tok = +r[5] || 0;
      if (!prompt && !comp && tok) prompt = tok;
      costTotal += (+r[6] || 0);
      return {
        d: d,
        model: r[1] == null ? "unknown" : String(r[1]),
        provider: r[2] == null ? "unknown" : String(r[2]),
        prompt: prompt, completion: comp,
      };
    });
    const rows = all.filter(function (r) { return !isNaN(r.d.getTime()); });
    if (!rows.length) throw new Error("Tidak ada baris dengan timestamp yang bisa dibaca.");
    return {
      platform: "9router",
      rows: rows,
      report: {
        platform: "9router",
        records: rows.length,
        skipped: all.length > rows.length
          ? [{ reason: "timestamp tidak bisa dibaca", count: all.length - rows.length }] : [],
        notes: [
          "Sumber: tabel usageHistory, hanya SELECT; tabel apiKeys tidak pernah dibaca.",
          "Token actual dari kolom promptTokens/completionTokens; bila keduanya 0 tapi kolom tokens ada isinya, seluruh nilai tokens dihitung sebagai input.",
          "Biaya tercatat tanpa satuan mata uang (currency null); tampil tanpa simbol mata uang.",
          "Request gagal tidak tercatat di sumber ini, jadi tidak ada tingkat keberhasilan.",
        ],
        tokensAccuracy: "actual",
        costAccuracy: "actual",
        costTotal: costTotal,
        costCurrency: null,
      },
    };
  } finally { db.close(); }
}

function rowsSqlite(buf) {
  const plat = eng.detectSqlitePlatform(buf);
  if (plat === "9router") return rows9Router(buf);
  if (plat === "cursor") return eng.adaptCursor(buf, eng.importIdFor("cursor"));
  if (plat === "opencode") return eng.adaptOpenCode(buf, eng.importIdFor("opencode"));
  return eng.adaptGeneric(buf, eng.importIdFor("generic")); // generic
}

function rowsText(text) {
  const plat = eng.detectTextPlatform(text);
  if (!plat)
    throw new Error("Struktur teks tidak dikenali. Yang diterima: conversations.json ChatGPT, MyActivity.json Gemini, JSONL Codex/Claude Code, ekspor JSON/CSV OpenRouter/LiteLLM, server.log Ollama, .conversation.json LM Studio, atau CSV/JSON/JSONL generik (kolom timestamp + model/provider/token).");
  const res = eng.callAdapter(plat, text);
  if (!res.rows || !res.rows.length)
    throw new Error(eng.emptyErrorMessage(plat) + " (" + eng.skippedSummary(res.report) + ").");
  return res;
}

/* Cerminan routeImport (engine.js) di level rows, bukan stats.
   Dipakai merge multi-sumber; impor satu file tetap lewat importSingle.
   Setiap cabang memanggil adapter yang sama dengan argumen yang sama
   seperti routeImport, jadi hasilnya harus identik (dibuktikan di
   check-cli.js per fixture). */
async function rowsForFile(buf, fileName) {
  await ensureSQL();
  const det = eng.detectFormat(buf);
  if (det.kind === "sqlite") {
    const r = rowsSqlite(buf);
    return { platform: r.report && r.report.platform ? r.report.platform : "generic", rows: r.rows, report: r.report };
  }
  if (det.kind === "zip") {
    const entries = await eng.unzip(buf);
    const dec = function (e) { return new TextDecoder("utf-8").decode(e.data); };
    let sqliteEntry = null;
    for (let i = 0; i < entries.length; i++) {
      if (/\.sqlite3?$|\.db$/i.test(entries[i].name)) {
        try { if (eng.detectFormat(entries[i].data).kind === "sqlite") { sqliteEntry = entries[i]; break; } } catch (e) { /* bukan sqlite, lanjut */ }
      }
    }
    if (sqliteEntry) {
      const r = rowsSqlite(sqliteEntry.data);
      return { platform: r.report && r.report.platform ? r.report.platform : "generic", rows: r.rows, report: r.report };
    }
    const convEntries = entries.filter(function (e) {
      return /(^|\/)conversations\.json$/.test(e.name) || /(^|\/)conversations-\d+\.json$/.test(e.name);
    });
    if (convEntries.length) {
      for (const e of entries) {
        if (/\.conversation\.json$/i.test(e.name))
          throw new Error("ZIP ini berisi ekspor dari dua platform berbeda. Unggah satu platform per ZIP.");
      }
      const input = convEntries.length === 1 ? dec(convEntries[0])
        : convEntries.map(function (e) { return JSON.parse(dec(e)); });
      const r = eng.adaptChatGPT(input, eng.importIdFor("chatgpt"));
      return { platform: "chatgpt", rows: r.rows, report: r.report };
    }
    let claudeHint = false;
    for (const e of entries) {
      if (/(^|\/)usage\.json$/.test(e.name) || /(^|\/)conversations-\d+\.zip$/.test(e.name) || /(^|\/)manifest.*\.json$/i.test(e.name)) { claudeHint = true; break; }
    }
    if (claudeHint) {
      const filesMap = {};
      entries.forEach(function (e) { filesMap[e.name] = e.data; });
      for (const e of entries) {
        if (/(^|\/)conversations-\d+\.zip$/i.test(e.name)) {
          const inner = await eng.unzip(e.data);
          inner.forEach(function (e2) { if (!(e2.name in filesMap)) filesMap[e2.name] = e2.data; });
        }
      }
      const r = eng.adaptClaude({ files: filesMap }, eng.importIdFor("claude"));
      return { platform: "claude", rows: r.rows, report: r.report };
    }
    const gemEntries = entries.filter(function (e) { return /(^|\/)MyActivity\.json$/i.test(e.name); });
    if (gemEntries.length) {
      const filesMapG = {};
      entries.forEach(function (e) { filesMapG[e.name] = e.data; });
      const r = eng.adaptGemini(new Map(Object.entries(filesMapG)), eng.importIdFor("gemini"));
      if (!r.rows || !r.rows.length)
        throw new Error("Tidak ada request Gemini yang bisa diimpor (" + eng.skippedSummary(r.report) + ").");
      return { platform: "gemini", rows: r.rows, report: r.report };
    }
    const lmEntries = entries.filter(function (e) { return /\.conversation\.json$/i.test(e.name); });
    if (lmEntries.length) {
      for (const e of entries) {
        if (/\.log$/i.test(e.name))
          throw new Error("ZIP ini berisi ekspor dari dua platform berbeda. Unggah satu platform per ZIP.");
      }
      const filesMapL = {};
      lmEntries.forEach(function (e) { filesMapL[e.name] = e.data; });
      const r = eng.adaptLMStudio(new Map(Object.entries(filesMapL)), eng.importIdFor("lmstudio"));
      if (!r.rows || !r.rows.length)
        throw new Error("Tidak ada balasan LM Studio yang bisa diimpor (" + eng.skippedSummary(r.report) + ").");
      return { platform: "lmstudio", rows: r.rows, report: r.report };
    }
    const textEntries = entries.filter(function (e) { return /\.(csv|json|jsonl|log)$/i.test(e.name); });
    if (textEntries.length) {
      const textResults = [];
      let textPlat = null, textMixed = false, lastTextErr = null;
      for (const e of textEntries) {
        let tt;
        try { tt = dec(e); } catch (err) { continue; }
        const tp = eng.detectTextPlatform(tt);
        if (!tp) continue;
        if (!textPlat) textPlat = tp;
        else if (textPlat !== tp) { textMixed = true; break; }
        try {
          const tr = eng.callAdapter(tp, tt);
          if (tr.rows && tr.rows.length) textResults.push(tr);
        } catch (err) { lastTextErr = err; }
      }
      if (textMixed)
        throw new Error("ZIP ini berisi ekspor dari dua platform berbeda. Unggah satu platform per ZIP.");
      if (textResults.length) {
        if (textResults.length === 1)
          return { platform: textPlat, rows: textResults[0].rows, report: textResults[0].report };
        const m = eng.mergeAdapterResults(textPlat, textResults);
        return { platform: textPlat, rows: m.rows, report: m.report };
      }
      if (lastTextErr) throw lastTextErr;
    }
    const names = entries.map(function (e) { return e.name; });
    throw new Error("ZIP ini tidak berisi file ekspor yang dikenali. Yang dicari: data.sqlite 9Router, opencode.db OpenCode, state.vscdb Cursor, conversations.json (ChatGPT), ekspor Claude (usage.json / conversations-000.zip), MyActivity.json (Gemini), .conversation.json LM Studio, server.log Ollama, JSONL Codex/Claude Code, atau CSV/JSON OpenRouter/LiteLLM/generik. Isi ZIP: " + names.slice(0, 8).join(", ") + (names.length > 8 ? " ..." : ""));
  }
  const plat = eng.detectTextPlatform(det.text);
  const r = rowsText(det.text);
  return { platform: plat, rows: r.rows, report: r.report };
}

/* --- Merge multi-sumber (level rows) ---
   Aturan akurasi mengikuti mergeAdapterResults engine: estimated menang
   atas actual, actual atas unavailable. Biaya MENYIMPANG dari engine
   (yang menjumlah buta, aman karena hanya dipakai satu platform):
   biaya gabungan hanya dijumlah bila semua sumber bercost memakai mata
   uang yang sama; bila beda, costTotal gabungan null dan tiap sumber
   tetap tercantum di output. */
function resolveAccuracy(report, platform, kind) {
  const meta = eng.ADAPTER_META[platform] || {};
  if (report && VALID_ACC[report[kind]]) return report[kind];
  if (VALID_ACC[meta[kind]]) return meta[kind];
  if (platform === "9router" || platform === "opencode") return "actual";
  return "unavailable";
}

function sourceCost(result) {
  const report = result.report || {};
  const platform = result.platform;
  let costAcc = resolveAccuracy(report, platform, "costAccuracy");
  let costTotal = null, costCurrency = null;
  if (platform === "opencode") {
    // routeOpenCode: cost actual hanya bila ada cost > 0.
    if (typeof report.costTotal === "number" && report.costTotal > 0) {
      costTotal = report.costTotal; costCurrency = "USD"; costAcc = "actual";
    } else { costAcc = "unavailable"; }
  } else if (typeof report.costTotal === "number" && (costAcc === "actual" || costAcc === "estimated")) {
    costTotal = report.costTotal;
    costCurrency = report.costCurrency || null;
  } else if (costAcc === "actual" || costAcc === "estimated") {
    costAcc = "unavailable";
  }
  return { costTotal, costCurrency, costAccuracy: costAcc };
}

function mergeSources(results) {
  if (!results.length) throw new Error("Tidak ada sumber yang bisa digabung.");
  const allRows = [];
  for (const r of results) for (const row of r.rows) allRows.push(row);
  if (!allRows.length) throw new Error("Tidak ada baris yang bisa diimpor.");
  const stats = eng.computeStats(allRows);

  let tokAcc = null;
  for (const r of results) {
    const t = resolveAccuracy(r.report, r.platform, "tokensAccuracy");
    if (t === "estimated") tokAcc = "estimated";
    else if (t === "actual" && tokAcc !== "estimated") tokAcc = "actual";
    else if (t === "unavailable" && !tokAcc) tokAcc = "unavailable";
  }
  tokAcc = tokAcc || "unavailable";

  const costs = results.map(sourceCost);
  const withCost = costs.filter(function (c) { return typeof c.costTotal === "number"; });
  let costAcc = null;
  for (const c of costs) {
    if (c.costAccuracy === "estimated") costAcc = "estimated";
    else if (c.costAccuracy === "actual" && costAcc !== "estimated") costAcc = "actual";
    else if (c.costAccuracy === "unavailable" && !costAcc) costAcc = "unavailable";
  }
  costAcc = costAcc || "unavailable";
  let costTotal = null, costCurrency = null, costNote = null;
  if (withCost.length) {
    const currencies = Array.from(new Set(withCost.map(function (c) { return c.costCurrency; })));
    if (currencies.length === 1) {
      costTotal = withCost.reduce(function (a, c) { return a + c.costTotal; }, 0);
      costCurrency = currencies[0];
    } else {
      costTotal = null;
      costNote = "Biaya gabungan tidak dijumlah karena mata uang berbeda ("
        + withCost.map(function (c, i) { return results[i].platform + ": " + (c.costCurrency || "tanpa satuan") + " " + c.costTotal; }).join("; ")
        + "); lihat biaya per sumber.";
    }
  } else {
    costAcc = "unavailable";
  }

  const skipped = {};
  const notes = [];
  let records = 0;
  for (const r of results) {
    records += (r.report && typeof r.report.records === "number") ? r.report.records : r.rows.length;
    if (r.report && Array.isArray(r.report.skipped))
      for (const s of r.report.skipped) skipped[s.reason] = (skipped[s.reason] || 0) + (+s.count || 0);
    if (r.report && Array.isArray(r.report.notes))
      for (const n of r.report.notes) notes.push("[" + r.platform + "] " + n);
  }
  if (costNote) notes.push(costNote);
  const skList = Object.keys(skipped).map(function (k) { return { reason: k, count: skipped[k] }; });

  stats.source = results.length === 1 ? results[0].platform : "merged";
  stats.tokensAccuracy = tokAcc;
  stats.costAccuracy = costAcc;
  stats.costTotal = costTotal;
  stats.costCurrency = costCurrency === undefined ? null : costCurrency;
  stats.hasRealProviders = stats.uniqueProviders > 0;
  stats.importReport = {
    platform: stats.source,
    records: records,
    skipped: skList,
    notes: notes,
  };
  const personality = eng.computePersonality(stats);
  return { stats, personality, tokAcc, costAcc, costTotal, costCurrency, records, skipped: skList, notes };
}

function labelOf(platform) {
  return eng.importSourceLabel({ source: platform });
}

module.exports = {
  eng, ensureSQL, importSingle, rowsForFile, rows9Router, mergeSources,
  resolveAccuracy, sourceCost, labelOf, accOf,
};
