import { describe, expect, it } from "vitest";
import { keyDefForEvent } from "./layout";
import { getLayout, LAYOUT_IDS } from "./layouts";

describe("distribuciones de teclado", () => {
  it("cada fila mide exactamente el ancho declarado", () => {
    for (const id of LAYOUT_IDS) {
      const layout = getLayout(id);
      for (let row = 0; row < 5; row += 1) {
        const width = layout.keys
          .filter((key) => key.row === row)
          .reduce((sum, key) => sum + key.width, 0);
        expect(width, `${id} fila ${row}`).toBe(layout.units);
      }
    }
  });

  it("no repite códigos físicos", () => {
    for (const id of LAYOUT_IDS) {
      const codes = getLayout(id).keys.map((key) => key.code);
      expect(new Set(codes).size).toBe(codes.length);
    }
  });

  it("plesga tildes y conserva las letras distintas de cada idioma", () => {
    const es = getLayout("es-419");
    const en = getLayout("en-US");
    const pt = getLayout("pt-BR");

    expect(es.fold("Árbol Ñandú")).toBe("arbol ñandu");
    expect(es.fold("niÑO")).toBe("niño");
    expect(en.fold("CAFÉ")).toBe("cafe");
    expect(pt.fold("Coração")).toBe("coraçao");
    expect(pt.fold("ÃÉÍÓÚ")).toBe("aeiou");
  });

  it("encuentra la tecla que produce cada carácter", () => {
    expect(getLayout("es-419").keyForChar("ñ")?.code).toBe("Semicolon");
    expect(getLayout("es-419").keyForChar("á")?.code).toBe("KeyA");
    expect(getLayout("en-US").keyForChar('"')?.code).toBe("Quote");
    expect(getLayout("pt-BR").keyForChar("ç")?.code).toBe("Semicolon");
    expect(getLayout("pt-BR").keyForChar("ã")?.code).toBe("KeyA");
    expect(getLayout("es-419").keyForChar(" ")?.code).toBe("Space");
  });

  it("usa la distribución activa para interpretar los eventos", () => {
    const event = { code: "Backquote", key: "~" } as KeyboardEvent;
    expect(keyDefForEvent(event, getLayout("en-US").keyByCode).kind).toBe("punct");
    expect(keyDefForEvent(event, getLayout("pt-BR").keyByCode).kind).toBe("dead");
    expect(keyDefForEvent(event, getLayout("es-419").keyByCode).synthetic).toBe(true);
  });
});
