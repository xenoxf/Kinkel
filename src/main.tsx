import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/baloo-2/latin-400.css";
import "@fontsource/baloo-2/latin-500.css";
import "@fontsource/baloo-2/latin-600.css";
import "@fontsource/baloo-2/latin-700.css";
import "@fontsource/baloo-2/latin-800.css";
import App from "./App";
import { CELL_W, LINE_H } from "./game/metrics";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { installGlobalErrorLogging, isLogEnabled, log } from "./debug/log";
import { inject } from "@vercel/analytics";
import "./App.css";

installGlobalErrorLogging();
inject();

document.documentElement.style.setProperty("--cell", `${CELL_W}px`);
document.documentElement.style.setProperty("--line-h", `${LINE_H}px`);

const root = document.getElementById("root");
if (!root) {
  throw new Error("[kinkel] no se encontró #root en index.html");
}

log("boot", "starting", {
  logEnabled: isLogEnabled(),
  userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
  viewport:
    typeof window !== "undefined"
      ? { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio }
      : null,
  reducedMotion:
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
});

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary scope="App">
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

log("boot", "rendered");
