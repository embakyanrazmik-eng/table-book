// Light or dark colours. Follows the device setting until the visitor picks one with the header
// button; the choice is remembered. A small script in each page's <head> sets it before React
// loads, so the page never flashes the wrong colours.
import { useEffect, useSyncExternalStore } from "react";
import { storage } from "./ui.js";

const KEY = "tablebook.theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function current() {
  const c = storage.get(KEY);
  return c === "dark" || c === "light" ? c : media.matches ? "dark" : "light";
}

function apply() {
  document.documentElement.dataset.theme = current();
  listeners.forEach((fn) => fn());
}

export function toggleTheme() {
  storage.set(KEY, current() === "dark" ? "light" : "dark");
  apply();
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// "light" or "dark"; the calling component re-renders when it changes.
export function useTheme() {
  useEffect(() => {
    const onChange = () => {
      if (!storage.get(KEY)) apply();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return useSyncExternalStore(subscribe, current);
}

apply();
