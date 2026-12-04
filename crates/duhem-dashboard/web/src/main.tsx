import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Inter, bundled (not a CDN): the dashboard is embedded in the binary and
// must render offline. Registers the "Inter Variable" family.
import "@fontsource-variable/inter";
// Bundled verbatim from onsager-ai/onsager at c5fcba500e7469fcb7ca751f5cd32fd7f952dc26.
import "./vendor/onsager-tokens.css";
// globals.css: Tailwind + design tokens (owns the theme). styles.css:
// the not-yet-reskinned evidence-view component rules (#285 migrates
// them onto the design system, then this second import goes away).
import "./globals.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
