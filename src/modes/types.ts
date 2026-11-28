/**
 * Un modo es un "juego" completo dentro de Kinkel: tema visual y
 * comportamiento del tablero. El registro vive en registry.ts.
 */
import type { StringKey } from "../i18n";

export type ModeId =
  | "kids"
  | "typing"
  | "dictation"
  | "pronunciation"
  | "story"
  | "guess";

export interface ModeDef {
  id: ModeId;
  /** Etiqueta corta para el selector del topbar. */
  label: string;
  /** Frase identitaria que acompaña al logo. */
  tagline: string;
  labelKey: StringKey;
  taglineKey: StringKey;
}
