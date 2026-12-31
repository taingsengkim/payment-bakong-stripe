import { useSyncExternalStore } from "react";

const listeners = new Set();
export const isDark = () => document.documentElement.classList.contains("dark");

export function setDark(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  localStorage.setItem("store-theme", dark ? "dark" : "light");
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useDark = () => useSyncExternalStore(subscribe, isDark);
