import { useI18n } from "../../i18n";
import { SpeakerIcon } from "../../components/Icons";

interface GuessStageProps {
  label: string;
  score: number;
  streak: number;
  status: "idle" | "correct" | "wrong";
  onPlay: () => void;
  onSkip: () => void;
}

export function GuessStage({ label, score, streak, status, onPlay, onSkip }: GuessStageProps) {
  const { t } = useI18n();

  return (
    <section className="stage activity-stage" aria-label={t("guess.title")}>
      <div className="activity-body">
        <h2 className="activity-title">{t("guess.title")}</h2>
        <p className="guess-label">{t("guess.press", { key: label })}</p>
        <div className="activity-actions">
          <button type="button" className="btn" onClick={onPlay}>
            <SpeakerIcon size={18} /> {t("dictation.play")}
          </button>
          <button type="button" className="btn btn--small" onClick={onSkip}>
            {t("dictation.next")}
          </button>
        </div>
        {status === "correct" ? (
          <p className="activity-feedback activity-feedback--correct" role="status">
            {t("guess.correct")}
          </p>
        ) : null}
        {status === "wrong" ? (
          <p className="activity-feedback activity-feedback--wrong" role="status">
            {t("guess.wrong")}
          </p>
        ) : null}
        <p className="activity-meta">
          {t("guess.score", { n: score })} · {streak}
        </p>
      </div>
    </section>
  );
}
