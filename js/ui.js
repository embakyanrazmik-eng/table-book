// Small helpers shared by the guest and staff pages.
window.TB = window.TB || {};

TB.ui = {
  $(id) {
    return document.getElementById(id);
  },
  esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },
  formatDate(date) {
    const d = TB.availability.parseDate(date);
    const lang = TB.i18n.lang;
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
  },
  guests(n) {
    return TB.i18n.t("guests", { n });
  },
  statusLabel(status) {
    const key = "status." + status;
    return TB.i18n.has(key) ? TB.i18n.t(key) : status;
  },
  // An occasion key from config.js as its sign and name, e.g. "🎂 Birthday".
  occasionLabel(key) {
    const sign = TB.config.occasions[key];
    const name = TB.i18n.has("occasion." + key) ? TB.i18n.t("occasion." + key) : key;
    return sign ? sign + " " + name : name;
  },
  // Table areas in config.js are keys like "window"; unknown names are shown as written.
  areaName(area) {
    const key = "area." + area;
    return TB.i18n.has(key) ? TB.i18n.t(key) : area;
  },
  // Restaurant names and addresses in config.js are {hy, ru, en} or plain text.
  local(v) {
    return v && typeof v === "object" ? v[TB.i18n.lang] || v.en || "" : v || "";
  },
  // "Name · City", so branches of the same restaurant can be told apart.
  restaurantName(id) {
    const r = TB.availability.restaurant(id);
    if (!r) return id;
    return TB.ui.local(r.name) + (r.city ? " · " + TB.ui.cityName(r.city) : "");
  },
  // Cities in config.js are keys like "gyumri", translated in js/i18n.js; others are shown as written.
  cityName(city) {
    const key = "city." + city;
    return TB.i18n.has(key) ? TB.i18n.t(key) : city;
  },
  cuisineName(cuisine) {
    const key = "cuisine." + cuisine;
    return TB.i18n.has(key) ? TB.i18n.t(key) : cuisine;
  },
};
