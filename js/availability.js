// Works out which start times are free for a party at a restaurant, and which table to give them.
window.TB = window.TB || {};

TB.availability = (function () {
  const cfg = TB.config;

  function toMin(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }

  function toHHMM(min) {
    return String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");
  }

  function parseDate(date) {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function isoDate(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // A bookable place: a restaurant's main venue or one of its branches. A branch takes the
  // restaurant's name, cuisine and photo, and its hours and tables unless it sets its own.
  // `mainId` is the restaurant's own id, the same for all its branches.
  function place(main, p) {
    const { branches, ...base } = main;
    return {
      ...base,
      ...p,
      mainId: main.id,
      hours: p.hours || main.hours || cfg.hours,
      tables: p.tables || main.tables || cfg.tables,
    };
  }

  // The restaurant or branch with this id, with hours and tables filled in; null if there is none.
  function restaurant(id) {
    for (const r of cfg.restaurants) {
      if (r.id === id) return place(r, r);
      const b = (r.branches || []).find((x) => x.id === id);
      if (b) return place(r, b);
    }
    return null;
  }

  // A restaurant's main venue followed by its branches.
  function branches(mainId) {
    const r = cfg.restaurants.find((x) => x.id === mainId);
    return r ? [place(r, r), ...(r.branches || []).map((b) => place(r, b))] : [];
  }

  // Every city with at least one venue, in the order they first appear in config.js.
  function cities() {
    const seen = [];
    for (const r of cfg.restaurants) {
      for (const p of branches(r.id)) if (p.city && !seen.includes(p.city)) seen.push(p.city);
    }
    return seen;
  }

  // All start times the restaurant offers on a date, ignoring bookings.
  function startTimes(restaurantId, date) {
    const r = restaurant(restaurantId);
    const periods = (r && r.hours[parseDate(date).getDay()]) || [];
    const times = [];
    for (const [open, last] of periods) {
      for (let t = toMin(open); t <= toMin(last); t += cfg.slotIntervalMin) times.push(t);
    }
    return times;
  }

  // Whether a booking starting at `start` (minutes) clashes with a held entry. A booking holds its
  // table for slotDurationMin; a staff block holds it from `time` until `until`.
  function clashes(h, start) {
    const from = toMin(h.time);
    const to = h.until ? toMin(h.until) : from + cfg.slotDurationMin;
    return start < to && start + cfg.slotDurationMin > from;
  }

  // The seating areas a restaurant has (window, terrace, ...), in the order its tables list them.
  function areas(restaurantId) {
    const r = restaurant(restaurantId);
    const seen = [];
    for (const t of r ? r.tables : []) if (t.area && !seen.includes(t.area)) seen.push(t.area);
    return seen;
  }

  // True when staff closed the whole venue for the day: its held entries then carry `closed`.
  function isClosed(held) {
    return held.some((h) => h.closed);
  }

  // Smallest table that seats the party and is free at the given time, optionally in one area.
  // `held` is the restaurant's [{time, tableId, until?}] list for the day from TB.store.taken().
  function findTable(restaurantId, time, partySize, held, area) {
    const r = restaurant(restaurantId);
    if (!r) return null;
    const start = toMin(time);
    const taken = new Set(held.filter((h) => clashes(h, start)).map((h) => h.tableId));
    return (
      r.tables
        .filter((t) => t.seats >= partySize && !taken.has(t.id) && (!area || t.area === area))
        .sort((a, b) => a.seats - b.seats)[0] || null
    );
  }

  // Start times for the date, each marked available or not for this party (and area, if given).
  function slots(restaurantId, date, partySize, held, area) {
    const now = new Date();
    const isToday = date === isoDate(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return startTimes(restaurantId, date).map((t) => {
      const time = toHHMM(t);
      const past = isToday && t <= nowMin;
      return { time, past, available: !past && !!findTable(restaurantId, time, partySize, held, area) };
    });
  }

  return { restaurant, branches, cities, areas, isClosed, slots, findTable, startTimes, toMin, toHHMM, parseDate, isoDate };
})();
