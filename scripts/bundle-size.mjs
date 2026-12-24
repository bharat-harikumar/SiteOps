// Gzipped JS and CSS each page loads, read from the last production build and
// compared with bundle-budget.json (KB). A page without its own JS limit is held
// to the largest one, so no page can become the new heaviest unnoticed.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";

const NEXT_DIR = ".next";
const budget = JSON.parse(fs.readFileSync(new URL("./bundle-budget.json", import.meta.url), "utf8"));
const maxJs = Math.max(...Object.values(budget.js));

const sizes = new Map();
function gzipSize(file) {
  if (!sizes.has(file)) sizes.set(file, zlib.gzipSync(fs.readFileSync(path.join(NEXT_DIR, file))).length);
  return sizes.get(file);
}
const totalKb = (files) => [...files].reduce((sum, file) => sum + gzipSize(file), 0) / 1024;

const { rootMainFiles } = JSON.parse(fs.readFileSync(path.join(NEXT_DIR, "build-manifest.json"), "utf8"));
const appDir = path.join(NEXT_DIR, "server/app");
const rows = [];
for (const file of fs.readdirSync(appDir, { recursive: true })) {
  if (!file.endsWith("page_client-reference-manifest.js")) continue;
  const context = { globalThis: {} };
  vm.runInNewContext(fs.readFileSync(path.join(appDir, file), "utf8"), context);
  for (const [route, manifest] of Object.entries(context.globalThis.__RSC_MANIFEST)) {
    const js = new Set(rootMainFiles);
    for (const { chunks } of Object.values(manifest.clientModules)) {
      // chunks alternates ids and URL-encoded file names.
      for (const chunk of chunks) {
        if (String(chunk).endsWith(".js")) js.add(decodeURIComponent(chunk).replace(/^\/?_next\//, ""));
      }
    }
    const css = new Set(Object.values(manifest.entryCSSFiles ?? {}).flat().map((entry) => entry.path));
    rows.push({ route, js: totalKb(js), css: totalKb(css) });
  }
}

// Limits are written at the precision shown, so compare at that precision.
const failures = [];
for (const route of Object.keys(budget.js)) {
  if (!rows.some((row) => row.route === route)) failures.push(`${route} has a limit but is not in the build`);
}
for (const { route, js, css } of rows.sort((a, b) => b.js - a.js)) {
  const limit = budget.js[route] ?? maxJs;
  const jsKb = Math.round(js);
  const cssKb = Number(css.toFixed(1));
  if (jsKb > limit) failures.push(`${route} JS ${jsKb} KB is over ${limit} KB`);
  if (cssKb > budget.css) failures.push(`${route} CSS ${cssKb} KB is over ${budget.css} KB`);
  console.log(`${String(jsKb).padStart(4)} / ${limit} KB js  ${cssKb.toFixed(1)} / ${budget.css} KB css  ${route}`);
}

if (failures.length > 0) {
  console.error(`\nOver budget:\n${failures.map((line) => `  ${line}`).join("\n")}`);
  process.exit(1);
}
console.log(`\n${rows.length} pages within budget`);
