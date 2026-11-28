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
  it("renderiza y cambia de actividad e idioma sin errores", () => {
    render(<App />);
    expect(screen.getByText("Kinkel")).toBeTruthy();

    const activity = screen.getByLabelText("Actividad") as HTMLSelectElement;
    fireEvent.change(activity, { target: { value: "dictation" } });
    expect(screen.getByText("Escucha y escribe")).toBeTruthy();

    const preset = screen.getByLabelText("Idioma y teclado") as HTMLSelectElement;
    fireEvent.change(preset, { target: { value: "en" } });
    expect(screen.getByText("Listen and write")).toBeTruthy();
  });

  it("abre las cuatro actividades nuevas", () => {
    render(<App />);
    const activity = screen.getByLabelText("Actividad") as HTMLSelectElement;
    for (const [value, title] of [
      ["pronunciation", "Pronunciación"],
      ["story", "Cuentos del pingüino"],
      ["guess", "Adivina la tecla"],
      ["typing", "Texto para escribir"],
    ]) {
      fireEvent.change(activity, { target: { value } });
      expect(
        screen.queryAllByText(title).length + screen.queryAllByLabelText(title).length,
      ).toBeGreaterThan(0);
    }
  });
});
