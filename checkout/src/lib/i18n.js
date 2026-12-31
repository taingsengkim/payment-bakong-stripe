import { useSyncExternalStore } from "react";
import en from "../locales/en";
import km from "../locales/km";

const messages = { en, km };
const listeners = new Set();
const getLocale = () => (document.documentElement.lang === "km" ? "km" : "en");

export function setLocale(locale) {
  document.documentElement.lang = locale;
  localStorage.setItem("store-locale", locale);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useLocale = () => useSyncExternalStore(subscribe, getLocale);
export const useText = () => messages[useLocale()];
