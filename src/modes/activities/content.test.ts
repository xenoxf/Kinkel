import { describe, expect, it } from "vitest";
import { getLayout, type LayoutId } from "../../keyboard/layouts";
import { dictationItems, guessTargets, storiesForLang, STORIES } from "./content";

const LAYOUT_FOR_LANG: Record<string, LayoutId> = {
  "es-419": "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
};

describe("actividades", () => {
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

  it("cada cuento contiene su palabra objetivo", () => {
    for (const [lang, episodes] of Object.entries(STORIES)) {
      for (const episode of episodes) {
        expect(episode.text.toLowerCase()).toContain(episode.target.toLowerCase());
      }
      expect(storiesForLang(lang)).toBe(episodes);
    }
  });

  it("el juego elige teclas únicas del layout activo", () => {
    for (const layoutId of Object.values(LAYOUT_FOR_LANG)) {
      const layout = getLayout(layoutId);
      const targets = guessTargets(layout);
      expect(targets.length).toBeGreaterThan(4);
      expect(new Set(targets.map((target) => target.code)).size).toBe(targets.length);
      for (const target of targets) {
        expect(layout.keyByCode[target.code]?.kind).toBe("letter");
      }
    }
  });
});
