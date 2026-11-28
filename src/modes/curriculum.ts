/** Niveles del modo Mecanografía y reglas de desbloqueo. */
import type { StringKey } from "../i18n";
import { textsForLang } from "./typing/content";

export interface LevelDef {
  number: number;
  labelKey: StringKey;
}

export const LEVELS: readonly LevelDef[] = [
  { number: 1, labelKey: "level.1" },
  { number: 2, labelKey: "level.2" },
  { number: 3, labelKey: "level.3" },
  { number: 4, labelKey: "level.4" },
];

export function levelForText(lang: string, textId: string): number {
  const texts = textsForLang(lang);
  const index = texts.findIndex((text) => text.id === textId);
  if (index < 0) return 1;
  return Math.min(LEVELS.length, Math.floor(index / 5) + 1);
}

/** Un nivel se desbloquea al dominar el anterior (3 aciertos seguidos). */
export function unlockedLevel(mastery: Record<string, { level: number }>): number {
  let unlocked = 1;
  for (const level of LEVELS) {
    if ((mastery[`level-${level.number}`]?.level ?? 0) >= 1) {
      unlocked = Math.min(LEVELS.length, level.number + 1);
    }
  }
  return unlocked;
}
