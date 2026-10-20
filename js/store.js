// Booking storage. Everything else talks to TB.store only, so swapping
// localStorage for a server API means rewriting just this file.
window.TB = window.TB || {};

TB.store = (function () {
  const KEY = "tablebook.bookings.v1";

  function readAll() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function writeAll(bookings) {
    localStorage.setItem(KEY, JSON.stringify(bookings));
  }

  function newRef() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let ref = "";
    for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
    return ref;
  }

  return {
    list() {
      return readAll();
    },
    forDate(date) {
      return readAll().filter((b) => b.date === date && b.status !== "cancelled");
    },
    get(ref) {
      return readAll().find((b) => b.ref === ref.toUpperCase()) || null;
    },
    add(booking) {
      const all = readAll();
      let ref;
      do ref = newRef();
      while (all.some((b) => b.ref === ref));
      const saved = { ...booking, ref, status: "confirmed", createdAt: new Date().toISOString() };
      all.push(saved);
      writeAll(all);
      return saved;
    },
    update(ref, changes) {
      const all = readAll();
      const i = all.findIndex((b) => b.ref === ref);
      if (i === -1) return null;
      all[i] = { ...all[i], ...changes };
      writeAll(all);
      return all[i];
    },
  };
})();
