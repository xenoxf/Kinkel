import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { motion } from "framer-motion";
import * as sounds from "./audio/sounds";
import * as speech from "./audio/speech";
import { listenAndTranscribe, speechStatus } from "./audio/recognition";
import { log, logError, warn } from "./debug/log";
import { DownloadModal } from "./components/DownloadModal";
import { Key } from "./components/Key";
import { Keyboard } from "./components/Keyboard";
import { TextStage } from "./components/TextStage";
import {
  DownloadIcon,
  LanguagesIcon,
  SpeakerIcon,
  SpeakerOffIcon,
  TrashIcon,
} from "./components/Icons";
import { cellFromText, isBoardCell, type BoardCell } from "./game/board";
import {
  BOARD_KEY_GAP,
  boardCellUnits,
  boardCellsUnits,
} from "./game/boardView";
import { CELL_W } from "./game/metrics";
import {
  keyDefForEvent,
  resolveChar,
  type KeyDef,
  type Finger,
} from "./keyboard/layout";
import { getLayout } from "./keyboard/layouts";
import { useI18n } from "./i18n";
import {
  BookIcon,
  EyeIcon,
  EyeOffIcon,
  KeyboardIcon,
  MicIcon,
  PenguinIcon,
} from "./components/Icons";
import { loadMode, saveMode, MODES } from "./modes/registry";
import type { ModeId } from "./modes/types";
import { Hands } from "./modes/typing/Hands";
import { DictationStage } from "./modes/dictation/DictationStage";
import { PronunciationStage } from "./modes/pronunciation/PronunciationStage";
import {
  DICTATION_LEVEL_COUNT,
  dictationLevels,
} from "./modes/activities/content";
import { scorePronunciation, type WordScore } from "./modes/pronunciation/score";
import { levelForText, unlockedLevel } from "./modes/curriculum";
import {
  activeProfile,
  loadProgress,
  recordSkill,
  recordWordReview,
  reviewDue,
  saveProgress,
  updateActiveProfile,
} from "./progress/progress";
import { TypingStage } from "./modes/typing/TypingStage";
import { TextMenu } from "./modes/typing/TextMenu";
import {
  isTextIdForLang,
  textMapForLang,
  textsForLang,
} from "./modes/typing/content";
import {
  applyPreset,
  loadSettings,
  presetFor,
  saveSettings,
  PRESETS,
  type ContentLang,
  type Preset,
} from "./settings/settings";
import {
  computeAccuracy,
  computePpm,
  loadTypingProgress,
  recordKeyError,
  recordLessonResult,
  saveTypingProgress,
  starsFor,
  type LessonResult,
  type TypingProgress,
} from "./modes/typing/stats";

const STORAGE_TEXT = "kinkel:board-v2";
const STORAGE_TEXT_LEGACY = "kinkel:text-v1";
const STORAGE_MUTED = "kinkel:muted-v1";
const STORAGE_HANDS = "kinkel:hands-v1";
const FLIGHT_SECONDS = 0.52;

const PREVENT_DEFAULT_CODES = new Set([
  "Tab",
  "Space",
  "Enter",
  "NumpadEnter",
  "Backspace",
  "CapsLock",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Insert",
  "Delete",
]);

function shouldPreventDefault(event: KeyboardEvent): boolean {
  if (PREVENT_DEFAULT_CODES.has(event.code)) return true;
  return (
    /^F\d{1,2}$/.test(event.code) &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey
  );
}

interface Flight {
  id: number;
  /** La tecla completa que viaja y luego se queda en la pizarra. */
  def: KeyDef;
  cell: BoardCell;
  /** Tamaño real de la tecla en pantalla. */
  width: number;
  height: number;
  /** Escala final para aterrizar del tamaño de la mini tecla. */
  endScale: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Línea del texto donde aterrizará la tecla. */
  line: number;
  /** Tecla que no está en el dibujo: aparece desde los alrededores. */
  remote: boolean;
  /** Índice de carácter destino en el modo mecanografía. */
  typingIndex?: number;
}

interface SpawnRequest {
  def: KeyDef;
  cell: BoardCell;
  remote?: boolean;
  /** Línea destino (Enter puede aterrizar en la línea anterior). */
  line?: number;
  typingIndex?: number;
}

function cellFromKey(
  def: KeyDef,
  char: string,
  shift: boolean,
  caps: boolean,
): BoardCell {
  return {
    char,
    code: def.code,
    shift,
    caps,
    kind: def.kind,
    finger: def.finger,
  };
}

function hashText(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Punto de aparición para teclas que no existen en el teclado de la app.
 * Se elige un lado del teclado de forma estable según el código de la tecla,
 * para que Ctrl siempre entre por el mismo lado y no baile entre pulsaciones.
 */
function spawnAroundKeyboard(
  def: KeyDef,
  width: number,
  height: number,
): { x: number; y: number } {
  const wrap = document.querySelector<HTMLElement>(".keyboard-wrap");
  const rect = wrap?.getBoundingClientRect();
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;

  if (!rect) {
    return {
      x: (viewportW - width) / 2,
      y: viewportH - height - 24,
    };
  }

  const hash = hashText(def.code);
  const side = hash % 4;
  const fraction = ((hash >>> 4) % 1000) / 1000;
  const minX = -width * 0.35;
  const maxX = viewportW - width * 0.65;
  const minY = 8;
  const maxY = viewportH - height - 8;

  let x = rect.left + (rect.width - width) / 2;
  let y = rect.top + (rect.height - height) / 2;

  switch (side) {
    case 0:
      x = rect.left - width * 0.55;
      y = rect.top + fraction * Math.max(0, rect.height - height);
      break;
    case 1:
      x = rect.right - width * 0.45;
      y = rect.top + fraction * Math.max(0, rect.height - height);
      break;
    case 2:
      x = rect.left + fraction * Math.max(0, rect.width - width);
      y = rect.top - height * 0.65;
      break;
    default:
      x = rect.left + fraction * Math.max(0, rect.width - width);
      y = rect.bottom - height * 0.35;
      break;
  }

  return { x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) };
}

function loadLines(): BoardCell[][] {
  try {
    const raw = localStorage.getItem(STORAGE_TEXT);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every(
          (line) => Array.isArray(line) && line.every(isBoardCell),
        )
      ) {
        const lines = (parsed as BoardCell[][]).slice(-80);
        log("app.board", "loaded", { source: STORAGE_TEXT, lines: lines.length });
        return lines;
      }
      warn("app.board", "corrupt-main-storage", { raw: raw.slice(0, 120) });
    }

    // Migración desde la versión que guardaba solo texto.
    const legacyRaw = localStorage.getItem(STORAGE_TEXT_LEGACY);
    if (legacyRaw) {
      const parsed: unknown = JSON.parse(legacyRaw);
      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every((line) => typeof line === "string")
      ) {
        const lines = (parsed as string[])
          .map((line) => Array.from(line).map(cellFromText))
          .slice(-80);
        log("app.board", "migrated-legacy", { lines: lines.length });
        return lines;
      }
      warn("app.board", "corrupt-legacy-storage", { raw: legacyRaw.slice(0, 120) });
    }
  } catch (error) {
    warn("app.board", "load-failed", error as Error);
  }
  log("app.board", "empty");
  return [[]];
}

function loadMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_MUTED) === "1";
  } catch {
    return false;
  }
}

function loadHandsHidden(): boolean {
  try {
    return localStorage.getItem(STORAGE_HANDS) === "1";
  } catch {
    return false;
  }
}

// El plegado depende del layout activo (ver KeyboardLayout.fold): en español
// la ñ es letra distinta, en portugués lo es la ç, y en inglés no hay tildes.

/** Sesión de escritura para el modo mecanografía (solo en memoria). */
interface TypingSession {
  /** Índice del próximo carácter del texto objetivo. */
  cursor: number;
  errors: number;
  /** Cambia con cada error para re-animar la sacudida. */
  shake: number;
  /** Reloj monotónico del primer carácter correcto (performance.now, ms). */
  startedAt: number | null;
  result: LessonResult | null;
}

/** Reloj monotónico en ms (performance.now), con Date.now como respaldo. */
function monotonicNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function freshTypingSession(): TypingSession {
  return { cursor: 0, errors: 0, shake: 0, startedAt: null, result: null };
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const { t } = useI18n();
  const [settings, setSettings] = useState(loadSettings);
  const layout = getLayout(settings.layout);

  const [lines, setLines] = useState<BoardCell[][]>(loadLines);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [spawnQueue, setSpawnQueue] = useState<SpawnRequest[]>([]);
  const [pressed, setPressed] = useState<ReadonlySet<string>>(() => new Set());
  const [shiftHeld, setShiftHeld] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [pendingAccent, setPendingAccent] = useState<string | null>(null);
  // Espejo síncrono: varias teclas muertas/letras pueden procesarse en el
  // mismo tick y deben ver el acento pendiente más reciente.
  const pendingAccentRef = useRef<string | null>(null);
  const updatePendingAccent = (value: string | null) => {
    pendingAccentRef.current = value;
    setPendingAccent(value);
  };
  const [muted, setMuted] = useState(loadMuted);
  const [flashLine, setFlashLine] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [mode, setMode] = useState<ModeId>(loadMode);
  const [typingProgress, setTypingProgress] =
    useState<TypingProgress>(loadTypingProgress);
  const [textId, setTextId] = useState<string>(() => {
    const lang = loadSettings().contentLang;
    const saved = loadTypingProgress().lastLessonId;
    return saved && isTextIdForLang(lang, saved)
      ? saved
      : textsForLang(lang)[0].id;
  });
  const [textPickerOpen, setTextPickerOpen] = useState(false);
  const [presetPickerOpen, setPresetPickerOpen] = useState(false);
  const [handsHidden, setHandsHidden] = useState(loadHandsHidden);
  const [typingSession, setTypingSession] =
    useState<TypingSession>(freshTypingSession);
  // Espejo síncrono de la sesión: la rama de mecanografía debe leer siempre
  // el estado más reciente aunque varios keydowns caigan en el mismo tick.
  const typingSessionRef = useRef(typingSession);

  // Dictado
  const [dictationLevel, setDictationLevel] = useState(1);
  const [dictationIndex, setDictationIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [dictStatus, setDictStatus] = useState<"correct" | "wrong" | null>(null);
  // Pronunciación
  const [pronStatus, setPronStatus] = useState<
    "idle" | "listening" | "done" | "error"
  >("idle");
  const [pronSelfDone, setPronSelfDone] = useState(false);
  const [pronTranscript, setPronTranscript] = useState("");
  const [pronScore, setPronScore] = useState<number | null>(null);
  const [pronWords, setPronWords] = useState<WordScore[]>([]);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const [maxLineUnits, setMaxLineUnits] = useState(() =>
    Math.max(10, Math.floor((window.innerWidth - 320) / CELL_W)),
  );

  const stageHolderRef = useRef<HTMLDivElement>(null);
  const flightSeq = useRef(0);
  const maxLineUnitsRef = useRef(maxLineUnits);
  const keyDownRef = useRef<(event: KeyboardEvent) => void>(() => { });
  const isWeb = !isTauri();
  const closeDownload = useCallback(() => setDownloadOpen(false), []);

  // El modo vive también en <html> para que el fondo de la página siga el tema.
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    log("app.mode", "applied", { mode });
    return () => {
      delete document.documentElement.dataset.mode;
    };
  }, [mode]);

  useEffect(() => {
    log("app.settings", "save", settings);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    document.documentElement.lang = settings.uiLang;
    log("app.i18n", "ui-lang", { uiLang: settings.uiLang });
  }, [settings.uiLang]);

  const changePreset = (id: Preset["id"]) => {
    log("app.settings", "change-preset", { id });
    setSettings((prev) => applyPreset(prev, id));
    updatePendingAccent(null);
  };

  /** Al escribir no importan mayúsculas ni tildes; cada idioma conserva
   *  sus letras distintas (ñ, ç) según el layout activo. */
  const sameTypedChar = (a: string, b: string) =>
    layout.fold(a) === layout.fold(b);

  const texts = textsForLang(settings.contentLang);
  const textMap = useMemo(
    () => textMapForLang(settings.contentLang),
    [settings.contentLang],
  );
  const typingText = textMap.get(textId) ?? texts[0];
  const targetChars = useMemo(
    () => Array.from(typingText.contenido),
    [typingText],
  );

  const dictationByLevel = useMemo(
    () => dictationLevels(settings.contentLang),
    [settings.contentLang],
  );
  const dictationList = dictationByLevel[dictationLevel - 1] ?? [];
  const dictationItem =
    dictationList[dictationIndex % Math.max(1, dictationList.length)] ?? null;
  const srsBoxFor = (word: string) =>
    activeProfile(loadProgress()).words[
      `${settings.contentLang}:${word.toLocaleLowerCase(settings.contentLang)}`
    ]?.box ?? 0;
  const mastery = activeProfile(loadProgress()).skills;
  const currentLevel = levelForText(settings.contentLang, textId);
  const allowedLevel = unlockedLevel(mastery);
  const currentMode = MODES.find((entry) => entry.id === mode) ?? MODES[0];

  const switchMode = (next: ModeId) => {
    if (next === mode) {
      log("app.mode", "switch-ignored-same", { next });
      return;
    }
    log("app.mode", "switch", { from: mode, to: next });
    setMode(next);
    saveMode(next);
    updatePendingAccent(null);
    speech.stop();
  };

  useEffect(() => {
    let alive = true;
    void speechStatus().then(
      (status) => {
        if (!alive) return;
        log("app.speech", "availability", status);
        setSpeechAvailable(status.available);
      },
      (error: unknown) => {
        warn("app.speech", "availability-failed", error as Error);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  const persistLastLesson = useCallback((id: string) => {
    setTypingProgress((prev) => {
      if (prev.lastLessonId === id) return prev;
      const next = { ...prev, lastLessonId: id };
      saveTypingProgress(next);
      return next;
    });
  }, []);

  const resetTyping = (id?: string) => {
    const target = id ?? textId;
    const fresh = freshTypingSession();
    setTextId(target);
    setTypingSession(fresh);
    typingSessionRef.current = fresh;
    updatePendingAccent(null);
    persistLastLesson(target);
  };

  const textStars = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(typingProgress.lessons).map(([id, lesson]) => [id, lesson.stars]),
      ),
    [typingProgress],
  );

  /** Contenido seleccionable en cada modo. El juego de teclas no tiene textos. */
  const textPicker = useMemo(() => {
    if (mode === "typing" || mode === "pronunciation") {
      return {
        texts,
        stars: textStars,
        currentId: typingText.id,
        onSelect: (id: string) => resetTyping(id),
      };
    }
    if (mode === "dictation") {
      return {
        texts: dictationList.map((entry) => ({ id: entry.id, titulo: entry.word })),
        stars: undefined,
        currentId: dictationList[dictationIndex]?.id ?? "",
        onSelect: (id: string) => {
          const index = dictationList.findIndex((entry) => entry.id === id);
          if (index < 0) return;
          setDictationIndex(index);
          setDraft("");
          setDictStatus(null);
        },
      };
    }
    return null;
  }, [
    mode,
    texts,
    textStars,
    typingText.id,
    resetTyping,
    dictationList,
    dictationIndex,
  ]);

  // Al cambiar de idioma de contenido, el texto anterior ya no pertenece
  // al paquete activo: empezamos por el primero del nuevo idioma.
  useEffect(() => {
    if (!isTextIdForLang(settings.contentLang, textId)) {
      resetTyping(textsForLang(settings.contentLang)[0].id);
    }
  }, [settings.contentLang, textId]);

  const nextText = (() => {
    const index = texts.findIndex((entry) => entry.id === textId);
    if (index < 0 || index >= texts.length - 1) return null;
    const next = texts[index + 1];
    return () => resetTyping(next.id);
  })();

  const readText = () => {
    log("app.voice", "read-text", { lang: settings.voiceLang, textId });
    speech.speak(typingText.contenido, settings.voiceLang, 0.92);
  };

  const readInstructions = () => {
    log("app.voice", "read-instructions", { lang: settings.uiLang });
    speech.speak(t("kids.instructions"), settings.uiLang, 0.95);
  };

  useEffect(() => {
    speech.stop();
    setPronStatus("idle");
    setPronSelfDone(false);
    log("app.stage", "reset-on-context-change", { mode, textId });
  }, [mode, textId]);

  const playText = (text: string, lang = settings.contentLang) => {
    log("app.voice", "play", { lang, preview: text.slice(0, 40) });
    speech.speak(text, lang, 0.85);
  };

  const checkDictation = () => {
    if (!dictationItem) {
      warn("app.dictation", "check-without-item");
      return;
    }
    const correct = layout.fold(draft.trim()) === layout.fold(dictationItem.word);
    log("app.dictation", "check", {
      item: dictationItem.word,
      draft,
      correct,
      box: srsBoxFor(dictationItem.word),
    });
    if (correct) {
      const next = updateActiveProfile(loadProgress(), (profile) =>
        recordWordReview(
          profile,
          dictationItem.word,
          dictationItem.lang as ContentLang,
          true,
          Date.now(),
        ),
      );
      saveProgress(next);
      setDictStatus("correct");
      sounds.playComplete();
    } else {
      setDictStatus("wrong");
      sounds.playError();
    }
  };

  const nextDictation = () => {
    log("app.dictation", "next", { from: dictationIndex });
    setDictationIndex((index) => index + 1);
    setDraft("");
    setDictStatus(null);
  };

  const reviewDueWords = () => {
    const due = reviewDue(activeProfile(loadProgress()), Date.now());
    if (due.length === 0) {
      log("app.dictation", "review-none");
      return;
    }
    const word = due[0].word.toLocaleLowerCase();
    const index = dictationList.findIndex(
      (item) => item.word.toLocaleLowerCase() === word,
    );
    log("app.dictation", "review", { due: due.length, word, index });
    if (index >= 0) setDictationIndex(index);
    else warn("app.dictation", "review-word-not-in-list", { word, list: dictationList.length });
    setDraft("");
    setDictStatus(null);
  };

  const speakPronunciation = async () => {
    if (!speechAvailable) {
      warn("app.pron", "speak-unavailable", { status: pronStatus });
      return;
    }
    speech.stop();
    setPronStatus("listening");
    log("app.pron", "listening-start", { lang: settings.voiceLang });
    try {
      const transcript = await listenAndTranscribe(settings.voiceLang, 4);
      const { score, words } = scorePronunciation(
        typingText.contenido,
        transcript,
        layout.fold,
      );
      log("app.pron", "scored", { score, transcript, words: words.length });
      setPronTranscript(transcript);
      setPronScore(score);
      setPronWords(words);
      setPronStatus("done");
      if (score >= 80) sounds.playComplete();
    } catch (error) {
      // Sin resultado audible: se marca error para poder reintentar y se
      // mantiene la práctica con autoevaluación como salida.
      warn("app.pron", "speak-failed", error as Error);
      setPronStatus("error");
    }
  };

  const nextTextId = () => {
    const index = texts.findIndex((entry) => entry.id === textId);
    return index >= 0 && index < texts.length - 1 ? texts[index + 1].id : textId;
  };

  const toggleHands = () => {
    setHandsHidden((hidden) => {
      const next = !hidden;
      log("app.typing", "toggle-hands", { handsHidden: next });
      try {
        localStorage.setItem(STORAGE_HANDS, next ? "1" : "0");
      } catch {
        /* sin almacenamiento: se ignora */
      }
      return next;
    });
  };

  useEffect(() => {
    maxLineUnitsRef.current = maxLineUnits;
  }, [maxLineUnits]);

  // Ancho disponible para el texto → cuántas unidades de letra caben por línea.
  useEffect(() => {
    const holder = stageHolderRef.current;
    if (!holder) return;

    const recompute = () => {
      const sample = holder.querySelector<HTMLElement>(".line-text");
      const width = sample?.clientWidth ?? 0;
      if (width > 60) {
        const next = Math.max(10, Math.floor(width / CELL_W));
        setMaxLineUnits((prev) => {
          if (prev !== next) log("app.board", "line-width", { px: width, cellW: CELL_W, units: next });
          return next;
        });
      } else if (sample) {
        warn("app.board", "line-width-too-small", { px: width });
      }
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    sounds.setMuted(muted);
    speech.setMuted(muted);
    log("app.audio", "muted", { muted });
    try {
      localStorage.setItem(STORAGE_MUTED, muted ? "1" : "0");
    } catch {
      /* sin almacenamiento: se ignora */
    }
  }, [muted]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEXT, JSON.stringify(lines.slice(-80)));
      localStorage.removeItem(STORAGE_TEXT_LEGACY);
    } catch (error) {
      warn("app.board", "persist-failed", error as Error);
    }
  }, [lines]);

  useEffect(() => {
    if (flashLine === null) return;
    const timer = window.setTimeout(() => setFlashLine(null), 900);
    return () => window.clearTimeout(timer);
  }, [flashLine]);

  /**
   * Procesa una tecla por vez: mide la tecla completa (o el punto de
   * aparición si no existe en el dibujo) y su casilla destino, y lanza
   * la tecla voladora. Si la línea está llena, primero crea una línea
   * nueva y se volverá a procesar en el siguiente render.
   */
  useEffect(() => {
    if (spawnQueue.length === 0) return;

    const request = spawnQueue[0];

    // Modo mecanografía: la tecla vuela hasta el hueco del carácter actual.
    if (request.typingIndex !== undefined) {
      const keyEl =
        document.querySelector<HTMLElement>(
          `.keyboard [data-key="${request.cell.code}"]`,
        );
      const slotEl = document.querySelector<HTMLElement>(
        `.typing-text [data-idx="${request.typingIndex}"]`,
      );

      if (!keyEl || !slotEl) {
        warn("app.flight", "typing-slot-missing", {
          code: request.cell.code,
          typingIndex: request.typingIndex,
          keyFound: Boolean(keyEl),
          slotFound: Boolean(slotEl),
        });
      }

      if (keyEl && slotEl) {
        const keyRect = keyEl.getBoundingClientRect();
        const slotRect = slotEl.getBoundingClientRect();
        const width = Math.min(keyRect.width, keyRect.height * 2.8);
        const height = keyRect.height;

        const flight: Flight = {
          id: ++flightSeq.current,
          def: request.def,
          cell: request.cell,
          width,
          height,
          endScale: clamp((slotRect.width + 2) / width, 0.16, 0.5),
          fromX: keyRect.left + keyRect.width / 2 - width / 2,
          fromY: keyRect.top,
          toX: slotRect.left + slotRect.width / 2 - width / 2,
          toY: slotRect.top + slotRect.height / 2 - height / 2,
          line: -1,
          remote: false,
          typingIndex: request.typingIndex,
        };

        setFlights((prev) => [...prev, flight]);
      }

      setSpawnQueue((queue) => queue.slice(1));
      return;
    }

    const knownDef = layout.keyByCode[request.cell.code];
    const keyEl =
      request.remote || !knownDef
        ? null
        : document.querySelector<HTMLElement>(
          `.keyboard [data-key="${knownDef.code}"]`,
        );

    const lastIndex = lines.length - 1;
    let targetLine = Math.min(request.line ?? lastIndex, lastIndex);
    if (targetLine < 0) targetLine = 0;

    const pendingUnitsOn = (line: number) =>
      flights.reduce(
        (units, flight) =>
          units + (flight.line === line ? boardCellUnits(flight.cell) : 0),
        0,
      );

    const cellUnits = boardCellUnits(request.cell);
    let plannedUnits =
      boardCellsUnits(lines[targetLine]) + pendingUnitsOn(targetLine);

    if (plannedUnits + cellUnits > maxLineUnitsRef.current) {
      log("app.flight", "line-overflow", {
        targetLine,
        plannedUnits: +plannedUnits.toFixed(2),
        cellUnits: +cellUnits.toFixed(2),
        maxLineUnits: maxLineUnitsRef.current,
      });
      if (targetLine === lines.length - 1) {
        setLines((prev) => [...prev, []]);
        return;
      }

      // La línea de Enter ya se cerró y estaba llena: cae en la nueva.
      targetLine = lines.length - 1;
      plannedUnits =
        boardCellsUnits(lines[targetLine]) + pendingUnitsOn(targetLine);
      if (plannedUnits + cellUnits > maxLineUnitsRef.current) {
        setLines((prev) => [...prev, []]);
        return;
      }
    }

    const lineEl = document.querySelector<HTMLElement>(
      `.line-text[data-line="${targetLine}"]`,
    );
    if (!lineEl) {
      // Sin esto la cola se quedaría atascada para siempre.
      warn("app.flight", "line-element-missing", {
        targetLine,
        totalLines: lines.length,
        knownLines: document.querySelectorAll(".line-text").length,
      });
      setSpawnQueue((queue) => queue.slice(1));
      return;
    }

    const lineRect = lineEl.getBoundingClientRect();
    const remote = keyEl === null;
    let width = 0;
    let height = 0;
    let fromX = 0;
    let fromY = 0;

    if (keyEl) {
      const keyRect = keyEl.getBoundingClientRect();

      // La barra espaciadora mide 9u: se limita el ancho para que la tecla
      // voladora no sea gigante, pero conserva el aspecto de una tecla.
      width = Math.min(keyRect.width, keyRect.height * 2.8);
      height = keyRect.height;
      fromX = keyRect.left + keyRect.width / 2 - width / 2;
      fromY = keyRect.top;
    } else {
      const sampleKey = document.querySelector<HTMLElement>(".keyboard .key");
      const sampleRect = sampleKey?.getBoundingClientRect();
      height = sampleRect?.height ?? 44;

      const labelLength = Math.max(1, Array.from(request.def.label).length);
      width = Math.max(
        height * 1.1,
        Math.min(
          height * 2.6,
          labelLength * height * 0.42 + height * 0.25,
        ),
      );

      const origin = spawnAroundKeyboard(request.def, width, height);
      fromX = origin.x;
      fromY = origin.y;
    }

    const cellWidth = cellUnits * CELL_W;
    const cellCenterX =
      lineRect.left + plannedUnits * CELL_W + cellWidth / 2;
    const cellCenterY = lineRect.top + lineRect.height / 2;
    const targetWidth = Math.max(CELL_W * 0.6, cellWidth - BOARD_KEY_GAP);
    const endScale = clamp(targetWidth / width, 0.22, 0.9);

    const flight: Flight = {
      id: ++flightSeq.current,
      def: request.def,
      cell: request.cell,
      width,
      height,
      endScale,
      fromX,
      fromY,
      toX: cellCenterX - width / 2,
      toY: cellCenterY - height / 2,
      line: targetLine,
      remote,
    };

    setFlights((prev) => [...prev, flight]);
    setSpawnQueue((queue) => queue.slice(1));
  }, [spawnQueue, lines, flights]);

  const expectedChar = typingSession.result
    ? undefined
    : targetChars[typingSession.cursor];
  const nextFinger = expectedChar
    ? (layout.keyForChar(expectedChar)?.finger ?? null)
    : null;
  const pressedFingers = useMemo(() => {
    const set = new Set<Finger>();
    for (const code of pressed) {
      const def = layout.keyByCode[code];
      if (def) set.add(def.finger);
    }
    return set;
  }, [pressed]);

  const caret = useMemo(() => {
    const last = lines.length - 1;
    const pendingUnits = flights.reduce(
      (units, flight) =>
        units + (flight.line === last ? boardCellUnits(flight.cell) : 0),
      0,
    );
    return {
      line: last,
      offset: (boardCellsUnits(lines[last]) + pendingUnits) * CELL_W,
    };
  }, [lines, flights]);

  const landFlight = (flight: Flight) => {
    setFlights((prev) => prev.filter((item) => item.id !== flight.id));
    if (flight.typingIndex !== undefined) return; // el carácter ya avanzó
    setLines((prev) => {
      const next = [...prev];
      while (next.length <= flight.line) next.push([]);
      next[flight.line] = [...next[flight.line], flight.cell];
      return next;
    });
    log("app.flight", "landed", {
      id: flight.id,
      line: flight.line,
      char: flight.cell.char,
      kind: flight.cell.kind ?? null,
      remote: flight.remote,
    });
  };

  const typeDirect = (cell: BoardCell, line?: number) => {
    setLines((prev) => {
      const next = [...prev];
      let index =
        line !== undefined && line >= 0 && line < next.length
          ? line
          : next.length - 1;

      if (
        boardCellsUnits(next[index]) + boardCellUnits(cell) >
        maxLineUnitsRef.current
      ) {
        if (index === next.length - 1) {
          next.push([]);
          index = next.length - 1;
        } else {
          index = next.length - 1;
          if (
            boardCellsUnits(next[index]) + boardCellUnits(cell) >
            maxLineUnitsRef.current
          ) {
            next.push([]);
            index = next.length - 1;
          }
        }
      }

      next[index] = [...next[index], cell];
      return next;
    });
  };

  const commitCell = (
    def: KeyDef,
    cell: BoardCell,
    options?: { line?: number; remote?: boolean },
  ) => {
    if (reducedMotion) {
      typeDirect(cell, options?.line);
      return;
    }

    setSpawnQueue((queue) => [
      ...queue,
      { def, cell, remote: options?.remote, line: options?.line },
    ]);
  };

  /**
   * Rama del modo mecanografía: la tecla correcta avanza el cursor (y su
   * tecla vuela al hueco del carácter); la incorrecta sacude y cuenta.
   * Las teclas muertas se componen igual que en el modo libre.
   */
  const handleTypingKey = (def: KeyDef, event: KeyboardEvent) => {
    const shift = event.shiftKey;
    const caps = event.getModifierState("CapsLock");

    if (def.kind === "backspace") {
      updatePendingAccent(null);
      const session = typingSessionRef.current;
      if (session.result || session.cursor === 0) return;
      const next = { ...session, cursor: session.cursor - 1 };
      typingSessionRef.current = next;
      setTypingSession(next);
      return;
    }

    if (def.kind === "dead") {
      const accent = shift ? (def.shiftLabel ?? def.label) : def.label;
      updatePendingAccent(accent);
      return;
    }

    const session = typingSessionRef.current;
    if (session.result) return; // lección terminada

    let produced: string | null = null;
    if (def.kind === "space") produced = " ";
    else if (def.kind === "letter" || def.kind === "punct") {
      produced = resolveChar(def, shift, caps);
    }
    if (!produced) return; // modificadores y teclas sin carácter

    const accentPending = pendingAccentRef.current;
    if (accentPending) {
      const composed = layout.accents[accentPending]?.compose[produced];
      updatePendingAccent(null);
      if (composed) produced = composed;
    }

    if (targetChars.length === 0) return;
    const targetIndex = session.cursor;
    const expected = targetChars[targetIndex];

    if (sameTypedChar(produced, expected)) {
      const startedAt = session.startedAt ?? monotonicNow();
      const cursor = targetIndex + 1;
      const done = cursor >= targetChars.length;
      let result: LessonResult | null = null;

      if (done) {
        // Reloj monotónico: en Tauri (WebKitGTK) o en ráfagas de tecleo el
        // delta de Date.now() puede llegar a 0 e inflar/congelar el medidor.
        const elapsed = Math.max(250, monotonicNow() - startedAt);
        const ppm = computePpm(targetChars.length, elapsed);
        const accuracy = computeAccuracy(
          targetChars.length,
          session.errors,
        );
        result = { ppm, accuracy, stars: starsFor(accuracy) };
        const finished = result;
        log("app.typing", "lesson-complete", {
          lesson: typingText.id,
          chars: targetChars.length,
          elapsedMs: Math.round(monotonicNow() - startedAt),
          ...finished,
          errors: session.errors,
        });
        const skill = `level-${levelForText(settings.contentLang, typingText.id)}`;
        saveProgress(
          updateActiveProfile(loadProgress(), (profile) =>
            recordSkill(profile, skill, finished.stars >= 2),
          ),
        );
        setTypingProgress((prev) => {
          const next = recordLessonResult(prev, typingText.id, finished);
          saveTypingProgress(next);
          return next;
        });
        sounds.playComplete();
      }

      if (!reducedMotion) {
        setSpawnQueue((q) => [
          ...q,
          {
            def,
            cell: cellFromKey(def, expected, shift, caps),
            typingIndex: targetIndex,
          },
        ]);
      }

      const next = { ...session, cursor, startedAt, result };
      typingSessionRef.current = next;
      setTypingSession(next);
      return;
    }

    sounds.playError();
    const errored = { ...session, errors: session.errors + 1, shake: session.shake + 1 };
    typingSessionRef.current = errored;
    setTypingSession(errored);
    log("app.typing", "wrong-key", {
      produced,
      expected,
      code: def.code,
      kind: def.kind,
      accentPending,
      errors: errored.errors,
    });
    setTypingProgress((prev) => {
      const next = recordKeyError(prev, def.code);
      saveTypingProgress(next);
      return next;
    });
  };

  /** Carácter producido por una tecla, con composición de acento pendiente. */
  const charFromEvent = (def: KeyDef, event: KeyboardEvent): string | null => {
    const shift = event.shiftKey;
    const caps = event.getModifierState("CapsLock");
    let produced: string | null = null;
    if (def.kind === "space") produced = " ";
    else if (def.kind === "letter" || def.kind === "punct") {
      produced = resolveChar(def, shift, caps);
    }
    const accent = pendingAccentRef.current;
    if (accent && produced) {
      const composed = layout.accents[accent]?.compose[produced];
      updatePendingAccent(null);
      if (composed) produced = composed;
    }
    return produced;
  };

  const handleDictationKey = (def: KeyDef, event: KeyboardEvent) => {
    if (def.kind === "dead") {
      updatePendingAccent(event.shiftKey ? def.shiftLabel ?? def.label : def.label);
      return;
    }
    if (def.kind === "backspace") {
      setDraft((current) => current.slice(0, -1));
      setDictStatus(null);
      return;
    }
    if (def.kind === "enter") {
      checkDictation();
      return;
    }
    const produced = charFromEvent(def, event);
    if (produced) {
      setDraft((current) => current + produced);
      setDictStatus(null);
    } else {
      log("app.dictation", "key-no-output", { code: def.code, kind: def.kind, key: event.key });
    }
  };

  const handleBackspace = () => {
    updatePendingAccent(null);

    if (spawnQueue.length > 0) {
      setSpawnQueue((queue) => queue.slice(0, -1));
      return;
    }

    const lastIndex = lines.length - 1;
    let lastFlightPos = -1;
    flights.forEach((flight, index) => {
      if (flight.line === lastIndex) lastFlightPos = index;
    });
    if (lastFlightPos >= 0) {
      setFlights((prev) => prev.filter((_, index) => index !== lastFlightPos));
      return;
    }

    setLines((prev) => {
      const next = [...prev];
      const index = next.length - 1;
      if (next[index].length > 0) {
        next[index] = next[index].slice(0, -1);
        return next;
      }
      if (next.length > 1) next.pop();
      return next;
    });
  };

  const handleEnter = (def: KeyDef, event: KeyboardEvent) => {
    updatePendingAccent(null);
    const lastIndex = lines.length - 1;
    const hasContent =
      lines[lastIndex].length > 0 ||
      flights.some((flight) => flight.line === lastIndex);

    commitCell(
      def,
      cellFromKey(
        def,
        def.label,
        event.shiftKey,
        event.getModifierState("CapsLock"),
      ),
      { line: lastIndex },
    );
    setLines((prev) => [...prev, []]);

    if (hasContent) setFlashLine(lastIndex);
  };

  const handleCharKey = (def: KeyDef, event: KeyboardEvent) => {
    const shift = event.shiftKey;
    const caps = event.getModifierState("CapsLock");
    const known = layout.keyByCode[def.code];

    let char = known
      ? resolveChar(def, shift, caps)
      : Array.from(event.key).length === 1
        ? event.key
        : def.label;
    if (!char) return;

    const accentPending = pendingAccentRef.current;
    if (accentPending) {
      const composed = layout.accents[accentPending]?.compose[char];
      updatePendingAccent(null);
      if (composed) char = composed;
    }

    commitCell(def, cellFromKey(def, char, shift, caps));
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    try {
      handleKeyDownInner(event);
    } catch (error) {
      logError("app.keydown", "handler-threw", {
        key: event.key,
        code: event.code,
        mode,
        error,
      });
      warn("app.keydown", "recovered", { key: event.key, code: event.code });
    }
  };

  const handleKeyDownInner = (event: KeyboardEvent): void => {
    log("app.keydown", "key", {
      key: event.key,
      code: event.code,
      mode,
      shift: event.shiftKey,
      ctrl: event.ctrlKey,
      alt: event.altKey,
      meta: event.metaKey,
      capsLock: event.getModifierState("CapsLock"),
      repeat: event.repeat,
      target: (event.target as HTMLElement | null)?.tagName ?? null,
      pendingAccent: pendingAccentRef.current,
    });

    if (confirmClear || downloadOpen || textPickerOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmClear(false);
        setDownloadOpen(false);
        setTextPickerOpen(false);
      }
      log("app.keydown", "blocked-modal-open", { key: event.key });
      return;
    }

    const def = keyDefForEvent(event, layout.keyByCode);

    if (shouldPreventDefault(event)) event.preventDefault();

    setPressed((prev) => {
      if (prev.has(event.code)) return prev;
      const next = new Set(prev);
      next.add(event.code);
      return next;
    });
    if (def.kind === "shift") setShiftHeld(true);
    setCapsOn(event.getModifierState("CapsLock"));

    if (event.repeat) {
      log("app.keydown", "auto-repeat", { code: event.code });
      return;
    }

    sounds.playKey(def.code);

    if (mode === "dictation") {
      handleDictationKey(def, event);
      return;
    }
    if (mode === "pronunciation") {
      log("app.keydown", "ignored-pronunciation", { code: event.code });
      return; // la frase se responde con la voz
    }
    if (mode === "typing") {
      handleTypingKey(def, event);
      return;
    }

    switch (def.kind) {
      case "shift":
      case "caps":
      case "tab":
      case "mod":
        commitCell(
          def,
          cellFromKey(
            def,
            def.label,
            event.shiftKey,
            event.getModifierState("CapsLock"),
          ),
          { remote: Boolean(def.synthetic) },
        );
        return;
      case "backspace":
        handleBackspace();
        return;
      case "enter":
        handleEnter(def, event);
        return;
      case "space": {
        const caps = event.getModifierState("CapsLock");
        updatePendingAccent(null);
        commitCell(def, cellFromKey(def, " ", event.shiftKey, caps));
        return;
      }
      case "dead": {
        const accent = event.shiftKey
          ? (def.shiftLabel ?? def.label)
          : def.label;
        updatePendingAccent(accent);
        commitCell(
          def,
          cellFromKey(
            def,
            def.label,
            event.shiftKey,
            event.getModifierState("CapsLock"),
          ),
        );
        return;
      }
      case "letter":
      case "punct":
        handleCharKey(def, event);
        return;
    }
  };

  useEffect(() => {
    keyDownRef.current = handleKeyDown;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyDownRef.current(event);
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
        setShiftHeld(false);
      }
      setPressed((prev) => {
        if (!prev.has(event.code)) return prev;
        const next = new Set(prev);
        next.delete(event.code);
        return next;
      });
    };
    const onBlur = () => {
      setPressed(new Set());
      setShiftHeld(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const clearAll = () => {
    log("app.board", "clear-all", { lines: lines.length });
    setLines([[]]);
    setFlights([]);
    setSpawnQueue([]);
    updatePendingAccent(null);
    setConfirmClear(false);
    try {
      localStorage.removeItem(STORAGE_TEXT);
    } catch {
      /* se ignora */
    }
  };

  const accentHint =
    pendingAccent === "´"
      ? "´ + vocal = á é í ó ú"
      : pendingAccent === "¨"
        ? "¨ + vocal = ü"
        : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img className="brand-icon" src="/kinkel.svg" alt="" />
          <div className="brand-text">
            <h1 className="brand-name">Kinkel</h1>
            <p className="brand-tag">{t(currentMode.taglineKey)}</p>
          </div>
        </div>
        <div className="mode-switch" role="tablist" aria-label={t("mode.switch")}>
          {MODES.map((entry) => {
            const active = mode === entry.id;
            const label = t(entry.labelKey);
            const icon =
              entry.id === "kids" ? <PenguinIcon size={18} /> :
              entry.id === "typing" ? <KeyboardIcon size={18} /> :
              entry.id === "dictation" ? <SpeakerIcon size={18} /> :
              <MicIcon size={18} />;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={label}
                title={label}
                className={active ? "mode-btn mode-btn--active" : "mode-btn"}
                onClick={(event) => {
                  switchMode(entry.id);
                  event.currentTarget.blur();
                }}
              >
                {icon}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <div className="topbar-actions">
          <div className="text-menu-wrap">
            <button
              type="button"
              className={
                presetPickerOpen
                  ? "icon-btn icon-btn--picker icon-btn--picker-open"
                  : "icon-btn icon-btn--picker"
              }
              onClick={(event) => {
                setPresetPickerOpen((open) => !open);
                event.currentTarget.blur();
              }}
              title={t("settings.preset")}
              aria-label={t("settings.preset")}
              aria-haspopup="menu"
              aria-expanded={presetPickerOpen}
            >
              <LanguagesIcon size={20} />
            </button>
            {presetPickerOpen ? (
              <TextMenu
                label={t("settings.preset")}
                texts={PRESETS.map((preset) => ({
                  id: preset.id,
                  titulo: t(preset.labelKey),
                }))}
                currentId={presetFor(settings)?.id ?? "es"}
                onSelect={(id) => {
                  changePreset(id as Preset["id"]);
                  setPresetPickerOpen(false);
                }}
                onClose={() => setPresetPickerOpen(false)}
              />
            ) : null}
          </div>
          {textPicker ? (
            <div className="text-menu-wrap">
              <button
                type="button"
                className={
                  textPickerOpen
                    ? "icon-btn icon-btn--picker icon-btn--picker-open"
                    : "icon-btn icon-btn--picker"
                }
                onClick={(event) => {
                  setTextPickerOpen((open) => !open);
                  event.currentTarget.blur();
                }}
                title={t("action.chooseText")}
                aria-label={t("action.chooseText")}
                aria-haspopup="menu"
                aria-expanded={textPickerOpen}
              >
                <BookIcon />
              </button>
              {textPickerOpen ? (
                <TextMenu
                  texts={textPicker.texts}
                  stars={textPicker.stars}
                  currentId={textPicker.currentId}
                  onSelect={(id) => {
                    textPicker.onSelect(id);
                    setTextPickerOpen(false);
                  }}
                  onClose={() => setTextPickerOpen(false)}
                />
              ) : null}
            </div>
          ) : null}
          {isWeb ? (
            <button
              type="button"
              className="icon-btn icon-btn--download"
              onClick={(event) => {
                setDownloadOpen(true);
                event.currentTarget.blur();
              }}
              title={t("action.download")}
              aria-label={t("action.download")}
              aria-haspopup="dialog"
              aria-expanded={downloadOpen}
            >
              <DownloadIcon />
            </button>
          ) : null}
          <button
            type="button"
            className="icon-btn"
            onClick={(event) => {
              setMuted((value) => !value);
              event.currentTarget.blur();
            }}
            title={muted ? t("action.unmute") : t("action.mute")}
            aria-label={muted ? t("action.unmute") : t("action.mute")}
            aria-pressed={muted}
          >
            {muted ? <SpeakerOffIcon /> : <SpeakerIcon />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={(event) => {
              setConfirmClear(true);
              event.currentTarget.blur();
            }}
            title={t("action.clear")}
            aria-label={t("action.clear")}
          >
            <TrashIcon />
          </button>
        </div>
      </header>

      <div className="container">
        <div className="stage-holder" ref={stageHolderRef}>
          {mode === "kids" ? (
            <TextStage
              lines={lines}
              caret={caret}
              flashLine={flashLine}
              onReadInstructions={readInstructions}
            />
          ) : mode === "typing" ? (
            <TypingStage
              text={typingText}
              cursor={typingSession.cursor}
              errors={typingSession.errors}
              shake={typingSession.shake}
              done={typingSession.result !== null}
              result={typingSession.result}
              reducedMotion={reducedMotion}
              keyForChar={layout.keyForChar}
              onRead={readText}
              level={currentLevel}
              unlockedLevel={allowedLevel}
              onRestart={() => resetTyping()}
              onNextText={nextText}
            />
          ) : mode === "dictation" ? (
            <DictationStage
              item={dictationItem}
              dueCount={reviewDue(activeProfile(loadProgress()), Date.now()).length}
              level={dictationLevel}
              levelCount={DICTATION_LEVEL_COUNT}
              draft={draft}
              status={dictStatus}
              onLevel={(next) => {
                setDictationLevel(next);
                setDictationIndex(0);
                setDraft("");
                setDictStatus(null);
              }}
              onPlay={() => dictationItem && playText(dictationItem.word)}
              onCheck={checkDictation}
              onNext={nextDictation}
              onReview={reviewDueWords}
            />
          ) : (
            <PronunciationStage
              phrase={typingText.contenido}
              status={pronStatus}
              transcript={pronTranscript}
              score={pronScore}
              words={pronWords}
              available={speechAvailable}
              selfDone={pronSelfDone}
              onPlay={readText}
              onSpeak={() => void speakPronunciation()}
              onSelfDone={() => {
                setPronSelfDone(true);
                sounds.playComplete();
              }}
              onAgain={() => {
                setPronStatus("idle");
                setPronSelfDone(false);
              }}
              onNext={() => resetTyping(nextTextId())}
            />
          )}
        </div>

        <div className="keyboard-area">
          <div className="keyboard-stack">
            {accentHint ? (
              <div className="accent-hint" aria-live="polite">
                {accentHint}
              </div>
            ) : null}
            <Keyboard
              keys={layout.keys}
              units={layout.units}
              ariaLabel={t("keyboard.aria")}
              pressed={pressed}
              shiftHeld={shiftHeld}
              capsOn={capsOn}
              pendingAccent={pendingAccent}
              nextKey={mode === "typing" && expectedChar ? layout.keyForChar(expectedChar)?.code ?? null : null}
              overlay={
                mode !== "kids" ? (
                  <div className={`hands-zone${handsHidden ? " hands-zone--hidden" : ""}`}>
                    <Hands
                      nextFinger={mode === "typing" ? nextFinger : null}
                      pressedFingers={pressedFingers}
                    />
                    <button
                      type="button"
                      className="hands-toggle"
                      onClick={(event) => {
                        toggleHands();
                        event.currentTarget.blur();
                      }}
                      title={handsHidden ? "Mostrar manos" : "Ocultar manos"}
                      aria-label={handsHidden ? "Mostrar manos" : "Ocultar manos"}
                      aria-pressed={!handsHidden}
                    >
                      {handsHidden ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                ) : null
              }
            />
          </div>
        </div>
      </div>


      <div className="flight-layer" aria-hidden="true">
        {flights.map((flight) => {
          const arcY = Math.max(18, Math.min(flight.fromY, flight.toY) - 84);
          const tilt = flight.remote ? (hashText(flight.def.code) % 2 ? 9 : -9) : 0;

          return (
            <motion.div
              key={flight.id}
              className="flying-key"
              style={{ width: flight.width, height: flight.height }}
              initial={{
                x: flight.fromX,
                y: flight.fromY,
                scale: flight.remote ? 0.3 : 1,
                rotate: tilt,
                opacity: flight.remote ? 0 : 1,
              }}
              animate={{
                x: flight.toX,
                y: [flight.fromY, arcY, flight.toY],
                scale: flight.remote
                  ? [0.3, 1.06, flight.endScale]
                  : [1, 1.06, flight.endScale],
                rotate: [tilt, -4, 0],
                opacity: [flight.remote ? 0 : 1, 1, 1],
              }}
              transition={{
                duration: FLIGHT_SECONDS,
                ease: "easeInOut",
                opacity: flight.remote
                  ? { duration: 0.18, ease: "easeOut" }
                  : { duration: FLIGHT_SECONDS, ease: "easeInOut" },
              }}
              onAnimationComplete={() => landFlight(flight)}
            >
              <Key
                def={flight.def}
                pressed={false}
                shiftHeld={flight.cell.shift}
                capsOn={flight.cell.caps}
                accentPending={false}
              />
            </motion.div>
          );
        })}
      </div>

      {confirmClear ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onPointerDown={() => setConfirmClear(false)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-title"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <h2 id="clear-title">{t("clear.title")}</h2>
            <p>{t("clear.body")}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={(event) => {
                  setConfirmClear(false);
                  event.currentTarget.blur();
                }}
              >
                {t("clear.cancel")}
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={(event) => {
                  clearAll();
                  event.currentTarget.blur();
                }}
              >
                {t("clear.confirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {downloadOpen ? <DownloadModal onClose={closeDownload} /> : null}
    </div>
  );
}
