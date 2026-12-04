#!/usr/bin/env node
/* ai-wrapped CLI: render PNG lewat jalur ekspor halaman sendiri.
   Memuat halaman hasil build (vendor/site/index.html) di headless
   Chromium, menyuntikkan stats, lalu memanggil downloadCardPNG /
   renderStoryCanvas+downloadStoryCanvas / downloadPers yang sama dengan
   tombol di browser. Angka PNG == angka web demi konstruksi.
   Butuh: playwright-core (optionalDependency) + satu Chromium
   (cache ms-playwright, Chromium sistem, atau env AI_WRAPPED_CHROMIUM).
   Bila tidak ada, gagal jujur dengan instruksi; stats JSON + HTML
   preview tetap jalan tanpa browser. */
"use strict";
const fs = require("fs");
const http = require("http");
const path = require("path");
const os = require("os");
const { execSync } = require("child_process");

const CARD_STYLES = ["bento", "headline", "poster", "og", "brutalist", "terminal", "cybernetic", "swiss"];
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm",
  ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg",
  ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css",
};

function findChromium() {
  const tried = [];
  const push = function (p, why) { if (p) tried.push({ path: p, via: why }); };
  if (process.env.AI_WRAPPED_CHROMIUM) push(process.env.AI_WRAPPED_CHROMIUM, "env AI_WRAPPED_CHROMIUM");
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  try {
    const dirs = fs.readdirSync(cache).sort().reverse();
    for (const d of dirs) {
      if (/^chromium-\d+$/.test(d)) push(path.join(cache, d, "chrome-linux", "chrome"), "cache ms-playwright " + d);
      if (/^chromium_headless_shell-\d+$/.test(d)) push(path.join(cache, d, "chrome-linux", "headless_shell"), "cache ms-playwright " + d);
    }
  } catch (e) { /* tidak ada cache */ }
  for (const bin of ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]) {
    try {
      const p = execSync("command -v " + bin, { encoding: "utf8", timeout: 5000 }).trim();
      if (p) push(p, "PATH (" + bin + ")");
    } catch (e) { /* tidak ada */ }
  }
  if (process.platform === "darwin")
    push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "macOS Chrome");
  if (process.platform === "win32" && process.env.PROGRAMFILES)
    push(path.join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"), "Windows Chrome");
  for (const c of tried) {
    try { if (fs.existsSync(c.path) && fs.statSync(c.path).isFile()) return { path: c.path, via: c.via, tried: tried }; } catch (e) { /* lanjut */ }
  }
  return { path: null, via: null, tried: tried };
}

function loadPlaywrightCore() {
  try { return require("playwright-core"); } catch (e) { /* lanjut ke env */ }
  if (process.env.AI_WRAPPED_PLAYWRIGHT_CORE) {
    try { return require(process.env.AI_WRAPPED_PLAYWRIGHT_CORE); } catch (e2) { /* jatuh ke error */ }
  }
  const err = new Error(
    "playwright-core tidak terinstal. PNG butuh browser.\n" +
    "  Pasang: npm i -g @meowlabs-id/ai-wrapped  (dengan network, optionalDependency ikut terpasang)\n" +
    "  atau:  npm i playwright-core\n" +
    "  Stats JSON + HTML preview tetap tersedia tanpa browser.");
  err.code = "NO_PLAYWRIGHT";
  throw err;
}

function serveSite(siteDir) {
  const server = http.createServer(function (req, res) {
    try {
      const urlPath = decodeURIComponent(req.url.split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const file = path.join(siteDir, rel);
      if (!file.startsWith(siteDir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404); res.end("not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  return new Promise(function (resolve, reject) {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", function () {
      resolve({ server: server, port: server.address().port });
    });
  });
}

function pngDims(buf) {
  // IHDR: lebar 4 byte big-endian di offset 16, tinggi di offset 20.
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function renderPngs(opts) {
  const stats = opts.stats;
  const outDir = opts.outDir;
  const styles = opts.styles || CARD_STYLES;
  const handle = opts.handle || "@you";
  const siteDir = opts.siteDir;
  fs.mkdirSync(outDir, { recursive: true });

  const chromium = findChromium();
  if (!chromium.path) {
    const err = new Error(
      "Chromium tidak ditemukan. PNG butuh satu Chromium.\n" +
      "  Dicari: " + (chromium.tried.map(function (t) { return t.path; }).join(", ") || "(tidak ada kandidat)") + "\n" +
      "  Pasang salah satu: npx playwright install chromium  |  Chromium sistem  |  env AI_WRAPPED_CHROMIUM=/path/ke/chrome\n" +
      "  Stats JSON + HTML preview tetap tersedia tanpa browser.");
    err.code = "NO_CHROMIUM";
    throw err;
  }
  const { chromium: pwChromium } = loadPlaywrightCore();
  const { server, port } = await serveSite(siteDir);
  const base = "http://127.0.0.1:" + port + "/index.html";
  let browser = null;
  const files = [];
  try {
    browser = await pwChromium.launch({
      executablePath: chromium.path,
      args: ["--no-sandbox"],
      env: Object.assign({}, process.env),
    });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", function (e) { errors.push("pageerror: " + e.message); });
    page.on("console", function (m) {
      if (m.type() === "error" && m.text().indexOf("favicon") < 0) errors.push("console: " + m.text());
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForFunction(function () {
      const t = document.getElementById("total");
      return t && t.textContent === "73.531";
    }, null, { timeout: 20000 });

    if (opts.sourceFile) {
      const buf = fs.readFileSync(opts.sourceFile);
      const isSqlite = buf.length >= 16 && buf.slice(0, 16).toString("latin1") === "SQLite format 3\0";
      if (isSqlite) {
        try {
          await page.waitForFunction(function () { return typeof window.SQL !== "undefined" && window.SQL !== null; }, null, { timeout: 20000 });
        } catch (e) {
          throw new Error("Mesin SQLite halaman belum siap (initSqlJs gagal); PNG dibatalkan.");
        }
      }
      const b64 = buf.toString("base64");
      // Cerminan loadFile (generator.html): importFile saja tidak mengeset
      // currentStats; halaman baru me-render sesudah currentStats diisi.
      await page.evaluate(function (arg) {
        const bin = Uint8Array.from(atob(arg.b64), function (c) { return c.charCodeAt(0); });
        return importFile(bin, arg.name).then(function (stats) {
          window.currentStats = stats;
          window.currentHandle = arg.handle;
          renderCard(stats, arg.handle, null);
          return { total: stats.total, tokens: stats.tokens };
        });
      }, { b64: b64, name: path.basename(opts.sourceFile), handle: handle });
    } else {
      await page.evaluate(function (arg) {
        window.currentStats = arg.stats;
        window.currentHandle = arg.handle;
        renderCard(arg.stats, arg.handle, null);
      }, { stats: stats, handle: handle });
    }
    // Verifikasi: angka yang dirender halaman == stats CLI.
    const back = await page.evaluate(function () {
      const s = window.currentStats || {};
      return { total: s.total, tokens: s.tokens, source: s.source };
    });
    if (back.total !== stats.total || back.tokens !== stats.tokens) {
      throw new Error("Angka halaman (" + back.total + "/" + back.tokens + ") tidak sama dengan stats CLI (" + stats.total + "/" + stats.tokens + "); PNG dibatalkan.");
    }
    if (errors.length) throw new Error("Halaman error sebelum render PNG: " + errors.join(" | "));

    const saveDownload = async function (trigger, fallbackName) {
      const dlP = page.waitForEvent("download", { timeout: 60000 });
      await trigger();
      const dl = await dlP;
      const name = dl.suggestedFilename() || fallbackName;
      const dest = path.join(outDir, name);
      await dl.saveAs(dest);
      const buf = fs.readFileSync(dest);
      const dims = pngDims(buf);
      files.push({ file: dest, name: name, bytes: buf.length, width: dims ? dims.width : null, height: dims ? dims.height : null });
      return dest;
    };

    for (const style of styles) {
      await saveDownload(function () { return page.click('[data-dl="' + style + '"]'); }, "ai-wrapped-" + stats.year + "-" + style + ".png");
      await saveDownload(function () { return page.click('[data-dl-story="' + style + '"]'); }, "ai-wrapped-" + stats.year + "-story-" + style + ".png");
    }
    await saveDownload(function () { return page.evaluate(function () { downloadPers(false); }); }, "ai-wrapped-" + stats.year + "-personality.png");
    await saveDownload(function () { return page.evaluate(function () { downloadPers(true); }); }, "ai-wrapped-" + stats.year + "-personality-story.png");
    if (errors.length) throw new Error("Halaman error saat render PNG: " + errors.join(" | "));
    return { files: files, chromium: chromium.path, chromiumVia: chromium.via };
  } finally {
    if (browser) await browser.close().catch(function () {});
    server.close();
  }
}

/* HTML preview mandiri: ringkasan hasil, bukan halaman kartu.
   Halaman kartu penuh hanya ada di browser / lewat PNG. */
function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function fmtInt(n) {
  return (typeof n === "number") ? n.toLocaleString("id-ID") : "tidak tersedia";
}
function tierLabel(t) {
  if (t === "actual") return "aktual";
  if (t === "estimated") return "estimasi";
  return "tidak tersedia";
}
function writePreviewHtml(envelope, file) {
  const s = envelope.stats || {};
  const p = envelope.personality || {};
  const rows = (envelope.sources || []).map(function (src) {
    return "<tr><td>" + esc(src.label || src.platform) + "</td><td>" + esc(src.file || "") + "</td><td>" + fmtInt(src.total) + "</td><td>" + fmtInt(src.tokens) + "</td><td>" + tierLabel(src.tokensAccuracy) + "</td><td>" + tierLabel(src.costAccuracy) + "</td><td>" + (typeof src.costTotal === "number" ? esc(String(src.costTotal)) + (src.costCurrency ? " " + esc(src.costCurrency) : " (satuan tidak diketahui)") : "tidak tersedia") + "</td></tr>";
  }).join("\n");
  const notes = ((s.importReport && s.importReport.notes) || []).map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("\n");
  const skipped = ((s.importReport && s.importReport.skipped) || []).map(function (x) { return "<li>" + esc(x.reason) + ": " + esc(String(x.count)) + "</li>"; }).join("\n");
  const html = "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n<meta charset=\"utf-8\">\n<title>AI Wrapped " + esc(String(s.year || "")) + " - ringkasan</title>\n<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 8px;text-align:left;font-size:14px}h1{font-size:24px}.muted{color:#666;font-size:13px}</style>\n</head>\n<body>\n<h1>AI Wrapped " + esc(String(s.year || "")) + "</h1>\n<p>" + esc(p.primary ? p.primary.name : "Tidak ada personality") + (p.primary ? " (" + esc(String(p.primary.score)) + ")" : "") + " | " + fmtInt(s.total) + " request | " + fmtInt(s.tokens) + " token (" + tierLabel(s.tokensAccuracy) + ") | streak " + fmtInt(s.streak) + " hari</p>\n<p class=\"muted\">Dibuat " + esc(envelope.generatedAt || "") + " oleh ai-wrapped CLI (local-first, tidak ada data yang diunggah). Token " + tierLabel(s.tokensAccuracy) + ", biaya " + tierLabel(s.costAccuracy) + ".</p>\n<h2>Sumber</h2>\n<table><tr><th>Sumber</th><th>File</th><th>Request</th><th>Token</th><th>Token</th><th>Biaya</th><th>Biaya</th></tr>\n" + rows + "\n</table>\n<h2>Catatan impor</h2>\n<ul>" + notes + "</ul>\n<h2>Baris dilewati</h2>\n<ul>" + (skipped || "<li>tidak ada</li>") + "</ul>\n<p class=\"muted\">Kartu PNG (8 gaya + story + personality) dibuat dengan perintah --png; file HTML ini hanya ringkasan.</p>\n</body>\n</html>\n";
  fs.writeFileSync(file, html);
  return file;
}

module.exports = { CARD_STYLES, findChromium, loadPlaywrightCore, renderPngs, writePreviewHtml, pngDims };
