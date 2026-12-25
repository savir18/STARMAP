// Runs the stress tests one after another and sums them up:  npm run stress [-- monkey soak …]
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
const ALL = { inputs: [], storage: [], network: [], access: [], hostile: [], soak: ["6"], layout: [], monkey: ["180"] };
const want = process.argv.slice(2), names = want.length ? want : Object.keys(ALL), rows = [];
for (const n of names) {
  if (!ALL[n]) { console.error(`There is no test called ${n}. Choose from: ${Object.keys(ALL).join(", ")}`); process.exit(2); }
  console.log(`\n=== ${n}`); const t = Date.now();
  const code = await new Promise((r) => spawn(process.execPath, [new URL(`./${n}.mjs`, import.meta.url).pathname, ...ALL[n]], { stdio: "inherit" }).on("close", r));
  const f = `${process.env.STRESS_OUT ?? "stress-out"}/${n}.json`, l = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : [], bad = l.filter((x) => x.ok === false);
  rows.push({ n, code, good: l.filter((x) => x.ok).length, bad, min: ((Date.now() - t) / 60000).toFixed(1) });
}
const md = ["## Stress tests", "", "| Test | Passed | Failed | Minutes |", "|---|---|---|---|", ...rows.map((r) => `| ${r.n} | ${r.good} | ${r.bad.length}${r.code && !r.bad.length ? " (stopped early)" : ""} | ${r.min} |`), "", ...rows.flatMap((r) => r.bad.map((b) => `- **${r.n}**: ${b.what}: ${String(b.detail).slice(0, 300)}`))].join("\n");
console.log(`\n${md}`); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
process.exit(rows.some((r) => r.code) ? 1 : 0);
