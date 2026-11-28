import { describe, expect, it } from "vitest";
import { levelForText, unlockedLevel } from "./curriculum";
import { textsForLang } from "./typing/content";

describe("currículo", () => {
  it("reparte los textos en cuatro niveles", () => {
    const texts = textsForLang("es-419");
    expect(levelForText("es-419", texts[0].id)).toBe(1);
    expect(levelForText("es-419", texts[7].id)).toBe(2);
    expect(levelForText("es-419", texts[15].id)).toBe(4);
  });

  it("desbloquea el nivel siguiente solo al dominar el anterior", () => {
    expect(unlockedLevel({})).toBe(1);
    expect(unlockedLevel({ "level-1": { level: 1 } })).toBe(2);
    expect(
      unlockedLevel({ "level-1": { level: 1 }, "level-2": { level: 1 } }),
    ).toBe(3);
  });
});
