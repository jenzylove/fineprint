"use client";

export default function ThemeButton() {
  function toggle() {
    const el = document.documentElement;
    const cur = el.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    el.dataset.theme = next;
    try { localStorage.setItem("fp-theme", next); } catch {}
  }
  return (
    <button type="button" className="themebtn" onClick={toggle} aria-label="Switch light or dark">
      <span />
    </button>
  );
}
