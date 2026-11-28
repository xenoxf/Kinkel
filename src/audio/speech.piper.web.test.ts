// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  fetch: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => false,
  invoke: vi.fn(),
}));

import { speak } from "./speech";

const play = vi.fn(() => Promise.resolve());
const webSpeak = vi.fn();

beforeEach(() => {
  state.fetch.mockReset();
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
  Object.defineProperty(window, "fetch", { writable: true, value: state.fetch });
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

describe("voz con Piper en el navegador", () => {
  it("pide el WAV al proxy /piper y lo reproduce", async () => {
    state.fetch.mockImplementation((url: string) => {
      if (url === "/piper/voices") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ "es_ES-davefx-medium": {} }),
        });
      }
      return Promise.resolve({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(44),
      });
    });

    expect(speak("Kinkel es un pingüino", "es-419", 0.85)).toBe(true);
    await settle();

    expect(state.fetch).toHaveBeenCalledWith("/piper/synthesize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Kinkel es un pingüino",
        voice: "es_ES-davefx-medium",
        lengthScale: 1 / 0.85,
      }),
    });
    expect(play).toHaveBeenCalledOnce();
    expect(webSpeak).not.toHaveBeenCalled();
  });
});
