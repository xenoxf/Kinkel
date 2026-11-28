import type { CSSProperties, ReactNode } from "react";
import type { KeyDef } from "../keyboard/layout";
import { Key } from "./Key";

interface KeyboardProps {
  keys: readonly KeyDef[];
  /** Ancho del teclado en unidades (15 en ANSI, 16 en ABNT2). */
  units: number;
  ariaLabel?: string;
  pressed: ReadonlySet<string>;
  shiftHeld: boolean;
  capsOn: boolean;
  pendingAccent: string | null;
  /** Código de la tecla que escribe el próximo carácter (modo mecanografía). */
  nextKey?: string | null;
  /** Capa decorativa encima del teclado (manos del modo mecanografía). */
  overlay?: ReactNode;
}

export function Keyboard({
  keys,
  units,
  ariaLabel = "Teclado en pantalla",
  pressed,
  shiftHeld,
  capsOn,
  pendingAccent,
  nextKey,
  overlay,
}: KeyboardProps) {
  const wrapStyle = { "--deck-units": units } as CSSProperties;
  const gridStyle = {
    gridTemplateColumns: `repeat(${units * 4}, 1fr)`,
  } as CSSProperties;

  return (
    <div className="keyboard-wrap" style={wrapStyle}>
      <div className="keyboard" role="img" aria-label={ariaLabel} style={gridStyle}>
        {keys.map((def) => {
          const accentPending =
            def.kind === "dead" &&
            pendingAccent !== null &&
            (def.label === pendingAccent || def.shiftLabel === pendingAccent);

          return (
            <Key
              key={def.code}
              def={def}
              pressed={pressed.has(def.code)}
              shiftHeld={shiftHeld}
              capsOn={capsOn}
              accentPending={accentPending}
              next={nextKey === def.code}
              style={{
                gridColumn: `${def.col * 4 + 1} / span ${Math.round(def.width * 4)}`,
                gridRow: def.row + 1,
              }}
            />
          );
        })}
      </div>
      {overlay}
    </div>
  );
}
