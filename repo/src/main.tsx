// No StrictMode: each chapter owns a WebGL context and must be initialised exactly once.
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(<App />);
