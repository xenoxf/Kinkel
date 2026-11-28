/**
 * Adaptador del modo Mecanografía al progreso v2. La interfaz que consume
 * la app no cambia, pero los datos se guardan ahora por perfil.
 */
import {
  activeProfile,
  loadProgress,
  saveProgress,
  touchStreak,
  updateActiveProfile,
  type LessonStats,
} from "../../progress/progress";

export type { LessonResult, LessonStats } from "../../progress/progress";
import type { LessonResult } from "../../progress/progress";

export interface TypingProgress {
  lessons: Record<string, LessonStats>;
  /** Código físico → nº de pulsaciones erróneas. */
  keyErrors: Record<string, number>;
  lastLessonId?: string;
}

export const EMPTY_PROGRESS: TypingProgress = { lessons: {}, keyErrors: {} };

function toView(profile: ReturnType<typeof activeProfile>): TypingProgress {
  return {
    lessons: { ...profile.lessons },
    keyErrors: { ...profile.keyErrors },
    lastLessonId: profile.lastLessonId,
  };
}

export function loadTypingProgress(): TypingProgress {
  return toView(activeProfile(loadProgress()));
}

export function saveTypingProgress(progress: TypingProgress): void {
  const current = loadProgress();
  const next = updateActiveProfile(current, (profile) =>
    touchStreak(
      {
        ...profile,
        lessons: progress.lessons,
        keyErrors: progress.keyErrors,
        lastLessonId: progress.lastLessonId,
      },
      Date.now(),
    ),
  );
  saveProgress(next);
}

/** Palabras por minuto: 1 palabra = 5 caracteres correctos. */
export function computePpm(correctChars: number, ms: number): number {
  if (ms <= 0) return 0;
  return (correctChars / 5 / (ms / 60_000)) || 0;
}

/** Precisión de la sesión (0–100). Sin errores todavía = 100%. */
export function computeAccuracy(correct: number, errors: number): number {
  const total = correct + errors;
  if (total === 0) return 100;
  return (correct / total) * 100;
}

/** 1★ completar · 2★ precisión ≥ 90% · 3★ precisión ≥ 97%. */
export function starsFor(accuracy: number): number {
  if (accuracy >= 97) return 3;
  if (accuracy >= 90) return 2;
  return 1;
}

/**
 * Registra el resultado de una lección completada y devuelve el progreso
 * actualizado. Las estrellas y el PPM conservan siempre el mejor valor.
 */
export function recordLessonResult(
  progress: TypingProgress,
  lessonId: string,
  result: LessonResult,
): TypingProgress {
  const prev = progress.lessons[lessonId];
  const next: LessonStats = {
    completed: true,
    attempts: (prev?.attempts ?? 0) + 1,
    bestPpm: Math.max(prev?.bestPpm ?? 0, Math.round(result.ppm)),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, Math.round(result.accuracy)),
    stars: Math.max(prev?.stars ?? 0, result.stars),
  };
  return {
    ...progress,
    lessons: { ...progress.lessons, [lessonId]: next },
    lastLessonId: lessonId,
  };
}

/** Anota una pulsación errónea sobre la tecla usada. */
export function recordKeyError(
  progress: TypingProgress,
  code: string,
): TypingProgress {
  return {
    ...progress,
    keyErrors: {
      ...progress.keyErrors,
      [code]: (progress.keyErrors[code] ?? 0) + 1,
    },
  };
}

export function lessonStars(
  progress: TypingProgress,
  lessonId: string,
): number {
  return progress.lessons[lessonId]?.stars ?? 0;
}
