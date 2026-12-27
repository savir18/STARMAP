// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chapters, foldable, openChapter, settle, viewMenu } from "../src/ui/phone";

beforeEach(() => {
  document.body.innerHTML = ""; document.body.className = "";
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
describe("a card that folds", () => {
  it("takes a tap on its handle as open or close", () => { expect(settle(false, 2)).toBe("open"); expect(settle(true, -3)).toBe("folded"); });
  it("follows a pull, or a quick flick", () => {
    expect(settle(false, -80)).toBe("open"); expect(settle(false, -12, -0.9)).toBe("open"); expect(settle(false, -12, -0.1)).toBe("folded");
    expect(settle(true, 90)).toBe("folded"); expect(settle(true, 20, 0.1)).toBe("open"); expect(settle(false, 90)).toBe("away");
  });
  it("starts folded and says so, and opens and folds with its button", () => {
    document.body.innerHTML = `<aside id="a"><p>Words</p></aside>`;
    const el = document.querySelector<HTMLElement>("#a")!, seen: boolean[] = [], f = foldable(el, { onChange: (o) => seen.push(o) }), b = el.querySelector<HTMLButtonElement>(".fold-more")!;
    expect([el.classList.contains("open"), b.getAttribute("aria-expanded"), b.textContent]).toEqual([false, "false", "Show more"]);
    b.click(); expect([f.open, el.classList.contains("open"), b.getAttribute("aria-expanded"), b.textContent]).toEqual([true, true, "true", "Show less"]);
    b.click(); expect(seen).toEqual([true, false]);
  });
  it("keeps its handle and button when its words are replaced", () => {
    const el = document.createElement("aside"); document.body.append(el);
    const f = foldable(el); el.innerHTML = "<p>New</p>"; f.mount(); f.mount();
    expect(el.querySelectorAll(".fold-more, .fold-grip")).toHaveLength(2); expect(el.lastElementChild!.className).toBe("fold-more");
  });
});
it("the title page's chapters open one by one, named by their headings", () => {
  document.body.innerHTML = `<div id="p"><section id="lp-idea" class="lp-sec"><h2>The idea</h2><p>Long</p></section><div><button id="start-more"></button></div></div>`;
  const page = document.querySelector<HTMLElement>("#p")!; chapters(page);
  const sec = page.querySelector<HTMLElement>(".lp-sec")!, b = sec.querySelector<HTMLElement>(".sec-fold")!;
  expect(document.getElementById(b.getAttribute("aria-labelledby")!)!.textContent).toBe("The idea");
  b.click(); expect([sec.classList.contains("open"), b.getAttribute("aria-expanded")]).toEqual([true, "true"]);
  b.click(); expect(sec.classList.contains("open")).toBe(false); openChapter(sec); expect(sec.classList.contains("open")).toBe(true); openChapter(null);
});
it("the view button opens the list, and a choice, a tap elsewhere or Escape closes it", () => {
  document.body.innerHTML = `<button id="v"><span></span></button><div id="l"><button>Map</button></div><p>sky</p>`;
  const v = document.querySelector<HTMLElement>("#v")!, l = document.querySelector<HTMLElement>("#l")!, open = () => document.body.classList.contains("views-open");
  const m = viewMenu(v, l); m.name("Sky map"); expect(v.textContent).toBe("Sky map");
  v.click(); expect([open(), v.getAttribute("aria-expanded")]).toEqual([true, "true"]);
  l.querySelector("button")!.click(); expect(open()).toBe(false);
  v.click(); document.querySelector("p")!.dispatchEvent(new Event("pointerdown", { bubbles: true })); expect(open()).toBe(false);
  v.click(); dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); expect(open()).toBe(false);
});
