/**
 * Captura de micrófono y transcripción 100 % local a través del sidecar de
 * Whisper incluido en la app de escritorio. El audio nunca sale del equipo
 * y se descarta en cuanto se obtiene el texto.
 */
import { invoke, isTauri } from "@tauri-apps/api/core";

export interface SpeechStatus {
  available: boolean;
  reason: string;
}

export async function speechStatus(): Promise<SpeechStatus> {
  if (!isTauri()) {
    return { available: false, reason: "La pronunciación necesita la app de escritorio." };
  }
  try {
    return await invoke<SpeechStatus>("speech_status");
  } catch {
    return { available: false, reason: "No se pudo comprobar el motor de voz." };
  }
}

/** Capture mono PCM at 16 kHz from the microphone for a few seconds. */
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
  // ScriptProcessor sigue funcionando en WebView2 y WebKitGTK, donde
  // AudioWorklet no siempre está disponible.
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

/** Escucha durante `seconds` y devuelve la transcripción local. */
export async function listenAndTranscribe(
  lang: string,
  seconds = 4,
): Promise<string> {
  if (!isTauri()) {
    throw new Error("La pronunciación necesita la app de escritorio.");
  }
  const pcm = await capturePcm(seconds);
  return invoke<string>("speech_transcribe", {
    samples: Array.from(pcm),
    lang,
  });
}
