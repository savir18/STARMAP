import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emblemSvg } from "../src/account/profile";
import { policy } from "../scripts/security-policy";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
describe("security policy", () => {
  const off = policy(null), on = policy({ apiKey: "k", authDomain: "x.firebaseapp.com", projectId: "x", appId: "1" });
  it("runs only the site's own code", () => {
    for (const p of [off, on]) { const s = /script-src ([^;]*)/.exec(p)![1]; expect(s).toMatch(/^'self'/); expect(s).not.toMatch(/unsafe|\*|data:|blob:/); expect(p).toContain("object-src 'none'"); expect(p).toContain("base-uri 'none'"); }
    expect(off).not.toMatch(/google/); expect(on).toContain("frame-src https://x.firebaseapp.com");
  });
  it("leaves out the characters that would end the tag it sits in", () => expect(off + on).not.toMatch(/["<>]/));
});
describe("the site's code", () => {
  const walk = (d: URL): URL[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(new URL(`${f.name}/`, d)) : /\.ts$/.test(f.name) ? [new URL(f.name, d)] : []));
  it("writes no scripts into markup: the policy would block them", () => {
    for (const f of [...walk(new URL("../src/", import.meta.url)), new URL("../index.html", import.meta.url)]) {
      if (f.pathname.endsWith("/teach.ts") || f.pathname.endsWith("/app.ts")) continue; // the printed worksheet, which is a page of its own
      expect(readFileSync(f, "utf8"), f.pathname).not.toMatch(/<[a-z][^>]*\son[a-z]+=["']/);
    }
  });
});
describe("emblems", () => {
  it("take only names from their own lists", () => { for (const bad of ['"><img src=x onerror=1>', "constructor", "__proto__"]) { const s = emblemSvg(bad, bad); expect(s).toContain('data-look="star-teal"'); expect(s).not.toContain("<img"); } });
});
describe("packages", () => {
  it("come from npm's own server, each with a fingerprint", () => {
    const all = Object.entries(JSON.parse(read("web/package-lock.json")).packages as Record<string, { resolved?: string; integrity?: string }>).filter(([k]) => k);
    for (const [k, p] of all) { expect(p.resolved, k).toMatch(/^https:\/\/registry\.npmjs\.org\//); expect(p.integrity, k).toMatch(/^sha512-/); }
  });
});
describe("the builds on GitHub", () => {
  const files = readdirSync(new URL("../../.github/workflows/", import.meta.url));
  it("use tools pinned to an exact copy, and may only read unless they must write", () => {
    for (const f of files) {
      const y = read(`.github/workflows/${f}`);
      for (const [, use] of y.matchAll(/uses: (\S+)/g)) expect(use, f).toMatch(/@[0-9a-f]{40}$/);
      expect(y, f).toMatch(/^permissions:\n {2}contents: read$/m);
      for (const [step] of y.matchAll(/actions\/checkout@[^\n]*\n(?:\s+with:\n(?:\s{10,}[^\n]*\n)*)?/g)) expect(step, f).toContain("persist-credentials: false");
      if (/deploy-pages/.test(y)) expect(y, f).not.toMatch(/cache: npm|actions\/cache/); // what goes live is built from fresh, checked downloads
      expect(y, f).not.toMatch(/pull_request_target|\$\{\{ *github\.(event|head_ref)/);
    }
  });
});
