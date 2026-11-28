/**
 * Voz con Piper (TTS neuronal local, sin red).
 *
 * - En la app de escritorio (Tauri) se llama al comando `tts_synthesize`, que
 *   ejecuta el binario de Piper con un modelo `.onnx` instalado locally.
 * - En el navegador de desarrollo se usa el proxy `/piper` de Vite, que apunta
 *   al servidor HTTP de Piper (`http://127.0.0.1:5000` por defecto).
 * - Si Piper no está disponible, `speakWithPiper` devuelve false y la capa
 *   superior decide si usa la voz del sistema como respaldo.
 *
 * Todo el audio se sintetiza en el dispositivo: no se envía texto a ningún
 * servicio externo.
 */
import { invoke, isTauri } from "@tauri-apps/api/core";
import { log, warn } from "../debug/log";

const SCOPE = "audio.piper";

export interface PiperStatus {
  available: boolean;
  backend: string;
  reason: string;
}

let cachedStatus: PiperStatus | null = null;
let webUnavailable = false;
let webVoices: string[] | null = null;
let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let generation = 0;

/** Cambia al siguiente "turno" de audio: invalida síntesis en curso. */
export function stop(): void {
  generation += 1;
  releaseAudio();
}

function releaseAudio(): void {
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio.removeAttribute("src");
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function playWav(bytes: Uint8Array, token: number): Promise<boolean> {
  if (token !== generation) return false;
  releaseAudio();
  const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: "audio/wav" }));
  const audio = new Audio(url);
  currentAudio = audio;
  currentUrl = url;
  audio.onended = () => {
    if (currentAudio === audio) releaseAudio();
  };
  audio.onerror = () => {
    if (currentAudio === audio) {
      warn(SCOPE, "playback-failed");
      releaseAudio();
    }
  };
  try {
    await audio.play();
    log(SCOPE, "playing", { bytes: bytes.length });
    return true;
  } catch (error) {
    warn(SCOPE, "play-blocked", error as Error);
    if (currentAudio === audio) releaseAudio();
    return false;
  }
}

async function synthesizeInDesktop(text: string, lang: string, rate: number, token: number): Promise<boolean> {
  if (!cachedStatus) {
    try {
      cachedStatus = await invoke<PiperStatus>("tts_status");
    } catch (error) {
      cachedStatus = {
        available: false,
        backend: "none",
        reason: error instanceof Error ? error.message : String(error),
      };
      warn(SCOPE, "status-failed", error as Error);
    }
    log(SCOPE, "status", cachedStatus);
  }
  if (!cachedStatus.available) return false;

  try {
    const wavBase64 = await invoke<string>("tts_synthesize", { text, lang, rate });
    if (token !== generation) return false;
    return await playWav(decodeBase64(wavBase64), token);
  } catch (error) {
    warn(SCOPE, "synthesize-failed", error as Error);
    return false;
  }
}

function languagePrefix(lang: string): string {
  const lower = lang.toLowerCase();
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("pt")) return "pt";
  return "";
}

/** Voces instaladas en el servidor HTTP de Piper (se consulta una sola vez). */
async function webVoiceFor(lang: string): Promise<string | undefined> {
  if (webVoices === null) {
    try {
      const response = await fetch("/piper/voices");
      const data = (await response.json()) as Record<string, unknown>;
      webVoices = Object.keys(data);
    } catch {
      webVoices = [];
    }
  }
  const prefix = languagePrefix(lang);
  return prefix ? webVoices.find((voice) => voice.toLowerCase().startsWith(prefix)) : undefined;
}

async function synthesizeInBrowser(text: string, lang: string, rate: number, token: number): Promise<boolean> {
  if (webUnavailable || typeof fetch !== "function") return false;
  try {
    const voice = await webVoiceFor(lang);
    const response = await fetch("/piper/synthesize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text,
        ...(voice ? { voice } : {}),
        lengthScale: rate > 0 ? 1 / rate : 1,
      }),
    });
    if (!response.ok) {
      webUnavailable = true;
      warn(SCOPE, "http-unavailable", { status: response.status });
      return false;
    }
    const wav = await response.arrayBuffer();
    if (token !== generation) return false;
    return await playWav(new Uint8Array(wav), token);
  } catch (error) {
    webUnavailable = true;
    warn(SCOPE, "http-failed", error as Error);
    return false;
  }
}

/** Sintetiza y reproduce `text` con Piper. Devuelve false si no está disponible. */
export async function speakWithPiper(text: string, lang: string, rate = 1): Promise<boolean> {
  // Cada petición invalida la anterior: solo suena la última frase pedida.
  const token = ++generation;
  return isTauri()
    ? synthesizeInDesktop(text, lang, rate, token)
    : synthesizeInBrowser(text, lang, rate, token);
}
