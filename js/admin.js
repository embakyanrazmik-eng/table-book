// Staff page: day view of bookings, floor timeline, seat/cancel actions.
(function () {
  const { $, esc, formatDate, statusLabel } = TB.ui;
  const av = TB.availability;
  const cfg = TB.config;

  const local = TB.store.mode === "local";
  // How often the shared database is re-read, so bookings from other devices show up.
  const REFRESH_MS = 30000;

  async function init() {
    $("brand").textContent = cfg.restaurantName;
    if (local) {
      // Without Supabase there are no accounts, just the PIN from config.js.
      $("email-label").classList.add("hidden");
      $("password-label").textContent = "PIN կոդ";
    } else {
      $("staff-email").required = true;
    }
    $("pin-form").addEventListener("submit", signIn);
    try {
      if (await TB.store.isSignedIn()) open();
    } catch (err) {
      console.error(err);
    }
  }

  async function signIn(e) {
    e.preventDefault();
    const btn = $("pin-form").querySelector('button[type="submit"]');
    btn.disabled = true;
    let ok = false;
    let message = local ? "Սխալ PIN կոդ։" : "Սխալ էլ. փոստ կամ գաղտնաբառ, կամ այս հաշիվը աշխատակազմի ցուցակում չէ։";
    try {
      ok = await TB.store.signIn($("staff-email").value.trim(), $("pin").value);
    } catch (err) {
      message = "Կապի սխալ։ Ստուգեք ինտերնետը և նորից փորձեք։";
    }
    btn.disabled = false;
    if (ok) {
      $("pin").value = "";
      open();
    } else {
      $("pin-error").textContent = message;
      $("pin-error").classList.remove("hidden");
    }
  }

  function open() {
    $("login").classList.add("hidden");
    $("pin-error").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("admin-date").value = av.isoDate(new Date());
    $("admin-date").addEventListener("change", render);
    $("prev-day").addEventListener("click", () => shift(-1));
    $("next-day").addEventListener("click", () => shift(1));
    $("today").addEventListener("click", () => { $("admin-date").value = av.isoDate(new Date()); render(); });
    $("sign-out").addEventListener("click", async () => {
      await TB.store.signOut();
      location.reload();
    });
    if (local) {
      // Pick up bookings made in another tab.
      window.addEventListener("storage", render);
    } else {
      setInterval(() => { if (!document.hidden) render(); }, REFRESH_MS);
    }
    render();
  }

  function shift(days) {
    const d = av.parseDate($("admin-date").value || av.isoDate(new Date()));
    d.setDate(d.getDate() + days);
    $("admin-date").value = av.isoDate(d);
    render();
  }

  // Bumped on every render so a slow response for an old date can't overwrite a newer one.
  let renderId = 0;

  async function render() {
    const id = ++renderId;
    const date = $("admin-date").value;
    if (!date) return;
    let all, waitlist;
    try {
      [all, waitlist] = await Promise.all([TB.store.listForDate(date), TB.store.waitlistForDate(date)]);
    } catch (err) {
      console.error(err);
      if (id === renderId) $("stats").textContent = "Կապի սխալ։ Ստուգեք ինտերնետը։";
      return;
    }
    if (id !== renderId) return;
    all.sort((a, b) => a.time.localeCompare(b.time));
    const active = all.filter((b) => b.status !== "cancelled");
    const covers = active.reduce((n, b) => n + b.partySize, 0);
    const waiting = waitlist.filter((w) => w.status === "waiting" || w.status === "contacted").length;

    $("stats").innerHTML =
      "<span><strong>" + active.length + "</strong> ամրագրում</span>" +
      "<span><strong>" + covers + "</strong> հյուր</span>" +
      "<span><strong>" + waiting + "</strong> սպասող</span>" +
      "<span>" + esc(formatDate(date)) + "</span>";

    renderRows(all);
    renderTimeline(date, active);
    renderWaitlist(date, waitlist, active);
  }

  const WAITLIST_STATUS = { waiting: "Սպասում է", contacted: "Կապ է հաստատվել", booked: "Ամրագրվել է", removed: "Հեռացված" };

  // Free table for a waitlist entry right now, e.g. "19:30 · T5", or "" if none.
  function freeTableFor(date, w, active) {
    const held = active.map((b) => ({ time: b.time, tableId: b.tableId }));
    const slot = av.slots(date, w.partySize, held).find((s) => s.available && (!w.time || s.time === w.time));
    return slot ? slot.time + " · " + av.findTable(slot.time, w.partySize, held).id : "";
  }

  function renderWaitlist(date, waitlist, active) {
    // Open entries first, oldest first within each group.
    const done = (w) => w.status === "booked" || w.status === "removed";
    const list = waitlist.slice().sort((a, b) => done(a) - done(b) || String(a.createdAt).localeCompare(String(b.createdAt)));
    $("wl-empty").classList.toggle("hidden", list.length > 0);
    $("wl-rows").innerHTML = list.map((w) => {
      const free = done(w) ? "" : freeTableFor(date, w, active);
      return '<tr class="wl-' + esc(w.status) + '">' +
        "<td>" + (w.time ? esc(w.time) : "Ցանկացած") + "</td>" +
        "<td>" + esc(w.name) + "</td>" +
        "<td>" + w.partySize + "</td>" +
        '<td class="small"><a href="tel:' + esc(w.phone.replace(/[^0-9+]/g, "")) + '">' + esc(w.phone) + "</a>" +
          (w.email ? "<br>" + esc(w.email) : "") + "</td>" +
        '<td class="small">' + esc(w.notes || "") + "</td>" +
        "<td>" + (free ? '<span class="badge free">' + esc(free) + "</span>" : done(w) ? "" : '<span class="muted small">չկա</span>') + "</td>" +
        '<td><span class="badge ' + esc(w.status) + '">' + esc(WAITLIST_STATUS[w.status] || w.status) + "</span></td>" +
        '<td class="nowrap">' + waitlistActions(w) + "</td>" +
        "</tr>";
    }).join("");

    $("wl-rows").querySelectorAll("button[data-wl]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await TB.store.setWaitlistStatus(Number(btn.dataset.wl), btn.dataset.status);
        } catch (err) {
          console.error(err);
          alert("Կապի սխալ։ Ստուգեք ինտերնետը և նորից փորձեք։");
        }
        render();
      });
    });
  }

  function waitlistActions(w) {
    const btn = (status, label, cls) =>
      '<button type="button" class="btn small ' + cls + '" data-wl="' + w.id + '" data-status="' + status + '">' + label + "</button>";
    if (w.status === "waiting") return btn("contacted", "Կապ հաստատվեց", "") + " " + btn("booked", "Ամրագրվեց", "ghost") + " " + btn("removed", "Հեռացնել", "danger");
    if (w.status === "contacted") return btn("booked", "Ամրագրվեց", "") + " " + btn("removed", "Հեռացնել", "danger") + " " + btn("waiting", "Հետ", "ghost");
    return btn("waiting", "Վերականգնել", "ghost");
  }

  function renderRows(bookings) {
    $("empty").classList.toggle("hidden", bookings.length > 0);
    $("rows").innerHTML = bookings.map((b) =>
      '<tr class="' + esc(b.status) + '">' +
      "<td>" + esc(b.time) + "</td>" +
      '<td class="mono">' + esc(b.ref) + "</td>" +
      "<td>" + esc(b.name) + "</td>" +
      "<td>" + b.partySize + "</td>" +
      "<td>" + esc(b.tableId) + "</td>" +
      '<td class="small">' + esc(b.phone) + "<br>" + esc(b.email) + "</td>" +
      '<td class="small">' + esc(b.notes || "") + "</td>" +
      '<td><span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></td>" +
      '<td class="nowrap">' + actions(b) + "</td>" +
      "</tr>"
    ).join("");

    $("rows").querySelectorAll("button[data-ref]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const { ref, status } = btn.dataset;
        if (status === "cancelled" && !confirm("Չեղարկե՞լ " + ref + " ամրագրումը։")) return;
        btn.disabled = true;
        try {
          await TB.store.setStatus(ref, status);
        } catch (err) {
          console.error(err);
          alert("Կապի սխալ։ Ստուգեք ինտերնետը և նորից փորձեք։");
        }
        render();
      });
    });
  }

  function actions(b) {
    const btn = (status, label, cls) =>
      '<button type="button" class="btn small ' + cls + '" data-ref="' + esc(b.ref) + '" data-status="' + status + '">' + label + "</button>";
    if (b.status === "confirmed") return btn("seated", "Ժամանել է", "") + " " + btn("cancelled", "Չեղարկել", "danger");
    if (b.status === "seated") return btn("confirmed", "Հետ", "ghost");
    return "";
  }

  function renderTimeline(date, bookings) {
    const el = $("timeline");
    const times = av.startTimes(date);
    if (times.length === 0) {
      el.innerHTML = '<p class="muted">Այս օրը փակ ենք։</p>';
      return;
    }
    const start = times[0];
    const end = times[times.length - 1] + cfg.slotDurationMin;
    const span = end - start;
    const pct = (m) => ((m - start) / span) * 100;

    let ticks = "";
    for (let t = Math.ceil(start / 60) * 60; t < end; t += 60) {
      ticks += '<span class="tick-label" style="left:' + pct(t) + '%">' + av.toHHMM(t) + "</span>";
    }

    let html = '<div class="tl-row tl-head"><div class="tl-label"></div><div class="tl-track">' + ticks + "</div></div>";
    for (const t of cfg.tables) {
      const blocks = bookings.filter((b) => b.tableId === t.id).map((b) => {
        const s = av.toMin(b.time);
        return '<div class="tl-block ' + esc(b.status) + '" style="left:' + pct(s) + "%;width:" +
          (cfg.slotDurationMin / span) * 100 + '%" title="' + esc(b.time + " " + b.name + " (" + b.partySize + ")") + '">' +
          esc(b.time) + " " + esc(b.name) + " · " + b.partySize + "</div>";
      }).join("");
      html += '<div class="tl-row"><div class="tl-label">' + esc(t.id) + ' <span class="muted small">' + t.seats + " տեղ · " + esc(t.area) +
        '</span></div><div class="tl-track">' + blocks + "</div></div>";
    }
    el.innerHTML = html;
  }

  init();
})();
