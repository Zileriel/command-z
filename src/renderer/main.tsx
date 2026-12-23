import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Palette from "./Palette";
import "./styles/index.css";
import "katex/dist/katex.min.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Palette />
  </StrictMode>,
);
