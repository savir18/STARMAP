// The browser's memory of you: blocked, full, or holding rubbish from an old version.
import { launch, open, PLACES, report, usable, wait } from "./lib.mjs";
const { check, end } = report("storage"), browser = await launch();
const KEYS = ["badges", "banner", "birthday", "hologram", "lang", "mine", "phonevr", "presenter", "profile", "settings", "synced", "tallies", "voice", "huntBest", "classes", "hidden", "daily"].map((k) => `starmap.${k}`);
const tour = async (page) => { for (const p of PLACES) { await page.evaluate((p) => window.starmap.start(p), p); await wait(p === "hologram" ? 900 : 180); await page.keyboard.press("Escape"); await page.evaluate(() => window.starmap.closeHologram()); } return page.errors[0] ?? await usable(page); };
for (const [name, junk] of Object.entries({ "half a file": '{"a":[1,', null: "null", "a number": "12345", "an empty list": "[]", "a list of nothing": "[null,null]", "an empty object": "{}", "text": "\"hello\"", "deep rubbish": '{"view":"nowhere","grid":"x","v":{"a":null},"rate":-9,"speed":"fast","0":{"lines":7,"name":{}}}' })) {
  const page = await open(browser, { storage: Object.fromEntries(KEYS.map((k) => [k, junk])), ready: false });
  await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 20000 }).catch(() => {});
  const bad = page.errors[0] ?? (await page.evaluate(() => !!window.starmap) ? await tour(page) : "the page never started");
  check(`saved data that is ${name}: everything opens`, !bad, bad); await page.done();
}
for (const [name, before] of [["blocked", () => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); }], ["full", () => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; }]]) {
  const page = await open(browser, { before, ready: false }); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 20000 }).catch(() => {});
  const bad = page.errors[0] ?? (await page.evaluate(() => !!window.starmap) ? await tour(page) : "the page never started");
  check(`storage ${name}: everything opens`, !bad, bad); await page.done();
}
await browser.close(); end();
