/**
 * Internacionalización de la interfaz. El idioma se guarda en localStorage
 * y se expone con useSyncExternalStore para que cualquier componente se
 * actualice al cambiarlo sin necesidad de un Provider.
 */
import { useSyncExternalStore } from "react";
import { STRINGS, isUiLang, type StringKey, type UiLang } from "./strings";

const STORAGE_LANG = "kinkel:ui-lang-v1";

export type { StringKey, UiLang } from "./strings";

function readLang(): UiLang {
  try {
    const raw = localStorage.getItem(STORAGE_LANG);
    return isUiLang(raw) ? raw : "es";
  } catch {
    return "es";
  }
}

let currentLang: UiLang = readLang();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getUiLang(): UiLang {
  return currentLang;
}

export function setUiLang(lang: UiLang): void {
  if (currentLang === lang) return;
  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_LANG, lang);
  } catch {
    /* sin almacenamiento: se ignora */
  }
  emit();
}

export function t(key: StringKey, vars?: Record<string, string | number>): string {
  const template = STRINGS[currentLang][key] ?? STRINGS.es[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Devuelve el idioma actual (para forzar el render) y la función `t`. */
export function useI18n(): { lang: UiLang; t: typeof t; setLang: typeof setUiLang } {
  const lang = useSyncExternalStore(subscribe, getUiLang, getUiLang);
  return { lang, t, setLang: setUiLang };
}
