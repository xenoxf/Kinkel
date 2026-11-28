/**
 * Reconocimiento de voz con dos backends:
 *
 * 1. Vosk local: motor y modelo en el dispositivo (sidecar de Tauri), sin red.
 *    Es el preferido cuando el instalador incluye el binario y los modelos.
 * 2. Web Speech API (SpeechRecognition): respaldo en Chrome, Edge y WebView2
 *    cuando no hay motor local; no necesita assets.
 *
 * Si no hay ninguno de los dos, la actividad ofrece autoevaluación guiada
 * en lugar de mostrar un error.
 */
import { invoke, isTauri } from "@tauri-apps/api/core";
import { log, warn } from "../debug/log";

const SCOPE = "audio.recognition";

export interface SpeechStatus {
  available: boolean;
  backend: "web" | "local" | "none";
  reason: string;
}

interface WebRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => WebRecognition;

function webConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const candidate =
    (window as unknown as { SpeechRecognition?: RecognitionConstructor }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: RecognitionConstructor })
      .webkitSpeechRecognition;
  return candidate ?? null;
}

function webLang(lang: string): string {
  if (lang.startsWith("es")) return "es-ES";
  if (lang.startsWith("pt")) return "pt-BR";
  if (lang.startsWith("en")) return "en-US";
  return lang;
}

let localChecked = false;
let localAvailable = false;

export async function speechStatus(): Promise<SpeechStatus> {
  if (isTauri()) {
    if (!localChecked) {
      try {
        const status = await invoke<{ available: boolean }>("speech_status");
        localAvailable = status.available;
        log(SCOPE, "vosk-status", status);
      } catch (error) {
        localAvailable = false;
        warn(SCOPE, "vosk-status-failed", error as Error);
      }
      localChecked = true;
    }
    if (localAvailable) {
      log(SCOPE, "status", { available: true, backend: "local" });
      return { available: true, backend: "local", reason: "" };
    }
  }
  if (webConstructor()) {
    log(SCOPE, "status", { available: true, backend: "web" });
    return { available: true, backend: "web", reason: "" };
  }
  log(SCOPE, "status", { available: false, backend: "none" });
  return {
    available: false,
    backend: "none",
    reason: "Esta plataforma no ofrece reconocimiento de voz.",
  };
}

/** Transcripción con Web Speech API. */
function listenWeb(lang: string, seconds: number): Promise<string> {
  const Recognition = webConstructor();
  if (!Recognition) return Promise.reject(new Error("Web Speech no disponible"));

  return new Promise((resolve, reject) => {
    const recognition = new Recognition();
    recognition.lang = webLang(lang);
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let finished = false;
    const done = (outcome: string, error?: Error) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      if (error) {
        log(SCOPE, "listen-failed", { outcome, lang: recognition.lang, error: error.message });
        reject(error);
      } else {
        log(SCOPE, "listen-done", { outcome, lang: recognition.lang });
        resolve(outcome);
      }
    };

    const timer = window.setTimeout(() => {
      log(SCOPE, "listen-timeout", { seconds, lang: recognition.lang });
      try {
        recognition.stop();
      } catch (error) {
        warn(SCOPE, "stop-after-timeout-failed", error as Error);
      }
      done("", new Error("Tiempo de espera agotado"));
    }, (seconds + 2) * 1000);

    recognition.onresult = (event) => {
      const transcript = (event.results[0]?.[0]?.transcript ?? "").trim();
      log(SCOPE, "listen-result", { transcript, lang: recognition.lang });
      done(transcript);
    };
    recognition.onerror = (event) => {
      const code = event.error || "desconocido";
      // "no-speech" y "aborted" son esperados cuando nadie habla: se avisa
      // pero se resuelve vacío para que la UI no se quede en "escuchando".
      if (code === "no-speech" || code === "aborted") {
        warn(SCOPE, "listen-empty", { error: code });
        done("");
        return;
      }
      done("", new Error(code));
    };
    recognition.onend = () => {
      log(SCOPE, "listen-end", { finished });
      // Sin resultado y sin error: el navegador cerró la sesión solo. Sin
      // esto la promesa nunca se resolvería y la UI quedaría colgada.
      done("");
    };

    try {
      log(SCOPE, "listen-start", { lang: recognition.lang, seconds });
      recognition.start();
    } catch (error) {
      done("", error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/** Captura PCM mono a 16 kHz desde el micrófono para el sidecar de Vosk. */
async function capturePcm(seconds: number): Promise<Float32Array> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Este navegador no permite capturar micrófono.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });
  const audio = new AudioContext();
  const sampleRate = audio.sampleRate;
  const source = audio.createMediaStreamSource(stream);
  const processor = audio.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  processor.onaudioprocess = (event) => {
    chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
  };

  source.connect(processor);
  processor.connect(audio.destination);
  await new Promise((resolve) => window.setTimeout(resolve, seconds * 1000));
  processor.disconnect();
  source.disconnect();
  stream.getTracks().forEach((track) => track.stop());
  await audio.close();

  const flat = new Float32Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    flat.set(chunk, offset);
    offset += chunk.length;
  }
  if (sampleRate === 16_000) return flat;

  const ratio = sampleRate / 16_000;
  const length = Math.ceil(flat.length / ratio);
  const result = new Float32Array(length);
  for (let index = 0; index < length; index += 1) {
    result[index] = flat[Math.round(index * ratio)] ?? 0;
  }
  return result;
}

/** Escucha y transcribe con Vosk (local) o, si no está, con Web Speech API. */
export async function listenAndTranscribe(
  lang: string,
  seconds = 4,
): Promise<string> {
  const status = await speechStatus();
  log(SCOPE, "transcribe", { lang, seconds, backend: status.backend });
  if (status.backend === "web") return listenWeb(lang, seconds);
  if (status.backend === "local") {
    log(SCOPE, "capture-pcm", { seconds });
    const pcm = await capturePcm(seconds);
    log(SCOPE, "pcm-captured", { samples: pcm.length });
    const text = await invoke<string>("speech_transcribe", {
      samples: Array.from(pcm),
      lang,
    });
    log(SCOPE, "sidecar-transcript", { text });
    return text;
  }
  throw new Error(status.reason);
}
