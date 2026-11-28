// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setMuted, speak, stop } from "./speech";

const spoken: Array<{ text: string; lang: string; rate: number }> = [];
const cancel = vi.fn();

class UtteranceMock {
  text: string;
  lang = "";
  rate = 1;
  constructor(text: string) {
    this.text = text;
  }
}

beforeEach(() => {
  spoken.length = 0;
  cancel.mockClear();
  setMuted(false);
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    writable: true,
    value: UtteranceMock,
  });
  Object.defineProperty(window, "speechSynthesis", {
    writable: true,
    value: {
      speak: (utterance: { text: string; lang: string; rate: number }) => {
        spoken.push({
          text: utterance.text,
          lang: utterance.lang,
          rate: utterance.rate,
        });
      },
      cancel,
    },
  });
});

describe("voz simple", () => {
  it("pronuncia el texto con una voz del sistema", () => {
    expect(speak("Hola pingüino", "es-419", 0.9)).toBe(true);
    expect(spoken).toEqual([{ text: "Hola pingüino", lang: "es-ES", rate: 0.9 }]);
  });

  it("usa idiomas simples para inglés y portugués", () => {
    speak("Hello", "en");
    speak("Olá", "pt-BR");
    expect(spoken.map((item) => item.lang)).toEqual(["en-US", "pt-BR"]);
  });

  it("no habla cuando está silenciado", () => {
    setMuted(true);
    expect(speak("Hola", "es")).toBe(false);
    expect(spoken).toHaveLength(0);
    setMuted(false);
  });

  it("permite detener la lectura", () => {
    stop();
    expect(cancel).toHaveBeenCalledOnce();
  });
});
