/**
 * Voz de la app: Piper primero (TTS neuronal local) y, si no está instalado,
 * la voz del sistema (`speechSynthesis`) como respaldo.
 *
 * Piper no depende de que el navegador tenga voces instaladas: el texto se
 * sintetiza en el dispositivo y se reproduce como un WAV. El respaldo sigue
 * siendo útil en navegadores sin Piper que sí tienen voces del sistema.
 */
import { isTauri } from "@tauri-apps/api/core";
import { log, warn } from "../debug/log";
import { speakWithPiper, stop as stopPiper } from "./piper";

const SCOPE = "audio.speech";

let muted = false;
let voices: SpeechSynthesisVoice[] = [];
let voicesHooked = false;
let noVoicesWarned = false;
let webGeneration = 0;

export function setMuted(value: boolean): void {
  muted = value;
  if (muted) stop();
  log(SCOPE, "set-muted", { muted });
}

export function isSpeechSupported(): boolean {
  if (typeof window === "undefined") return false;
  return isTauri() || "speechSynthesis" in window;
}

export function stop(): void {
  webGeneration += 1;
  stopPiper();
  if (!("speechSynthesis" in window)) return;
  const hadPendingSpeech = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  window.speechSynthesis.cancel();
  log(SCOPE, "stop", { hadPendingSpeech });
}

/** Idiomas simples que entienden todos los motores del navegador. */
function simpleLang(lang: string): string {
  if (lang.startsWith("en")) return "en-US";
  if (lang.startsWith("pt")) return "pt-BR";
  return "es-ES";
}

/** Prefijo ISO-639-1 del idioma pedido. */
function langPrefix(lang: string): string {
  return simpleLang(lang).slice(0, 2).toLowerCase();
}

function refreshVoices(): void {
  if (!("speechSynthesis" in window)) return;
  try {
    voices = window.speechSynthesis.getVoices();
  } catch {
    voices = [];
  }
}

function hookVoices(): void {
  if (voicesHooked || !("speechSynthesis" in window)) return;
  voicesHooked = true;
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener("voiceschanged", () => {
      refreshVoices();
      log(SCOPE, "voices-changed", { count: voices.length });
    });
  } catch {
    /* navegador antiguo sin evento: se sigue con las voces actuales */
  }
}

/** Voz del sistema más compatible con el idioma pedido, o null. */
export function pickVoice(lang: string): SpeechSynthesisVoice | null {
  hookVoices();
  refreshVoices();
  if (voices.length === 0) return null;
  const want = simpleLang(lang).toLowerCase();
  const prefix = langPrefix(lang);
  const exact = voices.find((v) => v.lang.toLowerCase() === want);
  if (exact) return exact;
  const sameLang = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (sameLang) return sameLang;
  const sameBase = voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === prefix);
  if (sameBase) return sameBase;
  return voices.find((v) => v.default) ?? voices[0] ?? null;
}

function speakOnce(
  text: string,
  lang: string,
  rate: number,
  explicitVoice: SpeechSynthesisVoice | null,
  retriesLeft: number,
  token: number,
): void {
  if (token !== webGeneration) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = explicitVoice ? explicitVoice.lang : simpleLang(lang);
  utterance.rate = rate;
  if (explicitVoice) utterance.voice = explicitVoice;

  utterance.onstart = () => log(SCOPE, "started", { lang: utterance.lang, voice: explicitVoice?.name ?? null });
  utterance.onend = () => log(SCOPE, "ended", { lang: utterance.lang });
  utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
    const code = event.error ?? "unknown";
    warn(SCOPE, "utterance-error", {
      error: code,
      lang: utterance.lang,
      voice: explicitVoice?.name ?? null,
      chars: text.length,
    });
    if (code === "synthesis-failed" && voices.length === 0 && !noVoicesWarned) {
      noVoicesWarned = true;
      warn(SCOPE, "no-system-voices", {
        hint: "Instala Piper o añade voces al navegador para escuchar el texto.",
      });
    }
    // Sin voces instaladas, reintentar no cambia nada: se evita el doble error.
    // Con voces, un único reintento cubre el `synthesis-failed` de Chrome
    // cuando se llama justo después de `cancel()`.
    if (retriesLeft > 0 && voices.length > 0 && code !== "interrupted" && code !== "canceled") {
      window.setTimeout(() => speakOnce(text, lang, rate, null, retriesLeft - 1, token), 0);
    }
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    warn(SCOPE, "speak-threw", error as Error);
    if (retriesLeft > 0 && voices.length > 0) {
      window.setTimeout(() => speakOnce(text, lang, rate, null, retriesLeft - 1, token), 0);
    }
    return;
  }

  log(SCOPE, "speak-web-fallback", {
    lang: utterance.lang,
    rate,
    chars: text.length,
    preview: text.slice(0, 60),
    voice: explicitVoice?.name ?? null,
    availableVoices: voices.length,
  });
}

function speakWithSystem(text: string, lang: string, rate: number, token: number): void {
  if (token !== webGeneration || !("speechSynthesis" in window)) return;
  const voice = pickVoice(lang);
  speakOnce(text, lang, rate, voice, 1, token);
}

async function deliver(text: string, lang: string, rate: number, token: number): Promise<void> {
  try {
    if (await speakWithPiper(text, lang, rate)) {
      log(SCOPE, "source", { backend: "piper", lang });
      return;
    }
  } catch (error) {
    warn(SCOPE, "piper-failed", error as Error);
  }
  speakWithSystem(text, lang, rate, token);
}

export function speak(text: string, lang: string, rate = 1): boolean {
  if (muted) {
    log(SCOPE, "speak-blocked-muted", { lang, len: text.length });
    return false;
  }
  if (!text.trim()) {
    log(SCOPE, "speak-blocked-empty", { lang });
    return false;
  }
  if (!isSpeechSupported()) {
    log(SCOPE, "speak-blocked-unsupported", { lang });
    return false;
  }

  const token = ++webGeneration;
  void deliver(text, lang, rate, token);
  return true;
}
