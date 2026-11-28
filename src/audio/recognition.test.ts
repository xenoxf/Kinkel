// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invoke(...args),
  isTauri: () => true,
}));

describe("reconocimiento de voz", () => {
  beforeEach(() => {
    vi.resetModules();
    invoke.mockReset();
  });

  it("prefiere el motor local de Vosk cuando está disponible", async () => {
    invoke.mockResolvedValue({ available: true, reason: "" });
    const { speechStatus } = await import("./recognition");

    const status = await speechStatus();

    expect(status).toMatchObject({ available: true, backend: "local" });
    expect(invoke).toHaveBeenCalledWith("speech_status");
  });

  it("cae a Web Speech cuando no hay motor local", async () => {
    invoke.mockResolvedValue({ available: false, reason: "sin modelo" });
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: class {},
    });
    const { speechStatus } = await import("./recognition");

    const status = await speechStatus();

    expect(status.backend).toBe("web");
  });
});
