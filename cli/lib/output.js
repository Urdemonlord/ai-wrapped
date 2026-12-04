#!/usr/bin/env node
/* ai-wrapped CLI: bentuk output JSON.
   Aturan keras (DATA-SCHEMA.md §2-§3, §8): field tak diketahui null,
   bukan 0; estimated tidak pernah tampil sebagai actual; unavailable
   tidak pernah tampil sebagai 0; biaya tanpa satuan tidak membawa
   simbol mata uang. */
"use strict";

function sourceSummary(result, stats) {
  const report = result.report || {};
  return {
    platform: result.platform,
    label: result.label,
    file: result.file || null,
    records: (typeof report.records === "number") ? report.records : result.rows.length,
    total: stats ? stats.total : null,
    tokens: stats ? stats.tokens : null,
    prompt: stats ? stats.promptSum : null,
    completion: stats ? stats.compSum : null,
    costTotal: (typeof result.costTotal === "number") ? result.costTotal : null,
    costCurrency: result.costCurrency || null,
    tokensAccuracy: result.tokensAccuracy,
    costAccuracy: result.costAccuracy,
    skipped: Array.isArray(report.skipped) ? report.skipped : [],
    notes: Array.isArray(report.notes) ? report.notes : [],
  };
}

function accuracyNotes(envelope) {
  const notes = [];
  const s = envelope.stats || {};
  if (s.tokensAccuracy === "estimated")
    notes.push("Total tokens are estimated (computed from text), not recorded counts.");
  if (s.tokensAccuracy === "unavailable")
    notes.push("Token counts are not available from this source.");
  if (s.costAccuracy === "unavailable")
    notes.push("Cost is not available from this source.");
  if (s.costAccuracy === "estimated")
    notes.push("Cost is estimated, not a recorded number.");
  if (typeof s.costTotal === "number" && !s.costCurrency)
    notes.push("Cost is recorded with no currency unit; shown with no currency symbol.");
  return notes;
}

function buildEnvelope(opts) {
  const env = {
    tool: "ai-wrapped",
    version: opts.version,
    command: opts.command,
    generatedAt: new Date().toISOString(),
    sources: opts.sources || [],
    stats: opts.stats || null,
    personality: opts.personality || null,
  };
  if (opts.notFound) env.notFound = opts.notFound;
  if (opts.candidates) env.candidates = opts.candidates;
  if (opts.errors && opts.errors.length) env.errors = opts.errors;
  if (opts.png) env.png = opts.png;
  if (opts.html) env.html = opts.html;
  env.accuracyNotes = accuracyNotes(env);
  return env;
}

module.exports = { sourceSummary, accuracyNotes, buildEnvelope };
