// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setMuted, speak, stop } from "./speech";

const spoken: Array<{ text: string; lang: string; rate: number }> = [];
const cancel = vi.fn();

class UtteranceMock {
  text: string;
  lang = "";
  rate = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

/** La síntesis con Piper es asíncrona: se espera un tick antes de comprobar. */
function nextTick(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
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
  // Sin servidor de Piper en el entorno de tests: se usa el respaldo webspeech.
  Object.defineProperty(window, "fetch", {
    writable: true,
    value: vi.fn(() => Promise.reject(new Error("Piper no disponible"))),
  });
});

describe("voz simple", () => {
  it("pronuncia el texto con una voz del sistema", async () => {
    expect(speak("Hola pingüino", "es-419", 0.9)).toBe(true);
    await nextTick();
    expect(spoken).toEqual([{ text: "Hola pingüino", lang: "es-ES", rate: 0.9 }]);
  });

  it("usa idiomas simples para inglés y portugués", async () => {
    speak("Hello", "en");
    await nextTick();
    speak("Olá", "pt-BR");
    await nextTick();
    expect(spoken.map((item) => item.lang)).toEqual(["en-US", "pt-BR"]);
  });

  it("no habla cuando está silenciado", async () => {
    setMuted(true);
    expect(speak("Hola", "es")).toBe(false);
    await nextTick();
    expect(spoken).toHaveLength(0);
    setMuted(false);
  });

  it("permite detener la lectura", () => {
    stop();
    expect(cancel).toHaveBeenCalledOnce();
  });
});
