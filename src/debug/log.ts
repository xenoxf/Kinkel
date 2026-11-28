/**
 * Registro de eventos de la app (Kinkel Log).
 *
 * Todos los procesos emiten eventos con el prefijo `[kinkel]` para que se
 * puedan pegar en un issue y ver exactamente qué falló. Se pueden apagar
 * escribiendo `localStorage.setItem("kinkel:log", "0")` en la consola.
 *
 * Uso:
 *   log("audio.sounds", "playKey", { code: "KeyA" });
 *   warn("board", "line-overflow", { line: 2 });
 *   logError("app.keydown", "handler-threw", error);
 */

const STORAGE_FLAG = "kinkel:log";

let enabled = (() => {
  try {
    return localStorage.getItem(STORAGE_FLAG) !== "0";
  } catch {
    return true;
  }
})();

const listeners = new Set<(line: string) => void>();
const buffer: string[] = [];
const MAX_BUFFER = 500;

function stamp(): string {
  const d = new Date();
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function format(
  level: "log" | "warn" | "error",
  scope: string,
  event: string,
  data?: unknown,
): string {
  const head = `[kinkel][${stamp()}][${level}] ${scope} · ${event}`;
  if (data === undefined) return head;
  if (data instanceof Error) {
    return `${head} :: ${data.message}${data.stack ? `\n${data.stack}` : ""}`;
  }
  if (typeof data === "string") return `${head} :: ${data}`;
  try {
    return `${head} :: ${JSON.stringify(data)}`;
  } catch {
    return `${head} :: [no serializable]`;
  }
}

function emit(level: "log" | "warn" | "error", scope: string, event: string, data?: unknown): void {
  if (!enabled) return;
  const line = format(level, scope, event, data);

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);

  buffer.push(line);
  if (buffer.length > MAX_BUFFER) buffer.shift();
  for (const listener of listeners) listener(line);
}

export function log(scope: string, event: string, data?: unknown): void {
  emit("log", scope, event, data);
}

export function warn(scope: string, event: string, data?: unknown): void {
  emit("warn", scope, event, data);
}

export function logError(scope: string, event: string, data?: unknown): void {
  emit("error", scope, event, data);
}

export function isLogEnabled(): boolean {
  return enabled;
}

export function setLogEnabled(value: boolean): void {
  enabled = value;
  try {
    localStorage.setItem(STORAGE_FLAG, value ? "1" : "0");
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

/** Últimas líneas registradas (para el modal de diagnóstico). */
export function getLogBuffer(): readonly string[] {
  return buffer;
}

/** Se suscribe a cada línea emitida (la UI de diagnóstico). */
export function onLog(listener: (line: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Instala los escuchadores globales de errores del runtime: excepciones no
 * capturadas, promesas rechazadas y errores de React. Se llama una sola vez
 * desde main.tsx.
 */
export function installGlobalErrorLogging(): void {
  if (typeof window === "undefined") return;

  window.addEventListener("error", (event) => {
    logError("runtime.error", "uncaught", {
      message: event.message,
      file: event.filename,
      line: event.lineno,
      column: event.colno,
      error: event.error instanceof Error ? event.error : String(event.error),
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    logError("runtime.promise", "unhandled-rejection", reason instanceof Error ? reason : String(reason));
  });

  log("runtime", "global-error-logging-installed");
}
