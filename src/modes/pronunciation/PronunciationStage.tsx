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

  return (
    <section className="stage activity-stage" aria-label={t("pron.title")}>
      <div className="activity-body">
        <h2 className="activity-title">{t("pron.title")}</h2>
        <p className="pron-phrase">{phrase}</p>

        <div className="activity-actions">
          <button type="button" className="btn" onClick={onPlay}>
            <SpeakerIcon size={18} /> {t("pron.play")}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onSpeak}
            disabled={!available || status === "listening"}
          >
            {status === "listening" ? t("pron.listening") : t("pron.speak")}
          </button>
        </div>

        {!available ? (
          <div className="pron-self">
            <p className="dictation-hint">{t("pron.selfTitle")}</p>
            <div className="activity-actions">
              <button type="button" className="btn btn--primary" onClick={onSelfDone}>
                {t("pron.selfButton")}
              </button>
            </div>
            {selfDone ? (
              <p className="activity-feedback activity-feedback--correct" role="status">
                {t("pron.selfDone")}
              </p>
            ) : null}
          </div>
        ) : null}
        {status === "error" ? <p className="dictation-hint">{t("pron.hint")}</p> : null}

        {status === "idle" && available ? (
          <p className="dictation-hint">{t("pron.hint")}</p>
        ) : null}

        {status === "done" && score !== null ? (
          <div className="pron-result" role="status">
            <p className="pron-score">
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
            <div className="activity-actions">
              <button type="button" className="btn" onClick={onAgain}>
                {t("pron.again")}
              </button>
              <button type="button" className="btn btn--primary" onClick={onNext}>
                {t("pron.next")}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
