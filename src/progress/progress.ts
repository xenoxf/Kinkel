/**
 * Progreso versionado (v2): varios perfiles, repetición espaciada,
 * dominio por habilidad, racha y XP. Migra automáticamente el antiguo
 * `kinkel:typing-v1` sin perder resultados.
 */
import type { ContentLang } from "../settings/settings";

const STORAGE_PROGRESS = "kinkel:progress-v2";
const STORAGE_LEGACY = "kinkel:typing-v1";

export interface LessonStats {
  completed: boolean;
  attempts: number;
  bestPpm: number;
  bestAccuracy: number;
  stars: number;
}

export interface LessonResult {
  ppm: number;
  accuracy: number;
  stars: number;
}

export interface SrsEntry {
  word: string;
  lang: ContentLang;
  /** Caja de Leitner (1 = nueva, 5 = dominada). */
  box: number;
  /** Timestamp en ms de la próxima revisión. */
  due: number;
  seen: number;
  missed: number;
}

export interface SkillMastery {
  level: number;
  hits: number;
  misses: number;
}

export interface ProfileProgress {
  id: string;
  name: string;
  createdAt: number;
  lessons: Record<string, LessonStats>;
  keyErrors: Record<string, number>;
  lastLessonId?: string;
  words: Record<string, SrsEntry>;
  skills: Record<string, SkillMastery>;
  streak: { current: number; lastDay: string };
  xp: number;
}

export interface ProgressV2 {
  version: 2;
  profiles: ProfileProgress[];
  activeProfileId: string;
}

const DAY_MS = 86_400_000;
const BOX_DAYS = [0, 1, 2, 4, 7, 15];

export function newProfile(id = "main", name = "Kinkel"): ProfileProgress {
  return {
    id,
    name,
    createdAt: Date.now(),
    lessons: {},
    keyErrors: {},
    words: {},
    skills: {},
    streak: { current: 0, lastDay: "" },
    xp: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseProfile(value: unknown): ProfileProgress | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const base = newProfile(value.id, typeof value.name === "string" ? value.name : "Kinkel");
  const streak = isRecord(value.streak) ? value.streak : {};
  return {
    ...base,
    createdAt: typeof value.createdAt === "number" ? value.createdAt : base.createdAt,
    lessons: isRecord(value.lessons) ? (value.lessons as ProfileProgress["lessons"]) : {},
    keyErrors: isRecord(value.keyErrors)
      ? (value.keyErrors as ProfileProgress["keyErrors"])
      : {},
    lastLessonId:
      typeof value.lastLessonId === "string" ? value.lastLessonId : undefined,
    words: isRecord(value.words) ? (value.words as ProfileProgress["words"]) : {},
    skills: isRecord(value.skills) ? (value.skills as ProfileProgress["skills"]) : {},
    streak: {
      current: typeof streak.current === "number" ? streak.current : 0,
      lastDay: typeof streak.lastDay === "string" ? streak.lastDay : "",
    },
    xp: typeof value.xp === "number" ? value.xp : 0,
  };
}

function parseProgress(value: unknown): ProgressV2 | null {
  if (!isRecord(value) || value.version !== 2 || !Array.isArray(value.profiles)) {
    return null;
  }
  const profiles = value.profiles
    .map(parseProfile)
    .filter((profile): profile is ProfileProgress => profile !== null);
  if (profiles.length === 0) return null;
  const activeProfileId =
    typeof value.activeProfileId === "string" &&
    profiles.some((profile) => profile.id === value.activeProfileId)
      ? value.activeProfileId
      : profiles[0].id;
  return { version: 2, profiles, activeProfileId };
}

/** Importa el progreso de la versión 0.5.x. */
function legacyProgress(): ProfileProgress | null {
  try {
    const raw = localStorage.getItem(STORAGE_LEGACY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const profile = newProfile();
    profile.lessons = isRecord(parsed.lessons)
      ? (parsed.lessons as ProfileProgress["lessons"])
      : {};
    profile.keyErrors = isRecord(parsed.keyErrors)
      ? (parsed.keyErrors as ProfileProgress["keyErrors"])
      : {};
    profile.lastLessonId =
      typeof parsed.lastLessonId === "string" ? parsed.lastLessonId : undefined;
    return profile;
  } catch {
    return null;
  }
}

export function loadProgress(): ProgressV2 {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS);
    if (raw) {
      const parsed = parseProgress(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    /* datos corruptos: se empieza de cero */
  }

  const profile = legacyProgress() ?? newProfile();
  const migrated: ProgressV2 = {
    version: 2,
    profiles: [profile],
    activeProfileId: profile.id,
  };
  saveProgress(migrated);
  try {
    localStorage.removeItem(STORAGE_LEGACY);
  } catch {
    /* se ignora */
  }
  return migrated;
}

export function saveProgress(progress: ProgressV2): void {
  try {
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progress));
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export function activeProfile(progress: ProgressV2): ProfileProgress {
  return (
    progress.profiles.find((profile) => profile.id === progress.activeProfileId) ??
    progress.profiles[0] ??
    newProfile()
  );
}

export function updateActiveProfile(
  progress: ProgressV2,
  update: (profile: ProfileProgress) => ProfileProgress,
): ProgressV2 {
  const index = progress.profiles.findIndex(
    (profile) => profile.id === progress.activeProfileId,
  );
  if (index < 0) return progress;
  const profiles = [...progress.profiles];
  profiles[index] = update(profiles[index]);
  return { ...progress, profiles };
}

function dayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Actualiza la racha diaria. Solo cuenta un día por jornada. */
export function touchStreak(profile: ProfileProgress, now: number): ProfileProgress {
  const today = dayKey(now);
  if (profile.streak.lastDay === today) return profile;
  const yesterday = dayKey(now - DAY_MS);
  const current = profile.streak.lastDay === yesterday ? profile.streak.current + 1 : 1;
  return { ...profile, streak: { current, lastDay: today } };
}

/** Repetición espaciada: devuelve las palabras que tocan hoy. */
export function reviewDue(profile: ProfileProgress, now: number): SrsEntry[] {
  return Object.values(profile.words)
    .filter((entry) => entry.due <= now)
    .sort((a, b) => a.due - b.due);
}

export function recordWordReview(
  profile: ProfileProgress,
  word: string,
  lang: ContentLang,
  correct: boolean,
  now: number,
): ProfileProgress {
  const key = `${lang}:${word.toLocaleLowerCase(lang)}`;
  const previous = profile.words[key];
  const box = correct
    ? Math.min(5, (previous?.box ?? 0) + 1)
    : Math.max(1, (previous?.box ?? 2) - 1);
  const entry: SrsEntry = {
    word,
    lang,
    box,
    due: now + BOX_DAYS[box] * DAY_MS,
    seen: (previous?.seen ?? 0) + 1,
    missed: (previous?.missed ?? 0) + (correct ? 0 : 1),
  };
  return { ...profile, words: { ...profile.words, [key]: entry } };
}

export function recordSkill(
  profile: ProfileProgress,
  skill: string,
  correct: boolean,
): ProfileProgress {
  const previous = profile.skills[skill] ?? { level: 0, hits: 0, misses: 0 };
  const hits = previous.hits + (correct ? 1 : 0);
  const misses = previous.misses + (correct ? 0 : 1);
  const total = hits + misses;
  const level = total >= 3 && hits / total >= 0.95 ? previous.level + 1 : previous.level;
  return {
    ...profile,
    skills: { ...profile.skills, [skill]: { level, hits, misses } },
  };
}
