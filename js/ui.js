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
    return TB.availability.parseDate(date).toLocaleDateString("en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
  },
  guests(n) {
    return n + (n === 1 ? " guest" : " guests");
  },
};
