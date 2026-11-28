import type { ModeDef, ModeId } from "./types";

const STORAGE_MODE = "kinkel:mode-v1";

export const MODES: readonly ModeDef[] = [
  {
    id: "kids",
    label: "Niños 5–7",
    tagline: "¡Escribe y mira volar tus letras!",
    labelKey: "mode.kids",
    taglineKey: "tagline.kids",
  },
  {
    id: "typing",
    label: "Mecanografía",
    tagline: "Aprende a escribir con todos los dedos",
    labelKey: "mode.typing",
    taglineKey: "tagline.typing",
  },
  {
    id: "dictation",
    label: "Dictado",
    tagline: "Escucha y escribe lo que oyes",
    labelKey: "mode.dictation",
    taglineKey: "tagline.dictation",
  },
  {
    id: "pronunciation",
    label: "Pronunciación",
    tagline: "Lee en voz alta y mejora tu acento",
    labelKey: "mode.pronunciation",
    taglineKey: "tagline.pronunciation",
  },
  {
    id: "story",
    label: "Cuentos",
    tagline: "Ayuda al pingüino a escribir su historia",
    labelKey: "mode.story",
    taglineKey: "tagline.story",
  },
  {
    id: "guess",
    label: "Adivina la tecla",
    tagline: "Encuentra la tecla correcta",
    labelKey: "mode.guess",
    taglineKey: "tagline.guess",
  },
];

export const DEFAULT_MODE: ModeId = "kids";

export function isModeId(value: unknown): value is ModeId {
  return MODES.some((mode) => mode.id === value);
}

export function loadMode(): ModeId {
  try {
    const raw = localStorage.getItem(STORAGE_MODE);
    return isModeId(raw) ? raw : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

export function saveMode(mode: ModeId): void {
  try {
    localStorage.setItem(STORAGE_MODE, mode);
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export function modeTagline(mode: ModeId): string {
  return MODES.find((entry) => entry.id === mode)?.tagline ?? "";
}
