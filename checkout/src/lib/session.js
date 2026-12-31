import { useSyncExternalStore } from "react";

const KEY = "access_token";
const listeners = new Set();

export const getToken = () => sessionStorage.getItem(KEY);

export function setToken(token) {
  if (token) sessionStorage.setItem(KEY, token);
  else sessionStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders when the user signs in or out, or when the API rejects an expired token. */
export const useSignedIn = () => useSyncExternalStore(subscribe, () => Boolean(getToken()));
