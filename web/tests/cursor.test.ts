// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cursorKind, follow } from "../src/ui/cursor";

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
  it("lets the ring trail the pointer smoothly, whatever the frame rate", () => {
    const a = follow(0, 100, 16.7);
    expect(a).toBeGreaterThan(20);
    expect(a).toBeLessThan(60);
    // two half-length frames end where one full frame would
    expect(follow(follow(0, 100, 8.35), 100, 8.35)).toBeCloseTo(a, 6);
    expect(follow(0, 100, 1000)).toBeCloseTo(100, 3);
  });
});
