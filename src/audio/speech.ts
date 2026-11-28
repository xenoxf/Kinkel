/**
 * Voz sintetizada con las voces instaladas en el sistema (Web Speech API).
 * No envía nada a la red: el audio se genera en el dispositivo.
 * Si no hay voice para el idioma, se usa la mejor aproximación disponible.
 */

let muted = false;
let activeTimer: number | null = null;

export interface SpeakOptions {
  text: string;
  /** Etiqueta BCP-47: es-419, en-US, pt-BR… */
  lang: string;
  rate?: number;
  /** Índice de palabra que se está pronunciando (para karaoke). */
  onWord?: (index: number) => void;
  onEnd?: () => void;
}

export function setMuted(value: boolean): void {
  muted = value;
  if (muted) stop();
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function clearTimer(): void {
  if (activeTimer !== null) {
    window.clearInterval(activeTimer);
    activeTimer = null;
  }
}

export function stop(): void {
  clearTimer();
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  const wanted = lang.toLowerCase();
  const base = wanted.split("-")[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase() === wanted) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

/** Posición de inicio de cada palabra, para seguir la lectura. */
function wordStarts(text: string): number[] {
  const starts: number[] = [];
  const matcher = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(text)) !== null) starts.push(match.index);
  return starts;
}

/**
 * Pronuncia un texto. Usa `onboundary` cuando el motor lo ofrece y, si no,
 * un temporizador estimado para que el resaltado nunca quede quieto.
 */
export function speak({ text, lang, rate = 1, onWord, onEnd }: SpeakOptions): boolean {
  if (muted || !text.trim() || !isSpeechSupported()) return false;
  stop();

  const starts = wordStarts(text);
  const msPerWord = Math.max(140, (420 / rate) * (text.length / Math.max(1, starts.length)));
  let index = 0;
  let boundarySeen = false;

  if (onWord && starts.length > 0) {
    onWord(0);
    activeTimer = window.setInterval(() => {
      if (boundarySeen) return;
      index += 1;
      if (index >= starts.length) {
        clearTimer();
        return;
      }
      onWord(index);
    }, msPerWord);
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(lang);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? lang;
  utterance.rate = rate;

  if (onWord) {
    utterance.onboundary = (event) => {
      boundarySeen = true;
      clearTimer();
      let next = 0;
      while (next + 1 < starts.length && starts[next + 1] <= event.charIndex) next += 1;
      if (next !== index) {
        index = next;
        onWord(index);
      }
    };
  }

  const finish = () => {
    clearTimer();
    onEnd?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;

  window.speechSynthesis.speak(utterance);
  return true;
}
