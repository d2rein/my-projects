// Run after editing predictor JavaScript. Stable across Windows and Unix checkouts.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../wtc-predictor/", import.meta.url);
for (const name of ["index.html", "odds.html", "tipping.html"]) {
  const file = new URL(name, root);
  const html = readFileSync(file, "utf8");
  const updated = html.replace(/src="\.\/([\w.-]+\.js)(?:\?v=\w+)?"/g, (_, script) => {
    const source = readFileSync(new URL(script, root), "utf8").replaceAll("\r\n", "\n");
    const version = createHash("sha256").update(source).digest("hex").slice(0, 12);
    return `src="./${script}?v=${version}"`;
  });
  if (html === updated) continue;
  if (process.argv.includes("--write")) writeFileSync(file, updated);
  else throw new Error(`Stale script URLs in ${name}. Run node scripts/wtc-assets.mjs --write`);
}
