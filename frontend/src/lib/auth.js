// One sign-in for everyone: works out who is signed in, for the header and the pages.
import { useEffect, useSyncExternalStore } from "react";
import * as store from "./store.js";

const HOME = { staff: "admin.html", guest: "account.html" };

// "staff", "guest" or null. Staff are checked first: they have an email too.
export async function role() {
  try {
    const me = await store.whoAmI();
    if (me.role === "staff") return "staff";
    if (me.email) return "guest";
  } catch (err) {
    console.error(err);
  }
  return null;
}

export function home(r) {
  return HOME[r] || "login.html";
}

export async function signOut() {
  try {
    await store.signOut();
  } catch (err) {
    console.error(err);
  }
  location.href = "index.html";
}

// The role as a small shared state, so the header updates when a page signs someone in.
let current = { role: null, loaded: false };
const listeners = new Set();

export async function refreshRole() {
  const r = await role();
  current = { role: r, loaded: true };
  listeners.forEach((fn) => fn());
  return r;
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let started = false;

// {role, loaded}: loaded turns true once the server has answered.
export function useRole() {
  useEffect(() => {
    if (!started) {
      started = true;
      refreshRole();
    }
  }, []);
  return useSyncExternalStore(subscribe, () => current);
}
