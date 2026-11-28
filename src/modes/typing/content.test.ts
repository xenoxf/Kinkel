import { describe, expect, it } from "vitest";
import { getLayout, type LayoutId } from "../../keyboard/layouts";
import { textsForLang } from "./content";

const LAYOUT_FOR_LANG: Record<string, LayoutId> = {
  "es-419": "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
};

describe("paquetes de contenido", () => {
  it("todo carácter se puede producir con el teclado de su idioma", () => {
    for (const [lang, layoutId] of Object.entries(LAYOUT_FOR_LANG)) {
      const layout = getLayout(layoutId);
      for (const text of textsForLang(lang)) {
        for (const char of Array.from(text.contenido)) {
          if (/\s/.test(char)) continue;
          expect(
            layout.keyForChar(char),
            `${lang}/${text.id}: "${char}"`,
          ).not.toBeNull();
        }
      }
    }
  });

  it("cada idioma tiene textos con identificadores únicos", () => {
    for (const lang of Object.keys(LAYOUT_FOR_LANG)) {
      const texts = textsForLang(lang);
      expect(texts.length).toBeGreaterThan(10);
      expect(new Set(texts.map((text) => text.id)).size).toBe(texts.length);
    }
  });
});
