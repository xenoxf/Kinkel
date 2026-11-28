/**
 * Reconocimiento de voz con dos backends probados:
 *
 * 1. Web Speech API (SpeechRecognition): funciona en Chrome, Edge y WebView2
 *    sin ningún asset adicional. Es la vía por defecto.
 * 2. Sidecar local de Whisper: se usa solo si el instalador incluye el
 *    binario y el modelo; permite funcionar sin red.
 *
 * Si no hay ninguno de los dos, la actividad ofrece autoevaluación guiada
 * en lugar de mostrar un error.
 */
import { invoke, isTauri } from "@tauri-apps/api/core";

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
  if (webConstructor()) {
    return { available: true, backend: "web", reason: "" };
  }
  if (isTauri()) {
    if (!localChecked) {
      try {
        const status = await invoke<{ available: boolean }>("speech_status");
        localAvailable = status.available;
      } catch {
        localAvailable = false;
      }
      localChecked = true;
    }
    if (localAvailable) {
      return { available: true, backend: "local", reason: "" };
    }
  }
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
    const timer = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      recognition.stop();
      reject(new Error("Tiempo de espera agotado"));
    }, (seconds + 2) * 1000);

    recognition.onresult = (event) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      resolve(transcript.trim());
    };
    recognition.onerror = (event) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      reject(new Error(event.error || "No se pudo escuchar"));
    };
    recognition.onend = () => {
      window.clearTimeout(timer);
    };

    try {
      recognition.start();
    } catch (error) {
      finished = true;
      window.clearTimeout(timer);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/** Capture mono PCM at 16 kHz from the microphone for the local sidecar. */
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

/** Escucha y devuelve la transcripción con el mejor backend disponible. */
export async function listenAndTranscribe(
  lang: string,
  seconds = 4,
): Promise<string> {
  const status = await speechStatus();
  if (status.backend === "web") return listenWeb(lang, seconds);
  if (status.backend === "local") {
    const pcm = await capturePcm(seconds);
    return invoke<string>("speech_transcribe", {
      samples: Array.from(pcm),
      lang,
    });
  }
  throw new Error(status.reason);
}
