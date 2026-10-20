// Works out which start times are free for a party, and which table to give them.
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

  // All start times the restaurant offers on a date, ignoring bookings.
  function startTimes(date) {
    const periods = cfg.hours[parseDate(date).getDay()] || [];
    const times = [];
    for (const [open, last] of periods) {
      for (let t = toMin(open); t <= toMin(last); t += cfg.slotIntervalMin) times.push(t);
    }
    return times;
  }

  function overlaps(startA, startB) {
    return Math.abs(startA - startB) < cfg.slotDurationMin;
  }

  // Smallest table that seats the party and is free at the given time.
  function findTable(date, time, partySize, bookings) {
    const start = toMin(time);
    const taken = new Set(
      (bookings || TB.store.forDate(date))
        .filter((b) => overlaps(toMin(b.time), start))
        .map((b) => b.tableId)
    );
    return (
      cfg.tables
        .filter((t) => t.seats >= partySize && !taken.has(t.id))
        .sort((a, b) => a.seats - b.seats)[0] || null
    );
  }

  // Start times for the date, each marked available or not for this party.
  function slots(date, partySize) {
    const bookings = TB.store.forDate(date);
    const now = new Date();
    const isToday = date === isoDate(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return startTimes(date).map((t) => {
      const time = toHHMM(t);
      const past = isToday && t <= nowMin;
      return { time, past, available: !past && !!findTable(date, time, partySize, bookings) };
    });
  }

  return { slots, findTable, startTimes, toMin, toHHMM, parseDate, isoDate };
})();
