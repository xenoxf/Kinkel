/**
 * Inverso del layout: dado un carácter del texto objetivo, devuelve qué
 * tecla física lo produce y con qué dedo se pulsa. Lo usan las manos
 * animadas y el realce de la próxima tecla.
 */
import type { KeyForChar, KeyboardLayout } from "../../keyboard/layouts";
import { getLayout } from "../../keyboard/layouts";

export type { KeyForChar } from "../../keyboard/layouts";

/** Compatibilidad con el layout por defecto (español LATAM). */
export function keyForChar(char: string): KeyForChar | null {
  return getLayout("es-419").keyForChar(char);
}

export function keyForCharIn(
  layout: KeyboardLayout,
  char: string,
): KeyForChar | null {
  return layout.keyForChar(char);
}
