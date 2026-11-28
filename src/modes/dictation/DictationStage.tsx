import { useI18n } from "../../i18n";
import { ErrorHeatmap } from "../../components/ErrorHeatmap";
import { SpeakerIcon } from "../../components/Icons";
import type { KeyDef } from "../../keyboard/layout";
import type { DictationItem } from "../activities/content";

interface DictationStageProps {
  item: DictationItem | null;
  dueCount: number;
  box: number;
  draft: string;
  status: "correct" | "wrong" | null;
  keyErrors: Record<string, number>;
  keys: readonly KeyDef[];
  onPlay: () => void;
  onCheck: () => void;
  onNext: () => void;
  onReview: () => void;
}

export function DictationStage({
  item,
  dueCount,
  box,
  draft,
  status,
  keyErrors,
  keys,
  onPlay,
  onCheck,
  onNext,
  onReview,
}: DictationStageProps) {
  const { t } = useI18n();

  return (
    <section className="stage activity-stage" aria-label={t("dictation.title")}>
      <div className="activity-body">
        <h2 className="activity-title">{t("dictation.title")}</h2>

        <div className="activity-review">
          <span>
            {t("dictation.due")}: <strong>{dueCount}</strong>
          </span>
          {dueCount > 0 ? (
            <button type="button" className="btn btn--small" onClick={onReview}>
              {t("dictation.review")}
            </button>
          ) : null}
        </div>

        {item ? (
          <>
            <div className="dictation-actions">
              <button type="button" className="btn" onClick={onPlay}>
                <SpeakerIcon size={18} /> {t("dictation.play")}
              </button>
            </div>
            <p className="dictation-hint">{t("dictation.empty")}</p>
            <div className="dictation-draft" aria-live="polite">
              {draft.length > 0 ? draft : <span className="dictation-caret">_</span>}
            </div>
            {status ? (
              <p className={`activity-feedback activity-feedback--${status}`} role="status">
                {t(status === "correct" ? "dictation.correct" : "dictation.wrong")}
              </p>
            ) : null}
            <div className="activity-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={status === "correct" ? onNext : onCheck}
              >
                {t(status === "correct" ? "dictation.next" : "dictation.check")}
              </button>
            </div>
            <p className="activity-meta">{t("dictation.box", { n: box })}</p>
          </>
        ) : (
          <p className="activity-feedback">{t("dictation.none")}</p>
        )}
      </div>
      <ErrorHeatmap keys={keys} keyErrors={keyErrors} />
    </section>
  );
}
