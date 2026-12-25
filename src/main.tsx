import "./polyfill";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { NocturneProvider } from "./lib/nocturne";
import { App } from "./App";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<StrictMode><NocturneProvider><App /></NocturneProvider></StrictMode>);
