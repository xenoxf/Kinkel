import { useI18n } from "../../i18n";
import { SpeakerIcon } from "../../components/Icons";
import type { DictationItem } from "../activities/content";

interface DictationStageProps {
  item: DictationItem | null;
  dueCount: number;
  level: number;
  levelCount: number;
  draft: string;
  status: "correct" | "wrong" | null;
  onLevel: (level: number) => void;
  onPlay: () => void;
  onCheck: () => void;
  onNext: () => void;
  onReview: () => void;
}

export function DictationStage({
  item,
  dueCount,
  level,
  levelCount,
  draft,
  status,
  onLevel,
  onPlay,
  onCheck,
  onNext,
  onReview,
}: DictationStageProps) {
  const { t } = useI18n();

  const reviewButton = dueCount > 0 ? (
    <button type="button" className="btn btn--small" onClick={onReview}>
      {t("dictation.review")}
    </button>
  ) : null;

  return (
    <section className="stage activity-stage" aria-label={t("dictation.title")}>
      <h2 className="activity-title">{t("dictation.title")}</h2>
      {item ? (
        <>
          <button
            type="button"
            className="stage-read-btn"
            onClick={onPlay}
            title={t("dictation.play")}
            aria-label={t("dictation.play")}
          >
            <SpeakerIcon size={18} />
            <span>{t("dictation.play")}</span>
          </button>

          <div className="activity-body">
            <p className="activity-main" aria-live="polite">
              {draft.length > 0 ? draft : <span className="activity-caret">_</span>}
            </p>
            {status ? (
              <p className={`stage-feedback stage-feedback--${status}`} role="status">
                {t(status === "correct" ? "dictation.correct" : "dictation.wrong")}
              </p>
            ) : null}
          </div>

          <div className="activity-footer">
            <div className="dictation-level-box">
              <span className="activity-level">{t("dictation.box", { n: level })}</span>
              <div
                className="dictation-levels"
                role="group"
                aria-label={t("dictation.levels")}
              >
                {Array.from({ length: levelCount }, (_, index) => index + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={
                      n === level
                        ? "dictation-level-btn dictation-level-btn--active"
                        : "dictation-level-btn"
                    }
                    onClick={() => onLevel(n)}
                    aria-pressed={n === level}
                    title={t("dictation.box", { n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="activity-actions">
              {reviewButton}
              <button
                type="button"
                className="btn btn--primary"
                onClick={status === "correct" ? onNext : onCheck}
              >
                {t(status === "correct" ? "dictation.next" : "dictation.check")}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="activity-body">
          <p className="stage-feedback">{t("dictation.none")}</p>
          {reviewButton}
        </div>
      )}
    </section>
  );
}
