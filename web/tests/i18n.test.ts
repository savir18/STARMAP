// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import hi from "../src/i18n/hi.json";
import es from "../src/i18n/es.json";
import { translateTree, translator } from "../src/i18n/i18n";

describe("dictionaries", () => {
  it("cover the same phrases, with the same number of changing parts", () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(es).sort());
    const n = (s: string) => (s.match(/\{#?\}/g) ?? []).join(""); // same kinds, same order
    for (const d of [hi, es] as Record<string, string>[]) for (const [k, v] of Object.entries(d)) { expect(v.trim(), k).not.toBe(""); expect(n(v), k).toBe(n(k)); }
  });
  it("write Hindi in Devanagari", () => {
    const latinOk = /^(\{#?\}|[^a-z]*|.*(LEO|MEO|GEO|HEO|VR).*|\/)$/;
    for (const [k, v] of Object.entries(hi)) if (!latinOk.test(v)) expect(v, k).toMatch(/[\u0900-\u097F]/);
  });
  it("never turn a translation into something that gets translated again", () => {
    for (const d of [hi, es] as Record<string, string>[]) { const t = translator(d); for (const v of Object.values(d)) if (!/\{#?\}/.test(v) && !(v in d)) expect(t(v)).toBe(v); }
  });
});
describe("translating", () => {
  const t = translator(es);
  it("swaps whole phrases, keeps spaces, and leaves the unknown alone", () => {
    expect(t(" Satellites ")).toBe(" Satélites "); expect(t("Betelgeuse")).toBe("Betelgeuse"); expect(t("  ")).toBe("  ");
  });
  it("fills in changing parts and translates them too", () => {
    expect(t("Jupiter at opposition")).toBe("Júpiter en oposición");
    expect(t("125 of 11,943 satellites · updated 3 hours ago")).toBe("125 de 11,943 satélites · actualizado hace 3 horas");
    expect(t("7 known planets · 40.5 light-years away · small red star")).toBe("7 planetas conocidos · a 40.5 años luz · estrella roja pequeña");
  });
  it("does not mangle ordinary sentences that happen to fit a loose pattern", () => {
    for (const s of ["The life of a star", "A map of the sky", "How many of them can you find?", "It lasts several days"]) expect(t(s)).toBe(s);
  });
  it("walks the page but not places marked as names", () => {
    document.body.innerHTML = `<p title="Close">Play <b translate="no">Play</b><button aria-label="Pause">x</button></p>`;
    translateTree(document.body, t);
    expect(document.body.innerHTML).toBe(`<p title="Cerrar">Jugar <b translate="no">Play</b><button aria-label="Pausa">x</button></p>`);
  });
});
