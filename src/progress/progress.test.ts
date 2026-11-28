import { beforeEach, describe, expect, it } from "vitest";
import { installStorage } from "../test/localStorage";
import {
  activeProfile,
  loadProgress,
  newProfile,
  recordSkill,
  recordWordReview,
  reviewDue,
  touchStreak,
} from "./progress";

beforeEach(() => installStorage());

describe("progreso v2", () => {
  it("migra el progreso antiguo una sola vez", () => {
    localStorage.setItem(
      "kinkel:typing-v1",
      JSON.stringify({
        lessons: { kinkel: { completed: true, attempts: 2, bestPpm: 30, bestAccuracy: 90, stars: 2 } },
        keyErrors: { KeyA: 3 },
        lastLessonId: "kinkel",
      }),
    );

    const migrated = loadProgress();
    const profile = activeProfile(migrated);
    expect(migrated.version).toBe(2);
    expect(profile.lessons.kinkel.stars).toBe(2);
    expect(profile.keyErrors.KeyA).toBe(3);
    expect(localStorage.getItem("kinkel:typing-v1")).toBeNull();

    expect(loadProgress().profiles).toHaveLength(1);
    expect(activeProfile(loadProgress()).lessons.kinkel.attempts).toBe(2);
  });

  it("mantiene la racha solo si hay actividad el día anterior", () => {
    const now = new Date("2026-11-28T12:00:00Z").getTime();
    const yesterday = new Date("2026-11-27T12:00:00Z").getTime();
    const profile = touchStreak(newProfile(), yesterday);
    expect(touchStreak(profile, now).streak.current).toBe(2);
    expect(touchStreak(profile, now).streak.current).toBe(2); // mismo día

    const old = touchStreak(newProfile(), new Date("2026-11-20T12:00:00Z").getTime());
    expect(touchStreak(old, now).streak.current).toBe(1);
  });

  it("programa repasos con espaciado creciente", () => {
    const now = Date.now();
    let profile = recordWordReview(newProfile(), "gato", "es-419", false, now);
    expect(profile.words["es-419:gato"].box).toBe(1);

    profile = recordWordReview(profile, "gato", "es-419", true, now);
    expect(profile.words["es-419:gato"].box).toBe(2);
    expect(reviewDue(profile, now + 3_600_000)).toHaveLength(0);
    expect(reviewDue(profile, now + 2 * 86_400_000)).toHaveLength(1);

    profile = recordWordReview(profile, "gato", "es-419", true, now);
    expect(profile.words["es-419:gato"].box).toBe(3);
    expect(profile.words["es-419:gato"].due - now).toBe(4 * 86_400_000);
  });

  it("solo sube de nivel al dominar una habilidad", () => {
    let profile = newProfile();
    profile = recordSkill(profile, "fila-base", true);
    profile = recordSkill(profile, "fila-base", true);
    expect(profile.skills["fila-base"].level).toBe(0);
    profile = recordSkill(profile, "fila-base", true);
    expect(profile.skills["fila-base"].level).toBe(1);
    profile = recordSkill(profile, "fila-base", false);
    expect(profile.skills["fila-base"].level).toBe(1);
  });
});
