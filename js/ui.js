// Small helpers shared by the guest and staff pages.
window.TB = window.TB || {};

TB.ui = {
  $(id) {
    return document.getElementById(id);
  },
  esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },
  // Built by hand: many browsers have no Armenian locale data and fall back to another language.
  formatDate(date) {
    const weekdays = ["կիրակի", "երկուշաբթի", "երեքշաբթի", "չորեքշաբթի", "հինգշաբթի", "ուրբաթ", "շաբաթ"];
    const months = ["հունվարի", "փետրվարի", "մարտի", "ապրիլի", "մայիսի", "հունիսի",
      "հուլիսի", "օգոստոսի", "սեպտեմբերի", "հոկտեմբերի", "նոյեմբերի", "դեկտեմբերի"];
    const d = TB.availability.parseDate(date);
    return weekdays[d.getDay()] + ", " + d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear() + " թ.";
  },
  // Armenian nouns stay singular after a number: 1 հյուր, 4 հյուր.
  guests(n) {
    return n + " հյուր";
  },
  statusLabel(status) {
    return { confirmed: "Հաստատված", seated: "Ժամանել է", cancelled: "Չեղարկված" }[status] || status;
  },
};
