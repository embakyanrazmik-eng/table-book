// Admin panel (staff only): day view of bookings, floor timeline, seat/cancel actions.
(function () {
  const { $, esc, formatDate, statusLabel, areaName, restaurantName, local, cityName, occasionLabel } = TB.ui;
  const REST_KEY = "tablebook.staffRestaurant";
  const MENU_KEY = "tablebook.staffMenu";
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  // How often the shared database is re-read, so bookings from other devices show up.
  const REFRESH_MS = 30000;

  // Kept so it can be redrawn when the language changes.
  let loginMsg = null;

  async function init() {
    $("brand").textContent = cfg.restaurantName;
    document.title = t("admin.title");
    TB.i18n.onChange(() => {
      document.title = t("admin.title");
      drawRestaurantNames();
      if (loginMsg) $("admin-login-msg").textContent = t(loginMsg);
      if (signedIn) render();
      else drawMenu();
    });
    // Signing out reloads the page, which brings back the sign-in form.
    $("admin-signout").addEventListener("click", async () => {
      try {
        await TB.store.signOut();
      } catch (err) {
        console.error(err);
      }
      location.reload();
    });
    $("admin-login-form").addEventListener("submit", signIn);
    // The menu on the left works for everyone; the day view on the right needs an admin sign-in.
    $("admin-date").value = av.isoDate(new Date());
    setUpRestaurants();
    setUpMenu();
    // Re-read the database now and then, so bookings from other devices show up.
    setInterval(() => {
      if (document.hidden) return;
      if (signedIn) render();
      else refreshMenu();
    }, REFRESH_MS);
    // The admin panel has its own sign-in, separate from the guests' page (login.html).
    if ((await TB.auth.role()) === "staff") open();
    else showLogin();
  }

  // True once an admin is signed in and the day view on the right is open.
  let signedIn = false;

  function showLogin() {
    $("dashboard").classList.add("hidden");
    $("admin-signout").classList.add("hidden");
    $("admin-login").classList.remove("hidden");
    $("admin-email").focus();
    refreshMenu();
  }

  // Reads the day's totals for the menu only, without the signed-in day view.
  async function refreshMenu() {
    const date = $("admin-date").value;
    if (!date) return;
    try {
      const summary = await TB.store.summary(date);
      if (signedIn) return;
      lastSummary = summary;
      summaryDate = date;
    } catch (err) {
      console.error(err);
    }
    drawMenu();
  }

  function setLoginMsg(key) {
    loginMsg = key;
    $("admin-login-msg").className = key ? "error" : "";
    $("admin-login-msg").textContent = key ? t(key) : "";
  }

  // Only staff accounts get in. A guest's correct password is not enough: they are signed
  // straight back out, so a guest session never stays behind on this page.
  async function signIn(e) {
    e.preventDefault();
    const btn = $("admin-login-submit");
    btn.disabled = true;
    setLoginMsg(null);
    try {
      const r = await TB.store.passwordSignIn($("admin-email").value, $("admin-password").value);
      if (r === "staff") {
        $("admin-login").classList.add("hidden");
        $("admin-login-form").reset();
        TB.auth.drawNav();
        open();
        return;
      }
      if (r === "guest") {
        await TB.store.signOut();
        setLoginMsg("admin.notAdmin");
      } else {
        setLoginMsg("login.wrong");
      }
    } catch (err) {
      console.error(err);
      setLoginMsg(err.status === 429 ? "msg.tooMany" : "msg.network");
    } finally {
      btn.disabled = false;
    }
  }

  function restId() {
    return $("admin-rest").value;
  }

  // Each restaurant is a group, with one option per city it has a venue in.
  function drawRestaurantNames() {
    for (const group of $("admin-rest").querySelectorAll("optgroup")) {
      group.label = TB.ui.local(av.restaurant(group.dataset.main).name);
    }
    for (const opt of $("admin-rest").options) opt.text = restaurantName(opt.value);
  }

  // The restaurant picked last time on this device, else the first one.
  function setUpRestaurants() {
    const select = $("admin-rest");
    for (const r of cfg.restaurants) {
      const group = document.createElement("optgroup");
      group.dataset.main = r.id;
      for (const p of av.branches(r.id)) group.appendChild(new Option("", p.id));
      select.appendChild(group);
    }
    let saved = null;
    try {
      saved = localStorage.getItem(REST_KEY);
    } catch (e) {
      // Not remembered; the first restaurant is shown.
    }
    if (saved && av.restaurant(saved)) select.value = saved;
    drawRestaurantNames();
    select.addEventListener("change", () => chooseVenue(restId()));
  }

  // Opens a restaurant or branch on the right, from the list or the menu, and remembers it.
  function chooseVenue(id) {
    $("admin-rest").value = id;
    try {
      localStorage.setItem(REST_KEY, id);
    } catch (e) {
      // Not remembered, but the page still switches.
    }
    // Signed out, the pick is only highlighted; it opens on the right after signing in.
    if (signedIn) render();
    else drawMenu();
  }

  // ----- Menu on the left: every restaurant and city with the day's totals -----

  // "rest" groups cities under each restaurant; "city" groups restaurants under each city.
  let menuMode = "rest";
  // The day's totals by venue id, from the last render.
  let lastSummary = {};
  let summaryDate = null;
  // Groups opened or closed by hand, by key. Others are open only while they hold the venue on the right.
  const groupOpen = {};
  const NONE = { bookings: 0, guests: 0, waiting: 0 };

  function setUpMenu() {
    try {
      if (localStorage.getItem(MENU_KEY) === "city") menuMode = "city";
    } catch (e) {
      // Not remembered; grouped by restaurant.
    }
    const pick = (mode) => {
      menuMode = mode;
      try {
        localStorage.setItem(MENU_KEY, mode);
      } catch (e) {
        // Not remembered, but the menu still switches.
      }
      drawMenu();
    };
    $("menu-by-rest").addEventListener("click", () => pick("rest"));
    $("menu-by-city").addEventListener("click", () => pick("city"));

    // Phones: the ☰ button opens the menu as a drawer; ✕, a tap outside or Escape closes it.
    $("menu-toggle").addEventListener("click", () => setDrawer(true));
    $("menu-close").addEventListener("click", () => setDrawer(false));
    $("menu-backdrop").addEventListener("click", () => setDrawer(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawerOpen) setDrawer(false);
    });
    // Turning a tablet or widening the window shows the menu in place, so the drawer is let go.
    PHONE.addEventListener("change", () => { if (!PHONE.matches && drawerOpen) setDrawer(false, true); });
  }

  const PHONE = window.matchMedia("(max-width: 639px)");
  let drawerOpen = false;

  function setDrawer(open, quiet) {
    drawerOpen = open;
    document.body.classList.toggle("menu-open", open);
    $("menu-backdrop").hidden = !open;
    $("menu-toggle").setAttribute("aria-expanded", String(open));
    if (quiet) return;
    // Focus moves into the drawer, and back to the ☰ button when it closes.
    if (open) $("menu-close").focus();
    else $("menu-toggle").focus();
  }

  function total(ids) {
    const s = { ...NONE };
    for (const id of ids) {
      const x = lastSummary[id];
      if (x) { s.bookings += x.bookings; s.guests += x.guests; s.waiting += x.waiting; }
    }
    return s;
  }

  function stat(n, key) {
    return "<span><strong>" + n + "</strong> " + esc(t(key, { n })) + "</span>";
  }

  // Booking count, plus waitlist count when anyone is waiting. The tooltip spells both out.
  function counts(x) {
    const tip = x.bookings + " " + t("stats.bookings", { n: x.bookings }) + " · " + x.guests + " " + t("stats.guests", { n: x.guests });
    return '<span class="menu-count' + (x.bookings ? "" : " zero") + '" title="' + esc(tip) + '">' + x.bookings + "</span>" +
      (x.waiting ? '<span class="menu-count wait" title="' + esc(x.waiting + " " + t("stats.waiting", { n: x.waiting })) + '">' + x.waiting + "</span>" : "");
  }

  function menuGroups() {
    if (menuMode === "city") {
      return av.cities().map((city) => ({
        key: "city:" + city,
        title: cityName(city),
        items: cfg.restaurants
          .flatMap((r) => av.branches(r.id).filter((p) => p.city === city))
          .map((p) => ({ id: p.id, label: local(p.name) })),
      }));
    }
    return cfg.restaurants.map((r) => ({
      key: "rest:" + r.id,
      title: local(r.name),
      items: av.branches(r.id).map((p) => ({ id: p.id, label: cityName(p.city) })),
    }));
  }

  function drawMenu() {
    const date = $("admin-date").value;
    const current = restId();
    $("menu-by-rest").setAttribute("aria-pressed", String(menuMode === "rest"));
    $("menu-by-city").setAttribute("aria-pressed", String(menuMode === "city"));
    $("menu-date").textContent = date ? formatDate(date) : "";
    const all = total(Object.keys(lastSummary));
    $("menu-total").innerHTML = stat(all.bookings, "stats.bookings") + stat(all.guests, "stats.guests") + stat(all.waiting, "stats.waiting");
    // The ☰ button on phones shows the day's booking count across all venues.
    $("menu-toggle-count").textContent = all.bookings;
    $("menu-toggle-count").classList.toggle("zero", !all.bookings);
    $("menu-toggle-count").title = all.bookings + " " + t("stats.bookings", { n: all.bookings });

    const list = $("menu-list");
    list.innerHTML = menuGroups().map((g) => {
      const sum = total(g.items.map((i) => i.id));
      const open = g.key in groupOpen ? groupOpen[g.key] : g.items.some((i) => i.id === current);
      return '<details class="menu-group" data-key="' + esc(g.key) + '"' + (open ? " open" : "") + ">" +
        '<summary><span class="menu-name">' + esc(g.title) + "</span>" +
          '<span class="menu-sub">' + sum.guests + " " + esc(t("stats.guests", { n: sum.guests })) + "</span>" + counts(sum) +
        "</summary>" +
        '<ul class="menu-items">' + g.items.map((i) =>
          '<li><button type="button" class="menu-item" data-place="' + esc(i.id) + '" aria-current="' + (i.id === current) + '">' +
            '<span class="menu-name">' + esc(i.label) + "</span>" + counts(lastSummary[i.id] || NONE) +
          "</button></li>"
        ).join("") + "</ul>" +
        "</details>";
    }).join("");

    // Only a click counts as opening or closing by hand; the open attribute set above does not.
    list.querySelectorAll("details > summary").forEach((s) => {
      s.addEventListener("click", () => { groupOpen[s.parentElement.dataset.key] = !s.parentElement.open; });
    });
    list.querySelectorAll("button[data-place]").forEach((btn) => {
      btn.addEventListener("click", () => {
        chooseVenue(btn.dataset.place);
        // On a phone the pick closes the drawer, showing the venue's day view (or the sign-in form).
        if (drawerOpen) {
          setDrawer(false);
          window.scrollTo({ top: 0 });
        }
      });
    });
  }

  function open() {
    signedIn = true;
    $("admin-signout").classList.remove("hidden");
    $("dashboard").classList.remove("hidden");
    $("admin-date").addEventListener("change", render);
    $("prev-day").addEventListener("click", () => shift(-1));
    $("next-day").addEventListener("click", () => shift(1));
    $("today").addEventListener("click", () => { $("admin-date").value = av.isoDate(new Date()); render(); });
    $("block-all-day").addEventListener("change", () => {
      for (const el of document.querySelectorAll(".block-time")) el.classList.toggle("hidden", $("block-all-day").checked);
    });
    // Opening the form starts it on the day shown.
    $("block-add").addEventListener("toggle", () => {
      if (!$("block-add").open) return;
      $("block-day-from").value = $("block-day-to").value = $("admin-date").value;
      $("block-msg").classList.add("hidden");
    });
    $("block-form").addEventListener("submit", addBlock);
    render();
  }

  // ----- Closures and table blocks -----

  // "Whole venue", each area and each table of the venue on the right.
  function fillBlockScope(rid) {
    const select = $("block-scope");
    const keep = select.value;
    select.innerHTML = "";
    select.add(new Option(t("blocks.whole"), ""));
    for (const a of av.areas(rid)) select.add(new Option(t("blocks.area", { area: areaName(a) }), "area:" + a));
    for (const tb of av.restaurant(rid).tables) {
      select.add(new Option(t("blocks.table", { id: tb.id }) + " · " + t("seats", { n: tb.seats }) + " · " + areaName(tb.area), "table:" + tb.id));
    }
    if ([...select.options].some((o) => o.value === keep)) select.value = keep;
  }

  function blockWhat(b) {
    if (b.tableId) return t("blocks.table", { id: b.tableId });
    if (b.area) return t("blocks.area", { area: areaName(b.area) });
    return t("blocks.whole");
  }

  function blockWhen(b) {
    const days = b.dateFrom === b.dateTo ? "" : formatDate(b.dateFrom) + " – " + formatDate(b.dateTo) + " · ";
    return days + (b.from || b.to ? (b.from || "00:00") + "–" + (b.to || "24:00") : t("blocks.allDay"));
  }

  function renderBlocks(blocks) {
    $("blocks-empty").classList.toggle("hidden", blocks.length > 0);
    $("block-list").innerHTML = blocks.map((b) =>
      '<li class="block-item"><span><strong>' + esc(blockWhat(b)) + "</strong> · " + esc(blockWhen(b)) +
        (b.reason ? ' <span class="muted">— ' + esc(b.reason) + "</span>" : "") + "</span>" +
        '<button type="button" class="btn small ghost" data-block="' + b.id + '">' + esc(t("blocks.remove")) + "</button></li>"
    ).join("");
    $("block-list").querySelectorAll("button[data-block]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm(t("blocks.confirmRemove"))) return;
        btn.disabled = true;
        try {
          await TB.store.removeBlock(Number(btn.dataset.block));
        } catch (err) {
          console.error(err);
          alert(t("msg.network"));
        }
        render();
      });
    });
  }

  async function addBlock(e) {
    e.preventDefault();
    const scope = $("block-scope").value;
    const allDay = $("block-all-day").checked;
    const block = {
      restaurantId: restId(),
      dateFrom: $("block-day-from").value,
      dateTo: $("block-day-to").value,
      from: allDay ? null : $("block-time-from").value || null,
      to: allDay ? null : $("block-time-to").value || null,
      area: scope.startsWith("area:") ? scope.slice(5) : null,
      tableId: scope.startsWith("table:") ? scope.slice(6) : null,
      reason: $("block-reason").value.trim(),
    };
    const msg = $("block-msg");
    msg.classList.add("hidden");
    if (block.dateTo < block.dateFrom || (block.from && block.to && block.to <= block.from)) {
      msg.textContent = t("blocks.badRange");
      msg.classList.remove("hidden");
      return;
    }
    const btn = $("block-form").querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await TB.store.addBlock(block);
    } catch (err) {
      console.error(err);
      msg.textContent = t("msg.network");
      msg.classList.remove("hidden");
      return;
    } finally {
      btn.disabled = false;
    }
    $("block-reason").value = "";
    $("block-add").open = false;
    render();
  }

  // Held entries {time, until, tableId} for the blocks, as the server builds them for guests.
  function blockHeld(rid, blocks) {
    const out = [];
    for (const b of blocks) {
      for (const tb of av.restaurant(rid).tables) {
        if (b.tableId ? tb.id !== b.tableId : b.area && tb.area !== b.area) continue;
        out.push({ time: b.from || "00:00", until: b.to || "24:00", tableId: tb.id, block: b });
      }
    }
    return out;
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
    const rid = restId();
    if (!date || !rid) return;
    // Moves the highlight at once; another day's totals are cleared until the new ones arrive.
    if (summaryDate !== date) lastSummary = {};
    drawMenu();
    let all, waitlist, summary, blocks;
    try {
      [all, waitlist, summary, blocks] = await Promise.all([
        TB.store.listForDate(rid, date),
        TB.store.waitlistForDate(rid, date),
        TB.store.summary(date),
        TB.store.blocksForDate(rid, date),
      ]);
    } catch (err) {
      // Signed out elsewhere or the session ran out: back to the admin sign-in form.
      if (err.status === 401 || err.status === 403) {
        location.reload();
        return;
      }
      console.error(err);
      if (id === renderId) $("stats").textContent = t("stats.network");
      return;
    }
    if (id !== renderId) return;
    lastSummary = summary;
    summaryDate = date;
    drawMenu();
    all.sort((a, b) => a.time.localeCompare(b.time));
    const active = all.filter((b) => b.status !== "cancelled");
    const covers = active.reduce((n, b) => n + b.partySize, 0);
    const waiting = waitlist.filter((w) => w.status === "waiting" || w.status === "contacted").length;

    $("stats").innerHTML =
      stat(active.length, "stats.bookings") +
      stat(covers, "stats.guests") +
      stat(waiting, "stats.waiting") +
      "<span>" + esc(formatDate(date)) + "</span>";

    const blocked = blockHeld(rid, blocks);
    const closed = blocks.some((b) => !b.from && !b.to && !b.area && !b.tableId);
    $("closed-note").classList.toggle("hidden", !closed);
    $("closed-note").textContent = closed ? t("blocks.closedNote", { n: active.length }) : "";
    fillBlockScope(rid);
    renderBlocks(blocks);
    renderRows(all);
    renderTimeline(rid, date, active, blocked);
    renderWaitlist(rid, date, waitlist, active, blocked);
  }

  // Free table for a waitlist entry right now, e.g. "19:30 · T5", or "" if none.
  function freeTableFor(rid, date, w, active, blocked) {
    const held = active.map((b) => ({ time: b.time, tableId: b.tableId })).concat(blocked);
    const slot = av.slots(rid, date, w.partySize, held).find((s) => s.available && (!w.time || s.time === w.time));
    return slot ? slot.time + " · " + av.findTable(rid, slot.time, w.partySize, held).id : "";
  }

  function renderWaitlist(rid, date, waitlist, active, blocked) {
    // Open entries first, oldest first within each group.
    const done = (w) => w.status === "booked" || w.status === "removed";
    const list = waitlist.slice().sort((a, b) => done(a) - done(b) || String(a.createdAt).localeCompare(String(b.createdAt)));
    $("wl-empty").classList.toggle("hidden", list.length > 0);
    $("wl-rows").innerHTML = list.map((w) => {
      const free = done(w) ? "" : freeTableFor(rid, date, w, active, blocked);
      return '<tr class="wl-' + esc(w.status) + '">' +
        "<td>" + esc(w.time || t("wl.any")) + "</td>" +
        "<td>" + esc(w.name) + "</td>" +
        "<td>" + w.partySize + "</td>" +
        '<td class="small"><a href="tel:' + esc(w.phone.replace(/[^0-9+]/g, "")) + '">' + esc(w.phone) + "</a>" +
          (w.email ? "<br>" + esc(w.email) : "") + "</td>" +
        '<td class="small">' + esc(w.notes || "") + "</td>" +
        "<td>" + (free ? '<span class="badge free">' + esc(free) + "</span>" : done(w) ? "" : '<span class="muted small">' + esc(t("wl.noFree")) + "</span>") + "</td>" +
        '<td><span class="badge ' + esc(w.status) + '">' + esc(t("wl.status." + w.status)) + "</span></td>" +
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
          alert(t("msg.network"));
        }
        render();
      });
    });
  }

  function waitlistActions(w) {
    const btn = (status, key, cls) =>
      '<button type="button" class="btn small ' + cls + '" data-wl="' + w.id + '" data-status="' + status + '">' + esc(t(key)) + "</button>";
    if (w.status === "waiting") return btn("contacted", "wl.btn.contacted", "") + " " + btn("booked", "wl.btn.booked", "ghost") + " " + btn("removed", "wl.btn.removed", "danger");
    if (w.status === "contacted") return btn("booked", "wl.btn.booked", "") + " " + btn("removed", "wl.btn.removed", "danger") + " " + btn("waiting", "btn.back", "ghost");
    return btn("waiting", "wl.btn.restore", "ghost");
  }

  function renderRows(bookings) {
    $("empty").classList.toggle("hidden", bookings.length > 0);
    $("rows").innerHTML = bookings.map((b) =>
      '<tr class="' + esc(b.status) + '">' +
      "<td>" + esc(b.time) + "</td>" +
      '<td class="mono">' + esc(b.ref) + "</td>" +
      "<td>" + esc(b.name) +
        (b.occasion ? '<br><span class="occasion">' + esc(occasionLabel(b.occasion)) + "</span>" : "") + "</td>" +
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
        if (status === "cancelled" && !confirm(t("confirmCancelRef", { ref }))) return;
        btn.disabled = true;
        try {
          await TB.store.setStatus(ref, status);
        } catch (err) {
          console.error(err);
          alert(t("msg.network"));
        }
        render();
      });
    });
  }

  function actions(b) {
    const btn = (status, key, cls) =>
      '<button type="button" class="btn small ' + cls + '" data-ref="' + esc(b.ref) + '" data-status="' + status + '">' + esc(t(key)) + "</button>";
    if (b.status === "confirmed") return btn("seated", "btn.seat", "") + " " + btn("cancelled", "btn.cancel", "danger");
    if (b.status === "seated") return btn("confirmed", "btn.back", "ghost");
    return "";
  }

  function renderTimeline(rid, date, bookings, blocked) {
    const el = $("timeline");
    const times = av.startTimes(rid, date);
    if (times.length === 0) {
      el.innerHTML = '<p class="muted">' + esc(t("timeline.closed")) + "</p>";
      return;
    }
    const start = times[0];
    const end = times[times.length - 1] + cfg.slotDurationMin;
    const span = end - start;
    const pct = (m) => ((m - start) / span) * 100;

    let ticks = "";
    for (let m = Math.ceil(start / 60) * 60; m < end; m += 60) {
      ticks += '<span class="tick-label" style="left:' + pct(m) + '%">' + av.toHHMM(m) + "</span>";
    }

    let html = '<div class="tl-row tl-head"><div class="tl-label"></div><div class="tl-track">' + ticks + "</div></div>";
    for (const table of av.restaurant(rid).tables) {
      // Staff blocks first, clipped to the opening hours, so bookings draw on top of them.
      const held = blocked.filter((h) => h.tableId === table.id).map((h) => {
        const s = Math.max(start, av.toMin(h.time));
        const e = Math.min(end, av.toMin(h.until));
        if (e <= s) return "";
        const label = h.block.reason || t("blocks.blocked");
        return '<div class="tl-block tl-held" style="left:' + pct(s) + "%;width:" + ((e - s) / span) * 100 +
          '%" title="' + esc(label) + '">' + esc(label) + "</div>";
      }).join("");
      const blocks = held + bookings.filter((b) => b.tableId === table.id).map((b) => {
        const s = av.toMin(b.time);
        const sign = b.occasion ? (cfg.occasions[b.occasion] || "") + " " : "";
        return '<div class="tl-block ' + esc(b.status) + '" style="left:' + pct(s) + "%;width:" +
          (cfg.slotDurationMin / span) * 100 + '%" title="' + esc(b.time + " " + b.name + " (" + b.partySize + ")" + (b.occasion ? " · " + occasionLabel(b.occasion) : "")) + '">' +
          esc(sign) + esc(b.time) + " " + esc(b.name) + " · " + b.partySize + "</div>";
      }).join("");
      html += '<div class="tl-row"><div class="tl-label">' + esc(table.id) + ' <span class="muted small">' + esc(t("seats", { n: table.seats })) + " · " + esc(areaName(table.area)) +
        '</span></div><div class="tl-track">' + blocks + "</div></div>";
    }
    el.innerHTML = html;
  }

  init();
})();
