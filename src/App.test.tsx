// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { setUiLang } from "./i18n";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    value: ResizeObserverMock,
  });
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  localStorage.clear();
  setUiLang("es");
});

afterEach(() => cleanup());

describe("arranque de Kinkel", () => {
  it("usa un único selector de modo con las seis actividades", () => {
    render(<App />);
    expect(screen.getByText("Kinkel")).toBeTruthy();
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(6);
    expect(screen.queryByLabelText("Actividad")).toBeNull();
  });

  it("cambia de actividad y de idioma sin errores", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Dictado" }));
    expect(screen.getByText("Escucha y escribe")).toBeTruthy();

    const preset = screen.getByLabelText("Idioma y teclado") as HTMLSelectElement;
    fireEvent.change(preset, { target: { value: "en" } });
    expect(screen.getByText("Listen and write")).toBeTruthy();
  });

  it("abre pronunciación, cuentos, juego y mecanografía", () => {
    render(<App />);
    for (const [name, title] of [
      ["Pronunciación", "Pronunciación"],
      ["Cuentos", "Cuentos del pingüino"],
      ["Adivina la tecla", "Adivina la tecla"],
      ["Mecanografía", "Texto para escribir"],
    ]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(
        screen.queryAllByText(title).length + screen.queryAllByLabelText(title).length,
      ).toBeGreaterThan(0);
    }
  });
});
