/** Contenido compartido por dictado, cuentos y juego de teclas. */
import type { KeyboardLayout } from "../../keyboard/layouts";
import { textsForLang } from "../typing/content";

export interface DictationItem {
  id: string;
  word: string;
  lang: string;
}

/** Palabras limpias extraídas de los textos del idioma activo. */
export function dictationItems(lang: string): DictationItem[] {
  const seen = new Map<string, DictationItem>();
  for (const text of textsForLang(lang)) {
    for (const raw of text.contenido.split(/\s+/)) {
      const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      const key = word.toLocaleLowerCase();
      if (key.length < 3 || seen.has(key)) continue;
      seen.set(key, { id: `${lang}:${key}`, word, lang });
    }
  }
  return Array.from(seen.values()).slice(0, 40);
}

export interface StoryEpisode {
  id: string;
  text: string;
  target: string;
}

export const STORIES: Record<string, readonly StoryEpisode[]> = {
  "es-419": [
    { id: "es-1", text: "Kinkel es un pingüino pequeño que vive en el hielo.", target: "Kinkel" },
    { id: "es-2", text: "Un día encontró un teclado y quiso escribir una historia.", target: "teclado" },
    { id: "es-3", text: "Con cada tecla, su historia volaba por el cielo.", target: "historia" },
  ],
  en: [
    { id: "en-1", text: "Kinkel is a little penguin who lives on the ice.", target: "penguin" },
    { id: "en-2", text: "One day he found a keyboard and wanted to write a story.", target: "keyboard" },
    { id: "en-3", text: "Every key made his story fly across the sky.", target: "story" },
  ],
  "pt-BR": [
    { id: "pt-1", text: "Kinkel é um pequeno pinguim que vive no gelo.", target: "pinguim" },
    { id: "pt-2", text: "Um dia ele encontrou um teclado e quis escrever uma história.", target: "teclado" },
    { id: "pt-3", text: "Cada tecla fazia a história voar pelo céu.", target: "história" },
  ],
};

export function storiesForLang(lang: string): readonly StoryEpisode[] {
  return STORIES[lang] ?? STORIES["es-419"];
}

export interface GuessTarget {
  code: string;
  label: string;
}

/** Letras repartidas por el teclado activo, para el juego de adivinar. */
export function guessTargets(layout: KeyboardLayout): GuessTarget[] {
  const letters = layout.keys.filter((key) => key.kind === "letter");
  const step = Math.max(1, Math.floor(letters.length / 10));
  const picked: GuessTarget[] = [];
  for (let index = 0; index < letters.length && picked.length < 10; index += step) {
    picked.push({ code: letters[index].code, label: letters[index].label });
  }
  return picked;
}
