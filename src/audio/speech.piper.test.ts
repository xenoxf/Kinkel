// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  status: { available: true, backend: "piper", reason: "" },
  calls: [] as Array<{ command: string; args?: unknown }>,
  // WAV mínimo de 44 bytes, codificado en base64.
  wav: "UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=",
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: async (command: string, args?: unknown) => {
    state.calls.push({ command, args });
    if (command === "tts_status") return state.status;
    if (command === "tts_synthesize") return state.wav;
    return null;
  },
}));

const play = vi.fn(() => Promise.resolve());
const webSpeak = vi.fn();
let speech: typeof import("./speech");

beforeEach(async () => {
  vi.resetModules();
  speech = await import("./speech");
  state.calls.length = 0;
  play.mockClear();
  webSpeak.mockClear();
  Object.defineProperty(HTMLMediaElement.prototype, "play", {
    writable: true,
    configurable: true,
    value: play,
  });
  Object.defineProperty(URL, "createObjectURL", {
    writable: true,
    value: () => "blob: piper-wav",
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    writable: true,
    value: () => {},
  });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    writable: true,
    value: class {},
  });
  Object.defineProperty(window, "speechSynthesis", {
    writable: true,
    value: { speak: webSpeak, cancel: () => {} },
  });
});

function settle(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

describe("voz con Piper", () => {
  it("sintetiza en local y reproduce el WAV sin usar la voz del sistema", async () => {
    expect(speech.speak("Había una vez un pingüino", "es-419", 0.85)).toBe(true);
    await settle();

    expect(state.calls.map((call) => call.command)).toEqual(["tts_status", "tts_synthesize"]);
    expect(state.calls[1]?.args).toEqual({
      text: "Había una vez un pingüino",
      lang: "es-419",
      rate: 0.85,
    });
    expect(play).toHaveBeenCalledOnce();
    expect(webSpeak).not.toHaveBeenCalled();
  });

  it("usa la voz del sistema si Piper no está disponible", async () => {
    state.status = { available: false, backend: "none", reason: "sin modelo" };
    expect(speech.speak("Hola", "es")).toBe(true);
    await settle();

    expect(state.calls.map((call) => call.command)).toEqual(["tts_status"]);
    expect(play).not.toHaveBeenCalled();
    expect(webSpeak).toHaveBeenCalledOnce();
    state.status = { available: true, backend: "piper", reason: "" };
  });
});
