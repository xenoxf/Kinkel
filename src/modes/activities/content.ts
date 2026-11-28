/** Contenido del dictado, extraído de los textos del idioma activo. */
import { textsForLang } from "../typing/content";

export interface DictationItem {
  id: string;
  word: string;
  lang: string;
  level: number;
}

export const DICTATION_LEVEL_COUNT = 10;

/** Nivel 1: letras sueltas, incluida la letra propia de cada idioma. */
const LETTERS: Record<string, string> = {
  "es-419": "abcdefghijklmnopqrstuvwxyzñ",
  en: "abcdefghijklmnopqrstuvwxyz",
  "pt-BR": "abcdefghijklmnopqrstuvwxyzç",
};

/**
 * Diez niveles de dictado: letras, palabras cada vez más largas y, al final,
 * frases cortas y frases largas. Los textos salen del paquete del idioma
 * activo, igual que los textos de Mecanografía.
 */
export function dictationLevels(lang: string): DictationItem[][] {
  const texts = textsForLang(lang);
  const seen = new Set<string>();
  const words: string[] = [];
  const sentences: string[] = [];

  for (const text of texts) {
    for (const piece of text.contenido.split(/[.!?]+/)) {
      const sentence = piece
        .trim()
        .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
        .replace(/\s+/g, " ");
      if (sentence) sentences.push(sentence);
    }
    for (const raw of text.contenido.split(/\s+/)) {
      const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      const key = word.toLocaleLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      words.push(word);
    }
  }

  const ofLength = (min: number, max: number) =>
    words.filter((word) => {
      const size = Array.from(word).length;
      return size >= min && size <= max;
    });

  const shortPhrases = sentences
    .map((sentence) => sentence.split(" ").slice(0, 3).join(" "))
    .filter((phrase) => phrase.split(" ").length > 1);
  const longPhrases = sentences.filter((sentence) => sentence.split(" ").length >= 4);

  const buckets: string[][] = [
    Array.from(LETTERS[lang] ?? LETTERS["es-419"]),
    ofLength(2, 2),
    ofLength(3, 3),
    ofLength(4, 4),
    ofLength(5, 5),
    ofLength(6, 6),
    ofLength(7, 9),
    ofLength(10, 40),
    shortPhrases,
    longPhrases,
  ];

  const fallback = words.slice(0, 10);
  return buckets.map((bucket, index) => {
    const source = bucket.length > 0 ? bucket : fallback;
    const level = index + 1;
    return source.slice(0, 16).map((word, position) => ({
      id: `${lang}:L${level}:${position}`,
      word,
      lang,
      level,
    }));
  });
}

/** Todos los niveles juntos, para usos genéricos (tests, listas planas). */
export function dictationItems(lang: string): DictationItem[] {
  return dictationLevels(lang).flat();
}

