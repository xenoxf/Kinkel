import { useI18n } from "../../i18n";
import { SpeakerIcon } from "../../components/Icons";
import type { WordScore } from "./score";

interface PronunciationStageProps {
  phrase: string;
  status: "idle" | "listening" | "done" | "error";
  transcript: string;
  score: number | null;
  words: WordScore[];
  available: boolean;
  selfDone: boolean;
  onPlay: () => void;
  onSpeak: () => void;
  onSelfDone: () => void;
  onAgain: () => void;
  onNext: () => void;
}

export function PronunciationStage({
  phrase,
  status,
  transcript,
  score,
  words,
  available,
  selfDone,
  onPlay,
  onSpeak,
  onSelfDone,
  onAgain,
  onNext,
}: PronunciationStageProps) {
  const { t } = useI18n();
  const done = status === "done" && score !== null;

  return (
    <section className="stage activity-stage" aria-label={t("pron.title")}>
      <h2 className="activity-title">{t("pron.title")}</h2>
      <button
        type="button"
        className="stage-read-btn"
        onClick={onPlay}
        title={t("pron.play")}
        aria-label={t("pron.play")}
      >
        <SpeakerIcon size={18} />
        <span>{t("pron.play")}</span>
      </button>

      <div className="activity-body">
        <p className="activity-main">{phrase}</p>
        {done ? (
          <>
            <p className="stage-feedback" role="status">
              {t("pron.score")}: <strong>{score}%</strong>
            </p>
            <p className="pron-words">
              {words.map((entry, index) => (
                <span key={index} className={`pron-word pron-word--${entry.state}`}>
                  {entry.word}
                </span>
              ))}
            </p>
            {transcript ? <p className="pron-transcript">«{transcript}»</p> : null}
          </>
        ) : null}
        {status === "error" ? (
          <p className="stage-feedback stage-feedback--wrong" role="status">
            {t("dictation.wrong")}
          </p>
        ) : null}
        {!available && selfDone ? (
          <p className="stage-feedback stage-feedback--correct" role="status">
            {t("dictation.correct")}
          </p>
        ) : null}
      </div>

      <div className="activity-footer">
        <div className="activity-actions">
          {done ? (
            <>
              <button type="button" className="btn" onClick={onAgain}>
                {t("pron.again")}
              </button>
              <button type="button" className="btn btn--primary" onClick={onNext}>
                {t("pron.next")}
              </button>
            </>
          ) : !available ? (
            <button type="button" className="btn btn--primary" onClick={onSelfDone}>
              {t("pron.selfButton")}
            </button>
          ) : (
            <>
              {status === "error" ? (
                <button type="button" className="btn" onClick={onAgain}>
                  {t("pron.again")}
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn--primary"
                onClick={onSpeak}
                disabled={status === "listening"}
              >
                {status === "listening" ? t("pron.listening") : t("pron.speak")}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
