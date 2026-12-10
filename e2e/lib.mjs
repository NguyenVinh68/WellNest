import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");
export const BASE = process.env.BASE || "http://localhost:3100";
export const OUT = new URL("./shots/", import.meta.url).pathname; // ảnh chụp + tệp tải về
fs.mkdirSync(OUT, { recursive: true });
export const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
export const results = [];
export const check = (name, ok, note = "") => { results.push({ name, ok: !!ok, note }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${note ? "  — " + note : ""}`); };
export async function step(name, fn) { try { await fn(); } catch (e) { check(name, false, String(e.message || e).split("\n")[0].slice(0, 220)); } }
export const ctxOpts = { locale: "vi-VN", timezoneId: "Asia/Bangkok", acceptDownloads: true };
export function watch(page, label, sink) {
  page.on("console", m => { if (["error", "warning"].includes(m.type())) sink.push(`[${label}] ${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on("pageerror", e => sink.push(`[${label}] pageerror: ${String(e).slice(0, 200)}`));
  page.on("response", r => { if (r.status() >= 400 && !r.url().includes("favicon")) sink.push(`[${label}] HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });
}
export async function axe(page) {
  await page.evaluate(axeSrc);
  return page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"] }); return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes[0]?.html.slice(0, 140) })); });
}
export const overflowX = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
