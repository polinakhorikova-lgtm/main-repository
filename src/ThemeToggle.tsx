import { useLayoutEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("forma-theme");
      if (saved) return saved === "dark";
    } catch {}
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("forma-theme", dark ? "dark" : "light"); } catch {}
  }, [dark]);
  return <button className="theme-switch" type="button" aria-label="Тёмная тема" aria-pressed={dark}
    title={dark ? "Включить светлую тему" : "Включить тёмную тему"} onClick={() => setDark(!dark)}>
    {dark ? <Sun size={18}/> : <Moon size={18}/>}
  </button>;
}
