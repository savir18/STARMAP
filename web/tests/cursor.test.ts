// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cursorKind, pointerCss } from "../src/ui/cursor";

const el = (tag: string, attrs: Record<string, string> = {}, parent?: Element): Element => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  (parent ?? document.body).appendChild(e);
  return e;
};

describe("custom cursor", () => {
  it("locks on to anything you can press", () => {
    expect(cursorKind(el("button"))).toBe("target");
    expect(cursorKind(el("a", { href: "#x" }))).toBe("target");
    expect(cursorKind(el("div", { role: "tab" }))).toBe("target");
    const inner = el("span", {}, el("button"));
    expect(cursorKind(inner)).toBe("target");
  });
  it("gives text boxes back to the normal text cursor", () => {
    expect(cursorKind(el("input", { type: "search" }))).toBe("text");
    expect(cursorKind(el("textarea"))).toBe("text");
  });
  it("shows sky coordinates over the star canvases, and stays plain elsewhere", () => {
    expect(cursorKind(el("canvas", { id: "overlay" }))).toBe("sky");
    expect(cursorKind(el("p"))).toBe("plain");
    expect(cursorKind(null)).toBe("plain");
  });
  it("draws the pointer as an image the browser moves itself, with its hot spot at the centre", () => {
    for (const kind of ["sky", "target"] as const) {
      const css = pointerCss(kind);
      expect(css).toMatch(/^url\("data:image\/svg\+xml,.+"\) 16 16, (crosshair|pointer)$/);
      expect(decodeURIComponent(css)).toContain('viewBox="0 0 32 32"');
    }
  });
});
