import { describe, expect, it } from "vitest";
import { scorePronunciation } from "./score";
import { getLayout } from "../../keyboard/layouts";

const fold = getLayout("es-419").fold;

describe("puntuación de pronunciación", () => {
  it("da 100 % cuando la transcripción coincide", () => {
    const result = scorePronunciation("El pingüino es azul", "El pingüino es azul", fold);
    expect(result.score).toBe(100);
    expect(result.words.every((word) => word.state === "correct")).toBe(true);
  });

  it("ignora tildes y mayúsculas", () => {
    const result = scorePronunciation("Árbol y corazón", "arbol y corazon", fold);
    expect(result.score).toBe(100);
  });

  it("marca como cercanas las palabras con un error pequeño", () => {
    const result = scorePronunciation("Tres tristes tigres", "Tres tristes tigre", fold);
    expect(result.score).toBe(83);
    expect(result.words[2].state).toBe("close");
  });

  it("marca como incorrectas las palabras ausentes", () => {
    const result = scorePronunciation("Uno dos tres", "Uno dos cuatro", fold);
    expect(result.words[2].state).toBe("wrong");
    expect(result.score).toBe(67);
  });
});
