/**
 * Voz simple con la API del navegador: una utterance, una voz del sistema,
 * sin assets, sin red y sin lógica de karaoke. Si el navegador no tiene
 * speechSynthesis, simplemente no habla (el juego sigue funcionando).
 */

let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
  if (muted) stop();
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stop(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

/** Idiomas simples que entienden todos los motores del navegador. */
function simpleLang(lang: string): string {
  if (lang.startsWith("en")) return "en-US";
  if (lang.startsWith("pt")) return "pt-BR";
  return "es-ES";
}

export function speak(text: string, lang: string, rate = 1): boolean {
  if (muted || !text.trim() || !isSpeechSupported()) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = simpleLang(lang);
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
  return true;
}
