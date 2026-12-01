// Small text helpers shared by the guest and staff pages. They read the current language,
// so a component that calls useLang() redraws them after a switch.
import * as av from "../shared/availability.mjs";
import { config } from "../shared/config.mjs";
import { getLang, has, t } from "./i18n.js";

export function formatDate(date) {
  const d = av.parseDate(date);
  const lang = getLang();
  if (lang === "hy") {
    // Built by hand: many browsers have no Armenian locale data and fall back to another language.
    const weekdays = ["կիրակի", "երկուշաբթի", "երեքշաբթի", "չորեքշաբթի", "հինգշաբթի", "ուրբաթ", "շաբաթ"];
    const months = ["հունվարի", "փետրվարի", "մարտի", "ապրիլի", "մայիսի", "հունիսի",
      "հուլիսի", "օգոստոսի", "սեպտեմբերի", "հոկտեմբերի", "նոյեմբերի", "դեկտեմբերի"];
    return weekdays[d.getDay()] + ", " + d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear() + " թ.";
  }
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

export function atTime(date, time) {
  return t("atTime", { date: formatDate(date), time });
}

export function guests(n) {
  return t("guests", { n });
}

// A translated key, or the text itself when there is no translation for it.
function named(prefix, v) {
  return has(prefix + v) ? t(prefix + v) : v;
}

export function statusLabel(status) {
  return named("status.", status);
}

// Table areas in config.mjs are keys like "window"; unknown names are shown as written.
export function areaName(area) {
  return named("area.", area);
}

// An occasion key from config.mjs as its sign and name, e.g. "🎂 Ծննդյան օր".
export function occasionLabel(key) {
  const sign = config.occasions[key];
  const name = named("occasion.", key);
  return sign ? sign + " " + name : name;
}

// Cities in config.mjs are keys like "gyumri", translated in i18n.js; others are shown as written.
export function cityName(city) {
  return named("city.", city);
}

export function cuisineName(cuisine) {
  return named("cuisine.", cuisine);
}

// Restaurant names and addresses in config.mjs are {hy, ru} or plain text.
export function local(v) {
  return v && typeof v === "object" ? v[getLang()] || v.hy || "" : v || "";
}

// "Name · City", so branches of the same restaurant can be told apart.
export function restaurantName(id) {
  const r = av.restaurant(id);
  if (!r) return id;
  return local(r.name) + (r.city ? " · " + cityName(r.city) : "");
}

// A phone number as a tel: link.
export function telHref(phone) {
  return "tel:" + String(phone || "").replace(/[^0-9+]/g, "");
}

// Error key for a failed request: rate limited, or a network/server problem.
export function errorKey(err, fallback) {
  return err && err.status === 429 ? "msg.tooMany" : fallback || "msg.network";
}

// Reads and writes localStorage without ever throwing (private windows, blocked storage).
export const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // Not remembered, but the page still works.
    }
  },
};
