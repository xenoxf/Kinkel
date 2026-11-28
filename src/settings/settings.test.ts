import { beforeEach, describe, expect, it } from "vitest";
import { installStorage } from "../test/localStorage";
import { applyPreset, loadSettings, presetFor, saveSettings } from "./settings";

beforeEach(() => installStorage());

describe("preferencias", () => {
  it("aplica presets completos y los recupera", () => {
    let settings = loadSettings();
    settings = applyPreset(settings, "pt");

    expect(settings.uiLang).toBe("pt-BR");
    expect(settings.layout).toBe("pt-BR");
    expect(settings.contentLang).toBe("pt-BR");
    expect(settings.voiceLang).toBe("pt-BR");
    expect(presetFor(settings)?.id).toBe("pt");

    saveSettings(settings);
    expect(loadSettings().layout).toBe("pt-BR");
  });

  it("cambia solo lo que pide el preset de inglés", () => {
    const settings = applyPreset(loadSettings(), "en");
    expect(settings.layout).toBe("en-US");
    expect(settings.contentLang).toBe("en");
    expect(settings.uiLang).toBe("en");
  });

  it("ignora datos corruptos y conserva el micrófono apagado", () => {
    localStorage.setItem("kinkel:settings-v1", "{no es json");
    const settings = loadSettings();
    expect(settings.layout).toBe("es-419");
    expect(settings.micEnabled).toBe(false);
    expect(settings.profileId).toBe("main");
  });
});
