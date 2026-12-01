// Talks to the Table & Book server (server/server.js). The pages use these functions only.
// Every function returns a Promise; network and server errors are thrown.
import { getLang } from "./i18n.js";

// Error thrown when the chosen table was taken by someone else meanwhile.
export class SlotTakenError extends Error {}

// After sign-in the server returns a JWT and the user; both are kept in localStorage.
const TOKEN_KEY = "tablebook.token";
const USER_KEY = "tablebook.user";

function saved(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function saveAuth(reply) {
  try {
    localStorage.setItem(TOKEN_KEY, reply.token);
    localStorage.setItem(USER_KEY, JSON.stringify(reply.user));
  } catch (e) {
    // Storage blocked: the sign-in won't last past this page.
  }
}

function clearAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch (e) {
    // Nothing stored.
  }
}

// GET without a body, POST with one. Errors carry the HTTP status and the server's error code.
async function api(path, body) {
  const headers = {};
  const token = saved(TOKEN_KEY);
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch("/api/" + path, body === undefined
    ? { headers }
    : { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "http_" + res.status);
    err.status = res.status;
    err.code = data.error;
    throw err;
  }
  return data;
}

function q(restaurantId, date) {
  return "?restaurant=" + encodeURIComponent(restaurantId) + "&date=" + encodeURIComponent(date);
}

// Who is signed in, asked once per page (again after signing in or out).
let me = null;
export function whoAmI() {
  if (!me) {
    const sent = saved(TOKEN_KEY);
    const asked = me = api("me").then((r) => {
      // The token expired or was signed out elsewhere: forget it. Only the token this request
      // carried: a sign-in that finished meanwhile has saved a new one, which must stay.
      if (!r.email && sent && saved(TOKEN_KEY) === sent) clearAuth();
      // A sign-in meanwhile makes this answer out of date: ask again next time.
      if (saved(TOKEN_KEY) !== sent && me === asked) me = null;
      return r;
    }).catch((err) => { if (me === asked) me = null; throw err; });
  }
  return me;
}

export function taken(restaurantId, date) {
  return api("taken" + q(restaurantId, date));
}

// The server picks the table; the reply says whether a confirmation email went out.
export async function create(booking) {
  try {
    return await api("bookings", booking);
  } catch (err) {
    if (err.code === "slot_taken" || err.code === "closed") throw new SlotTakenError();
    throw err;
  }
}

export async function find(ref, email) {
  return (await api("bookings/find", { ref, email })).booking;
}

export async function cancel(ref, email) {
  return (await api("bookings/cancel", { ref, email })).ok;
}

export function listForDate(restaurantId, date) {
  return api("staff/bookings" + q(restaurantId, date));
}

// {venueId: {bookings, guests, waiting}} for one day at every restaurant and branch. No sign-in needed.
export function summary(date) {
  return api("summary?date=" + encodeURIComponent(date));
}

export async function setStatus(ref, status) {
  await api("staff/bookings/" + encodeURIComponent(ref) + "/status", { status });
}

// One password sign-in for everyone: returns "staff", "guest", or null for a wrong email or password.
export async function passwordSignIn(email, password) {
  try {
    const reply = await api("auth/signin", { email, password });
    saveAuth(reply);
    me = null;
    return reply.user.role;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

// Returns {exists} for an address that already has a password, else {sent}: a confirmation email went out.
export function signUp(email, password) {
  return api("auth/signup", { email, password, lang: getLang() });
}

export async function sendSignInLink(email) {
  await api("auth/link", { email, lang: getLang() });
}

// Signs in with the token from an emailed link. Returns the role, or null if the link is used up or expired.
export async function useEmailLink(token) {
  try {
    const reply = await api("auth/verify", { token });
    saveAuth(reply);
    me = null;
    return reply.user.role;
  } catch (err) {
    if (err.code === "link_expired") return null;
    throw err;
  }
}

export async function setPassword(password) {
  await api("auth/password", { password });
}

// Staff have an email too, so they also count as signed in here.
export async function guestEmail() {
  return (await whoAmI()).email;
}

export async function signOut() {
  try {
    await api("auth/signout", {});
  } finally {
    clearAuth();
    me = null;
  }
}

// The signed-in user saved at sign-in ({email, role}), or null. The server still checks the token.
export function savedUser() {
  try {
    return JSON.parse(saved(USER_KEY) || "null");
  } catch (e) {
    return null;
  }
}

// Contact page message: {name, email, phone, restaurantId (or ""), message}.
export async function sendMessage(m) {
  await api("contact", { ...m, lang: getLang() });
}

export function myBookings() {
  return api("my-bookings");
}

// Waitlist entries: {id, restaurantId, date, time (null = any time), partySize, name, phone, email, notes, status}.
export async function joinWaitlist(entry) {
  return (await api("waitlist", entry)).id;
}

export function waitlistForDate(restaurantId, date) {
  return api("staff/waitlist" + q(restaurantId, date));
}

// Staff only: the customer database. Each record: {id, name, phone, email, contactPref, lang, birthday,
// notes, lastContacted, createdAt, bookings, cancelled, waitlist, lastDate, restaurants, history}.
export function customers() {
  return api("staff/customers");
}

// Creates a record, or updates it when id is given. Returns the saved record.
export function saveCustomer(id, fields) {
  return api("staff/customers" + (id ? "/" + id : ""), fields);
}

export function markContacted(id) {
  return api("staff/customers/" + id + "/contacted", {});
}

export async function deleteCustomer(id) {
  await api("staff/customers/" + id + "/delete", {});
}

export async function setWaitlistStatus(id, status) {
  await api("staff/waitlist/" + id + "/status", { status });
}

// Staff closures and table blocks covering a day: {id, dateFrom, dateTo, from, to, area, tableId, reason}.
export function blocksForDate(restaurantId, date) {
  return api("staff/blocks" + q(restaurantId, date));
}

// {restaurantId, dateFrom, dateTo, from, to, area, tableId, reason}; empty fields mean whole day / every table.
export async function addBlock(block) {
  return (await api("staff/blocks", block)).id;
}

export async function removeBlock(id) {
  await api("staff/blocks/" + id + "/delete", {});
}
