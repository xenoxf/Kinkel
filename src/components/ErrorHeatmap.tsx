import { useI18n } from "../i18n";
import type { KeyDef } from "../keyboard/layout";

interface ErrorHeatmapProps {
  keys: readonly KeyDef[];
  keyErrors: Record<string, number>;
}

/** Mapa de calor de errores por tecla, calculado desde el progreso v2. */
export function ErrorHeatmap({ keys, keyErrors }: ErrorHeatmapProps) {
  const { t } = useI18n();
  const max = Math.max(1, ...Object.values(keyErrors));
  const withErrors = keys.filter((key) => (keyErrors[key.code] ?? 0) > 0);

  return (
    <div className="heatmap" aria-label="Errores por tecla">
      {withErrors.length === 0 ? (
        <p className="heatmap-empty">{t("heatmap.empty")}</p>
      ) : (
        <div className="heatmap-keys">
          {withErrors.map((key) => {
            const count = keyErrors[key.code] ?? 0;
            const intensity = Math.ceil((count / max) * 4);
            return (
              <span
                key={key.code}
                className={`heat-key heat-key--${intensity}`}
                title={`${key.label}: ${count}`}
              >
                {key.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
