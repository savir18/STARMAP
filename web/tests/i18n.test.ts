// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import hi from "../src/i18n/hi.json";
import es from "../src/i18n/es.json";
import bn from "../src/i18n/bn.json";
import ta from "../src/i18n/ta.json";
import te from "../src/i18n/te.json";
import fr from "../src/i18n/fr.json";
import de from "../src/i18n/de.json";
import pt from "../src/i18n/pt.json";
import { LANGS, translateTree, translator } from "../src/i18n/i18n";

const ALL = { hi, bn, ta, te, es, fr, de, pt } as Record<string, Record<string, string>>;

describe("dictionaries", () => {
  it("cover the same phrases, with the same number of changing parts", () => {
    expect(LANGS.map((l) => l.id).filter((l) => l !== "en").sort()).toEqual(Object.keys(ALL).sort());
    for (const [l, d] of Object.entries(ALL)) expect(Object.keys(d).sort(), l).toEqual(Object.keys(hi).sort());
    const n = (s: string) => (s.match(/\{#?\}/g) ?? []).join(""); // same kinds, same order
    for (const d of Object.values(ALL)) for (const [k, v] of Object.entries(d)) { expect(v.trim(), k).not.toBe(""); expect(n(v), k).toBe(n(k)); }
  });
  it("write Indian languages in their own script", () => {
    const latinOk = /^(\{#?\}|[^a-z]*|.*(LEO|MEO|GEO|HEO|VR).*|\/)$/;
    const script: Record<string, RegExp> = { hi: /[\u0900-\u097F]/, bn: /[\u0980-\u09FF]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/ };
    for (const [l, re] of Object.entries(script)) for (const [k, v] of Object.entries(ALL[l])) if (!latinOk.test(v)) expect(v, `${l}: ${k}`).toMatch(re);
  });
  it("never turn a translation into something that gets translated again", () => {
    for (const d of Object.values(ALL)) { const t = translator(d); for (const v of Object.values(d)) if (!/\{#?\}/.test(v) && !(v in d)) expect(t(v)).toBe(v); }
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
  it("translates each name in a list", () => { expect(t("Moon 99% lit · Venus, Mars up")).toBe("Luna al 99% · arriba: Venus, Marte"); });
  it("does not mangle ordinary sentences that happen to fit a loose pattern", () => {
    for (const s of ["The death of a star", "A map of the sky", "How many of them can you find?", "It lasts several days"]) expect(t(s)).toBe(s);
  });
  it("walks the page but not places marked as names", () => {
    document.body.innerHTML = `<p title="Close">Play <b translate="no">Play</b><button aria-label="Pause">x</button></p>`;
    translateTree(document.body, t);
    expect(document.body.innerHTML).toBe(`<p title="Cerrar">Jugar <b translate="no">Play</b><button aria-label="Pausa">x</button></p>`);
  });
});
