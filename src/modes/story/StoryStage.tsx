import { useI18n } from "../../i18n";
import { SpeakerIcon } from "../../components/Icons";
import type { StoryEpisode } from "../activities/content";

interface StoryStageProps {
  episode: StoryEpisode | null;
  index: number;
  total: number;
  typed: string;
  status: "correct" | "wrong" | "done" | null;
  onPlay: () => void;
  onRestart: () => void;
}

export function StoryStage({
  episode,
  index,
  total,
  typed,
  status,
  onPlay,
  onRestart,
}: StoryStageProps) {
  const { t } = useI18n();

  const parts = episode ? episode.text.split(episode.target) : [];

  return (
    <section className="stage activity-stage" aria-label={t("story.title")}>
      <div className="activity-body">
        <h2 className="activity-title">{t("story.title")}</h2>
        <p className="activity-meta">
          {index + 1} / {total}
        </p>

        {episode ? (
          <>
            <p className="story-text">
              {parts.map((part, partIndex) => (
                <span key={partIndex}>
                  {part}
                  {partIndex < parts.length - 1 ? (
                    <strong className="story-target">{episode.target}</strong>
                  ) : null}
                </span>
              ))}
            </p>
            <div className="activity-actions">
              <button type="button" className="btn" onClick={onPlay}>
                <SpeakerIcon size={18} /> {t("dictation.play")}
              </button>
            </div>
            <p className="dictation-hint">{t("story.hint")}</p>
            <div className="dictation-draft" aria-live="polite">
              {typed.length > 0 ? typed : <span className="dictation-caret">_</span>}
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
          </>
        ) : (
          <>
            <p className="activity-feedback activity-feedback--correct" role="status">
              {t("story.finish")}
            </p>
            <button type="button" className="btn btn--primary" onClick={onRestart}>
              {t("story.restart")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
