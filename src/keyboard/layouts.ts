/**
 * Registro de distribuciones de teclado.
 *
 * Cada layout define sus teclas (con códigos físicos `KeyboardEvent.code`),
 * sus teclas muertas, cómo se pliega un carácter para compararlo y qué tecla
 * produce cada carácter. Así el mismo motor sirve para español LATAM,
 * inglés US y portugués ABNT2 sin tocar la lógica del juego.
 */
import {
  ACCENTS,
  KEYBOARD_KEYS,
  KEY_BY_CODE,
  resolveChar,
  type Finger,
  type KeyDef,
  type KeyKind,
} from "./layout";

export type LayoutId = "es-419" | "en-US" | "pt-BR";

export interface AccentMap {
  [mark: string]: { compose: Record<string, string> };
}

export interface KeyForChar {
  code: string;
  finger: Finger;
}

export interface KeyboardLayout {
  id: LayoutId;
  label: string;
  /** Locale usado para plegar caracteres al comparar. */
  language: string;
  /** Ancho del bloque principal en unidades de tecla. */
  units: number;
  keys: readonly KeyDef[];
  keyByCode: Readonly<Record<string, KeyDef>>;
  accents: AccentMap;
  fold: (text: string) => string;
  keyForChar: (char: string) => KeyForChar | null;
}

export const LAYOUT_IDS: readonly LayoutId[] = ["es-419", "en-US", "pt-BR"];

export function isLayoutId(value: unknown): value is LayoutId {
  return typeof value === "string" && LAYOUT_IDS.includes(value as LayoutId);
}

type BaseKey = Omit<KeyDef, "row" | "col">;

function letter(code: string, label: string, finger: Finger): BaseKey {
  return { code, label, kind: "letter", finger, width: 1 };
}

function punct(
  code: string,
  label: string,
  shiftLabel: string,
  finger: Finger,
  width = 1,
): BaseKey {
  return { code, label, shiftLabel, kind: "punct", finger, width };
}

function dead(code: string, label: string, shiftLabel: string, finger: Finger): BaseKey {
  return { code, label, shiftLabel, kind: "dead", finger, width: 1 };
}

function special(
  kind: KeyKind,
  code: string,
  label: string,
  finger: Finger,
  width: number,
): BaseKey {
  return { code, label, kind, finger, width };
}

function withColumns(keys: BaseKey[], row: number): KeyDef[] {
  let col = 0;
  return keys.map((key) => {
    const placed: KeyDef = { ...key, row, col };
    col += key.width;
    return placed;
  });
}

/**
 * Plegado: minúsculas y sin marcas de acento, conservando las letras que
 * son letras distintas en cada idioma (ñ en español, ç en portugués).
 */
function makeFold(locale: string, distinctLetters: string[]): (text: string) => string {
  const SLOT = "\u0000";
  return (text: string) => {
    let value = text;
    for (const char of distinctLetters) {
      value = value.split(char).join(SLOT);
      value = value.split(char.toUpperCase()).join(SLOT);
    }
    value = value
      .normalize("NFD")
      .replace(/\p{M}+/gu, "")
      .toLocaleLowerCase(locale);
    if (value.includes(SLOT)) {
      value = value.split(SLOT).join(distinctLetters[0] ?? "");
    }
    return value;
  };
}

/** Inverso tecla ← carácter, construido desde la propia distribución. */
function makeKeyForChar(
  keys: readonly KeyDef[],
  accents: AccentMap,
  fold: (text: string) => string,
): (char: string) => KeyForChar | null {
  const map = new Map<string, KeyForChar>();
  const put = (char: string, def: KeyDef) => {
    if (char.length > 0 && !map.has(char)) {
      map.set(char, { code: def.code, finger: def.finger });
    }
  };

  for (const key of keys) {
    switch (key.kind) {
      case "space":
        put(" ", key);
        break;
      case "letter":
        put(key.label, key);
        put(key.label.toUpperCase(), key);
        break;
      case "punct": {
        const normal = resolveChar(key, false, false);
        const shifted = resolveChar(key, true, false);
        if (normal) put(normal, key);
        if (shifted) put(shifted, key);
        break;
      }
      case "dead":
        put(key.label, key);
        if (key.shiftLabel) put(key.shiftLabel, key);
        break;
    }
  }

  // Compuestos: á → misma tecla que a, ã → misma tecla que a, etc.
  for (const compose of Object.values(accents)) {
    for (const [from, to] of Object.entries(compose.compose)) {
      const base = map.get(from);
      if (base) {
        map.set(to, base);
        map.set(to.toUpperCase(), base);
      }
    }
  }

  return (char: string) => map.get(char) ?? map.get(fold(char)) ?? null;
}

function makeLayout(spec: {
  id: LayoutId;
  label: string;
  language: string;
  units: number;
  keys: KeyDef[];
  accents: AccentMap;
  distinctLetters: string[];
}): KeyboardLayout {
  const keyByCode: Record<string, KeyDef> = Object.fromEntries(
    spec.keys.map((key) => [key.code, key]),
  );
  const fold = makeFold(spec.language, spec.distinctLetters);
  return {
    id: spec.id,
    label: spec.label,
    language: spec.language,
    units: spec.units,
    keys: spec.keys,
    keyByCode,
    accents: spec.accents,
    fold,
    keyForChar: makeKeyForChar(spec.keys, spec.accents, fold),
  };
}

/* ------------------------------------------------------------------ */
/* Español Latinoamérica (distribución actual, sin cambios de etiquetas) */
/* ------------------------------------------------------------------ */

const ES_LAYOUT = makeLayout({
  id: "es-419",
  label: "Español LATAM",
  language: "es",
  units: 15,
  keys: [...KEYBOARD_KEYS],
  accents: ACCENTS,
  distinctLetters: ["ñ"],
});

/* ------------------------------------------------------------------ */
/* Inglés US (ANSI)                                                    */
/* ------------------------------------------------------------------ */

const EN_ROWS: KeyDef[] = [
  ...withColumns(
    [
      punct("Backquote", "`", "~", "pinky-l"),
      punct("Digit1", "1", "!", "pinky-l"),
      punct("Digit2", "2", "@", "ring-l"),
      punct("Digit3", "3", "#", "middle-l"),
      punct("Digit4", "4", "$", "index-l"),
      punct("Digit5", "5", "%", "index-l"),
      punct("Digit6", "6", "^", "index-r"),
      punct("Digit7", "7", "&", "index-r"),
      punct("Digit8", "8", "*", "middle-r"),
      punct("Digit9", "9", "(", "ring-r"),
      punct("Digit0", "0", ")", "pinky-r"),
      punct("Minus", "-", "_", "pinky-r"),
      punct("Equal", "=", "+", "pinky-r"),
      special("backspace", "Backspace", "Borrar", "pinky-r", 2),
    ],
    0,
  ),
  ...withColumns(
    [
      special("tab", "Tab", "Tab", "pinky-l", 1.5),
      letter("KeyQ", "q", "pinky-l"),
      letter("KeyW", "w", "ring-l"),
      letter("KeyE", "e", "middle-l"),
      letter("KeyR", "r", "index-l"),
      letter("KeyT", "t", "index-l"),
      letter("KeyY", "y", "index-r"),
      letter("KeyU", "u", "index-r"),
      letter("KeyI", "i", "middle-r"),
      letter("KeyO", "o", "ring-r"),
      letter("KeyP", "p", "pinky-r"),
      punct("BracketLeft", "[", "{", "pinky-r"),
      punct("BracketRight", "]", "}", "pinky-r"),
      punct("Backslash", "\\", "|", "pinky-r", 1.5),
    ],
    1,
  ),
  ...withColumns(
    [
      special("caps", "CapsLock", "Mayús", "pinky-l", 1.75),
      letter("KeyA", "a", "pinky-l"),
      letter("KeyS", "s", "ring-l"),
      letter("KeyD", "d", "middle-l"),
      letter("KeyF", "f", "index-l"),
      letter("KeyG", "g", "index-l"),
      letter("KeyH", "h", "index-r"),
      letter("KeyJ", "j", "index-r"),
      letter("KeyK", "k", "middle-r"),
      letter("KeyL", "l", "ring-r"),
      punct("Semicolon", ";", ":", "pinky-r"),
      punct("Quote", "'", '"', "pinky-r"),
      special("enter", "Enter", "Enter", "pinky-r", 2.25),
    ],
    2,
  ),
  ...withColumns(
    [
      special("shift", "ShiftLeft", "⇧", "pinky-l", 2.25),
      letter("KeyZ", "z", "pinky-l"),
      letter("KeyX", "x", "ring-l"),
      letter("KeyC", "c", "middle-l"),
      letter("KeyV", "v", "index-l"),
      letter("KeyB", "b", "index-l"),
      letter("KeyN", "n", "index-r"),
      letter("KeyM", "m", "index-r"),
      punct("Comma", ",", "<", "middle-r"),
      punct("Period", ".", ">", "ring-r"),
      punct("Slash", "/", "?", "pinky-r"),
      special("shift", "ShiftRight", "⇧", "pinky-r", 2.75),
    ],
    3,
  ),
  ...withColumns(
    [
      special("mod", "ControlLeft", "Ctrl", "mod", 1.25),
      special("mod", "MetaLeft", "Meta", "mod", 1.25),
      special("mod", "AltLeft", "Alt", "mod", 1.25),
      special("space", "Space", "Espacio", "thumb", 6.25),
      special("mod", "AltRight", "Alt", "mod", 1.25),
      special("mod", "MetaRight", "Meta", "mod", 1.25),
      special("mod", "ContextMenu", "Menú", "mod", 1.25),
      special("mod", "ControlRight", "Ctrl", "mod", 1.25),
    ],
    4,
  ),
];

const EN_LAYOUT = makeLayout({
  id: "en-US",
  label: "Inglés US",
  language: "en",
  units: 15,
  keys: EN_ROWS,
  accents: {},
  distinctLetters: [],
});

/* ------------------------------------------------------------------ */
/* Portugués brasileño (ABNT2)                                        */
/* ------------------------------------------------------------------ */

const PT_ACCENTS: AccentMap = {
  "~": {
    compose: { a: "ã", o: "õ", A: "Ã", O: "Õ" },
  },
  "`": {
    compose: {
      a: "à", e: "è", i: "ì", o: "ò", u: "ù",
      A: "À", E: "È", I: "Ì", O: "Ò", U: "Ù",
    },
  },
  "´": {
    compose: {
      a: "á", e: "é", i: "í", o: "ó", u: "ú",
      A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú",
    },
  },
};

const PT_ROWS: KeyDef[] = [
  ...withColumns(
    [
      dead("Backquote", "`", "~", "pinky-l"),
      punct("Digit1", "1", "!", "pinky-l"),
      punct("Digit2", "2", "@", "ring-l"),
      punct("Digit3", "3", "#", "middle-l"),
      punct("Digit4", "4", "$", "index-l"),
      punct("Digit5", "5", "%", "index-l"),
      punct("Digit6", "6", "¨", "index-r"),
      punct("Digit7", "7", "&", "index-r"),
      punct("Digit8", "8", "*", "middle-r"),
      punct("Digit9", "9", "(", "ring-r"),
      punct("Digit0", "0", ")", "pinky-r"),
      punct("Minus", "-", "_", "pinky-r"),
      punct("Equal", "=", "+", "pinky-r"),
      special("backspace", "Backspace", "Apagar", "pinky-r", 3),
    ],
    0,
  ),
  ...withColumns(
    [
      special("tab", "Tab", "Tab", "pinky-l", 1.5),
      letter("KeyQ", "q", "pinky-l"),
      letter("KeyW", "w", "ring-l"),
      letter("KeyE", "e", "middle-l"),
      letter("KeyR", "r", "index-l"),
      letter("KeyT", "t", "index-l"),
      letter("KeyY", "y", "index-r"),
      letter("KeyU", "u", "index-r"),
      letter("KeyI", "i", "middle-r"),
      letter("KeyO", "o", "ring-r"),
      letter("KeyP", "p", "pinky-r"),
      dead("BracketLeft", "´", "[", "pinky-r"),
      punct("BracketRight", "[", "{", "pinky-r"),
      punct("Backslash", "]", "}", "pinky-r"),
      punct("IntlBackslash", "\\", "|", "pinky-r", 1.5),
    ],
    1,
  ),
  ...withColumns(
    [
      special("caps", "CapsLock", "Maiús", "pinky-l", 2),
      letter("KeyA", "a", "pinky-l"),
      letter("KeyS", "s", "ring-l"),
      letter("KeyD", "d", "middle-l"),
      letter("KeyF", "f", "index-l"),
      letter("KeyG", "g", "index-l"),
      letter("KeyH", "h", "index-r"),
      letter("KeyJ", "j", "index-r"),
      letter("KeyK", "k", "middle-r"),
      letter("KeyL", "l", "ring-r"),
      punct("Semicolon", "ç", "^", "pinky-r"),
      special("enter", "Enter", "Enter", "pinky-r", 4),
    ],
    2,
  ),
  ...withColumns(
    [
      special("shift", "ShiftLeft", "⇧", "pinky-l", 2.5),
      punct("IntlRo", "<", ">", "pinky-l"),
      letter("KeyZ", "z", "pinky-l"),
      letter("KeyX", "x", "ring-l"),
      letter("KeyC", "c", "middle-l"),
      letter("KeyV", "v", "index-l"),
      letter("KeyB", "b", "index-l"),
      letter("KeyN", "n", "index-r"),
      letter("KeyM", "m", "index-r"),
      punct("Comma", ",", ";", "middle-r"),
      punct("Period", ".", ":", "ring-r"),
      punct("Slash", "/", "?", "pinky-r"),
      special("shift", "ShiftRight", "⇧", "pinky-r", 2.5),
    ],
    3,
  ),
  ...withColumns(
    [
      special("mod", "ControlLeft", "Ctrl", "mod", 1.5),
      special("mod", "MetaLeft", "Meta", "mod", 1.5),
      special("mod", "AltLeft", "Alt", "mod", 1.5),
      special("space", "Space", "Espaço", "thumb", 5.5),
      special("mod", "AltRight", "AltGr", "mod", 1.5),
      special("mod", "MetaRight", "Meta", "mod", 1.5),
      special("mod", "ContextMenu", "Menu", "mod", 1.5),
      special("mod", "ControlRight", "Ctrl", "mod", 1.5),
    ],
    4,
  ),
];

const PT_LAYOUT = makeLayout({
  id: "pt-BR",
  label: "Português ABNT2",
  language: "pt",
  units: 16,
  keys: PT_ROWS,
  accents: PT_ACCENTS,
  distinctLetters: ["ç"],
});

/* ------------------------------------------------------------------ */

export const LAYOUTS: Readonly<Record<LayoutId, KeyboardLayout>> = {
  "es-419": ES_LAYOUT,
  "en-US": EN_LAYOUT,
  "pt-BR": PT_LAYOUT,
};

export const DEFAULT_LAYOUT: LayoutId = "es-419";

export function getLayout(id: LayoutId): KeyboardLayout {
  return LAYOUTS[id] ?? LAYOUTS[DEFAULT_LAYOUT];
}

/** Compatibilidad con el código que solo necesita el layout por defecto. */
export const DEFAULT_KEY_BY_CODE = KEY_BY_CODE;
