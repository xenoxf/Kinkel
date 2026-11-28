/**
 * Preferencias globales. Los cuatro ejes (interfaz, teclado, contenido y
 * voz) se guardan por separado para poder combinarlos libremente, y se
 * ofrecen presets para los casos habituales.
 */
import { getUiLang, setUiLang, type UiLang } from "../i18n";
import { isLayoutId, type LayoutId } from "../keyboard/layouts";

const STORAGE_SETTINGS = "kinkel:settings-v1";

export type ContentLang = "es-419" | "en" | "pt-BR";

export interface Settings {
  uiLang: UiLang;
  layout: LayoutId;
  contentLang: ContentLang;
  /** Etiqueta BCP-47 de la voz (puede diferir del idioma del contenido). */
  voiceLang: string;
  micEnabled: boolean;
  profileId: string;
}

export interface Preset {
  id: "es" | "en" | "pt";
  labelKey: "preset.es" | "preset.en" | "preset.pt";
  uiLang: UiLang;
  layout: LayoutId;
  contentLang: ContentLang;
  voiceLang: string;
}

export const PRESETS: readonly Preset[] = [
  {
    id: "es",
    labelKey: "preset.es",
    uiLang: "es",
    layout: "es-419",
    contentLang: "es-419",
    voiceLang: "es-419",
  },
  {
    id: "en",
    labelKey: "preset.en",
    uiLang: "en",
    layout: "en-US",
    contentLang: "en",
    voiceLang: "en-US",
  },
  {
    id: "pt",
    labelKey: "preset.pt",
    uiLang: "pt-BR",
    layout: "pt-BR",
    contentLang: "pt-BR",
    voiceLang: "pt-BR",
  },
];

export const DEFAULT_SETTINGS: Settings = {
  uiLang: "es",
  layout: "es-419",
  contentLang: "es-419",
  voiceLang: "es-419",
  micEnabled: false,
  profileId: "main",
};

function isContentLang(value: unknown): value is ContentLang {
  return value === "es-419" || value === "en" || value === "pt-BR";
}

export function presetFor(settings: Settings): Preset | null {
  return (
    PRESETS.find(
      (preset) =>
        preset.uiLang === settings.uiLang &&
        preset.layout === settings.layout &&
        preset.contentLang === settings.contentLang,
    ) ?? null
  );
}

export function applyPreset(settings: Settings, id: Preset["id"]): Settings {
  const preset = PRESETS.find((entry) => entry.id === id);
  if (!preset) return settings;
  setUiLang(preset.uiLang);
  return {
    ...settings,
    uiLang: preset.uiLang,
    layout: preset.layout,
    contentLang: preset.contentLang,
    voiceLang: preset.voiceLang,
  };
}

export function loadSettings(): Settings {
  let stored: Partial<Settings> = {};
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") stored = parsed as Partial<Settings>;
    }
  } catch {
    /* datos corruptos: se ignoran */
  }

  // El idioma de interfaz tiene su propia clave histórica; gana la más reciente.
  const uiLang = stored.uiLang ?? getUiLang();
  setUiLang(uiLang);

  return {
    uiLang,
    layout: isLayoutId(stored.layout) ? stored.layout : DEFAULT_SETTINGS.layout,
    contentLang: isContentLang(stored.contentLang)
      ? stored.contentLang
      : DEFAULT_SETTINGS.contentLang,
    voiceLang:
      typeof stored.voiceLang === "string" && stored.voiceLang.length > 0
        ? stored.voiceLang
        : DEFAULT_SETTINGS.voiceLang,
    micEnabled: stored.micEnabled === true,
    profileId:
      typeof stored.profileId === "string" && stored.profileId.length > 0
        ? stored.profileId
        : DEFAULT_SETTINGS.profileId,
  };
}

export function saveSettings(settings: Settings): void {
  setUiLang(settings.uiLang);
  try {
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
  } catch {
    /* sin almacenamiento: se ignora */
  }
}
