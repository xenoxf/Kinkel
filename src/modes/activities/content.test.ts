import { describe, expect, it } from "vitest";
import { getLayout, type LayoutId } from "../../keyboard/layouts";
import { dictationItems, dictationLevels } from "./content";

const LAYOUT_FOR_LANG: Record<string, LayoutId> = {
  "es-419": "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
};

describe("actividades", () => {
  it("el dictado tiene diez niveles con contenido", () => {
    for (const lang of Object.keys(LAYOUT_FOR_LANG)) {
      const levels = dictationLevels(lang);
      expect(levels).toHaveLength(10);
      for (const items of levels) {
        expect(items.length).toBeGreaterThan(0);
      }
    }
  });

  it("las palabras del dictado se pueden teclear", () => {
    for (const [lang, layoutId] of Object.entries(LAYOUT_FOR_LANG)) {
      const layout = getLayout(layoutId);
      for (const item of dictationItems(lang)) {
        for (const char of Array.from(item.word)) {
          expect(layout.keyForChar(char), `${lang}: ${item.word}`).not.toBeNull();
        }
      }
    }
  });
});
