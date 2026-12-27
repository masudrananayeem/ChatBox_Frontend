import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "@chatbox/shared/base.css";
import "./style.css";
import "./home.css";

try {
  if (localStorage.getItem("theme") === "light") document.documentElement.classList.add("light");
} catch {}

createRoot(document.getElementById("root")).render(<App />);
