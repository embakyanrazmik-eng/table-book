// Guest booking page: pick a restaurant, then a day, party size and time.
(function () {
  const { $, esc, formatDate, guests, local, restaurantName, cuisineName, cityName, areaName, occasionLabel } = TB.ui;
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  // The chosen restaurant's id, or null while the list is shown. Kept in the address as ?r=.
  let rid = null;
  let selectedTime = null;
  // Slots from the last render, used to offer waitlist times.
  let lastSlots = [];
  // Kept so their messages can be redrawn when the language changes.
  let lastBooking = null;
  let lastWaitlist = null;
  // City picked above the list (null = all cities), and the branch shown on each card by restaurant id.
  let cityFilter = null;
  let cardBranch = {};

  function init() {
    $("brand").textContent = cfg.restaurantName;
    $("footer-brand").textContent = cfg.restaurantName;

    const today = new Date();
    const max = new Date();
    max.setDate(today.getDate() + cfg.maxDaysAhead);
    $("date").min = av.isoDate(today);
    $("date").max = av.isoDate(max);
    $("date").value = av.isoDate(today);

    for (let n = 1; n <= cfg.maxPartySize; n++) {
      $("party").add(new Option("", n, false, n === 2));
    }

    $("occasion").add(new Option("", ""));
    for (const key of Object.keys(cfg.occasions)) $("occasion").add(new Option("", key));

    $("date").addEventListener("change", renderSlots);
    $("party").addEventListener("change", renderSlots);
    $("area").addEventListener("change", renderSlots);
    $("search-form").addEventListener("submit", (e) => e.preventDefault());
    $("details-form").addEventListener("submit", submitBooking);
    $("back-btn").addEventListener("click", showSlots);
    $("new-btn").addEventListener("click", () => { showSlots(); renderSlots(); });
    $("waitlist-btn").addEventListener("click", openWaitlist);
    $("wl-back").addEventListener("click", showSlots);
    $("waitlist-form").addEventListener("submit", submitWaitlist);
    $("wl-done-btn").addEventListener("click", showSlots);
    $("change-rest").addEventListener("click", showRestaurants);

    TB.i18n.onChange(redrawTexts);
    drawStaticTexts();
    renderRestaurants();
    // A link like index.html?r=tsiran opens that restaurant straight away.
    const fromUrl = new URLSearchParams(location.search).get("r");
    if (fromUrl && av.restaurant(fromUrl)) chooseRestaurant(fromUrl);
    else if (fromUrl) $("rest-unknown").classList.remove("hidden");
    prefillEmail();
  }

  function drawStaticTexts() {
    document.title = t("page.title") + " · " + cfg.restaurantName;
    for (const opt of $("party").options) opt.text = guests(Number(opt.value));
    for (const opt of $("area").options) opt.text = opt.value ? areaName(opt.value) : t("area.any");
    for (const opt of $("occasion").options) opt.text = opt.value ? occasionLabel(opt.value) : t("occasion.none");
  }

  // The venue's seating areas, plus "Any". Hidden for a venue with a single area.
  function fillAreas() {
    const select = $("area");
    const keep = select.value;
    const list = av.areas(rid);
    select.innerHTML = "";
    select.add(new Option(t("area.any"), ""));
    for (const a of list) select.add(new Option(areaName(a), a));
    select.value = list.includes(keep) ? keep : "";
    $("area-field").classList.toggle("hidden", list.length < 2);
  }

  function area() {
    return $("area").value || null;
  }

  // Today's seating hours, e.g. "12:00–14:30, 18:00–22:00".
  function todayHours(r) {
    const periods = r.hours[new Date().getDay()] || [];
    if (!periods.length) return t("rest.closedToday");
    return t("rest.today", { hours: periods.map(([a, b]) => a + "–" + b).join(", ") });
  }

  // Small line icons for the restaurant cards.
  const ICONS = {
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>";
  }

  function pill(text, pressed, attrs, small) {
    return '<button type="button" class="pill' + (small ? " small" : "") + '" aria-pressed="' + pressed + '" ' + attrs + ">" + esc(text) + "</button>";
  }

  function renderCityFilter() {
    const box = $("city-filter");
    box.setAttribute("aria-label", t("rest.city"));
    box.innerHTML = [null, ...av.cities()].map((c) =>
      pill(c ? cityName(c) : t("rest.allCities"), c === cityFilter, 'data-city="' + esc(c || "") + '"')
    ).join("");
    box.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        cityFilter = btn.dataset.city || null;
        cardBranch = {};
        renderRestaurants();
      });
    });
  }

  // One card per restaurant. A restaurant in several cities gets city buttons that switch the
  // card's address, phone and hours; with a city filter on, that city's branch is shown first.
  function renderRestaurants() {
    renderCityFilter();
    const box = $("restaurant-list");
    const groups = cfg.restaurants
      .map((x) => av.branches(x.id))
      .filter((ps) => !cityFilter || ps.some((p) => p.city === cityFilter));
    box.innerHTML = groups.map((ps) => {
      const main = ps[0];
      const r = ps.find((p) => p.id === cardBranch[main.id]) ||
        (cityFilter && ps.find((p) => p.city === cityFilter)) || main;
      const name = local(r.name);
      const cityButtons = ps.length > 1
        ? '<div class="rc-cities" role="group" aria-label="' + esc(t("rest.city")) + '">' +
            ps.map((p) => pill(cityName(p.city), p.id === r.id, 'data-main="' + esc(main.id) + '" data-place="' + esc(p.id) + '"', true)).join("") +
          "</div>"
        : "";
      return '<article class="restaurant-card">' +
        '<div class="rc-photo">' +
          (r.image ? '<img src="' + esc(r.image) + '" alt="' + esc(name) + '" loading="lazy">' : "") +
          '<span class="chip">' + esc(cuisineName(r.cuisine)) + "</span>" +
        "</div>" +
        '<div class="rc-body">' +
          "<h3>" + esc(name) + "</h3>" +
          cityButtons +
          '<p class="rc-line">' + icon("pin") + "<span>" + esc(local(r.address)) + "</span></p>" +
          (r.phone ? '<p class="rc-line">' + icon("phone") + '<a href="tel:' + esc(r.phone.replace(/[^0-9+]/g, "")) + '">' + esc(r.phone) + "</a></p>" : "") +
          '<p class="rc-line muted">' + icon("clock") + "<span>" + esc(todayHours(r)) + "</span></p>" +
          '<button type="button" class="btn block" data-rest="' + esc(r.id) + '">' + esc(t("rest.choose")) + "</button>" +
        "</div>" +
        "</article>";
    }).join("");
    box.querySelectorAll("button[data-rest]").forEach((btn) => {
      btn.addEventListener("click", () => chooseRestaurant(btn.dataset.rest));
    });
    box.querySelectorAll("button[data-place]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cardBranch[btn.dataset.main] = btn.dataset.place;
        renderRestaurants();
      });
    });
  }

  function drawRestaurantHead() {
    const r = av.restaurant(rid);
    $("rest-name").textContent = restaurantName(rid);
    $("rest-cuisine").textContent = cuisineName(r.cuisine);
    $("rest-info").textContent = [local(r.address), r.phone].filter(Boolean).join(" · ");
    // The same restaurant's other cities, to switch branch without going back to the list.
    const ps = av.branches(r.mainId);
    const pick = $("branch-pick");
    pick.classList.toggle("hidden", ps.length < 2);
    pick.setAttribute("aria-label", t("rest.city"));
    pick.innerHTML = '<span class="label">' + esc(t("rest.city")) + "</span>" +
      ps.map((p) => pill(cityName(p.city), p.id === rid, 'data-place="' + esc(p.id) + '"', true)).join("");
    pick.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => { if (btn.dataset.place !== rid) chooseRestaurant(btn.dataset.place); });
    });
    $("rest-photo").classList.toggle("hidden", !r.image);
    if (r.image) {
      $("rest-photo").src = r.image;
      $("rest-photo").alt = local(r.name);
    }
  }

  function chooseRestaurant(id) {
    rid = id;
    fillAreas();
    drawRestaurantHead();
    document.body.classList.add("booking-mode");
    $("rest-unknown").classList.add("hidden");
    $("restaurants").classList.add("hidden");
    $("booking").classList.remove("hidden");
    history.replaceState(null, "", "?r=" + encodeURIComponent(id));
    showSlots();
    renderSlots();
    window.scrollTo(0, 0);
  }

  function showRestaurants() {
    rid = null;
    showSlots();
    document.body.classList.remove("booking-mode");
    $("booking").classList.add("hidden");
    $("restaurants").classList.remove("hidden");
    history.replaceState(null, "", location.pathname);
  }

  // After a language switch: redraw every message without losing what the guest typed.
  function redrawTexts() {
    drawStaticTexts();
    renderRestaurants();
    if (!rid) return;
    drawRestaurantHead();
    renderSlots();
    if (selectedTime) $("summary").textContent = summaryText(selectedTime);
    if (!$("waitlist-form").classList.contains("hidden")) {
      $("waitlist-summary").textContent = formatDate($("date").value) + " · " + guests(partySize());
      $("wl-time").options[0].text = t("wl.anyTime");
    }
    if (lastBooking) showConfirmation(lastBooking);
    if (lastWaitlist) $("waitlist-done-text").textContent = waitlistDoneText(lastWaitlist);
  }

  function atTime(date, time) {
    return t("atTime", { date: formatDate(date), time });
  }

  function summaryText(time) {
    return atTime($("date").value, time) + " · " + guests(partySize()) + (area() ? " · " + areaName(area()) : "");
  }

  // A guest signed in on the client page shouldn't have to retype their address.
  async function prefillEmail() {
    let email;
    try {
      email = await TB.store.guestEmail();
    } catch (err) {
      return;
    }
    if (email && !$("email").value) $("email").value = email;
  }

  function partySize() {
    return Number($("party").value);
  }

  // Bumped on every render so a slow response for an old date can't overwrite a newer one.
  let renderId = 0;

  async function renderSlots() {
    const id = ++renderId;
    if (!rid) return;
    const r = rid;
    const date = $("date").value;
    const box = $("slots");
    box.innerHTML = "";
    lastSlots = [];
    $("waitlist-cta").classList.add("hidden");

    if (!date || date < $("date").min || date > $("date").max) {
      $("slots-msg").textContent = t("msg.pickDate", { days: cfg.maxDaysAhead });
      return;
    }
    if (av.startTimes(r, date).length === 0) {
      $("slots-msg").textContent = t("msg.closed", { date: formatDate(date) });
      return;
    }

    $("slots-msg").textContent = t("msg.loading");
    let held;
    try {
      held = await TB.store.taken(r, date);
    } catch (err) {
      if (id === renderId) $("slots-msg").textContent = t("msg.network");
      return;
    }
    if (id !== renderId) return;

    // Closed by the staff for the whole day (holiday, private event...): nothing to book or wait for.
    if (av.isClosed(held)) {
      $("slots-msg").textContent = t("msg.closedDay", { date: formatDate(date) });
      return;
    }

    const slots = av.slots(r, date, partySize(), held, area());
    lastSlots = slots;
    const open = slots.filter((s) => s.available).length;
    // Nothing to wait for once every time today has passed.
    $("waitlist-cta").classList.toggle("hidden", slots.every((s) => s.past));
    $("waitlist-cta").classList.toggle("prominent", open === 0);
    if (open) {
      $("slots-msg").textContent = formatDate(date) + " · " + guests(partySize());
    } else if (slots.every((s) => s.past)) {
      $("slots-msg").textContent = t("msg.noneLeftToday");
    } else if (area()) {
      $("slots-msg").textContent = t("msg.fullyBookedArea", { guests: guests(partySize()), area: areaName(area()) });
    } else {
      $("slots-msg").textContent = t("msg.fullyBooked", { guests: guests(partySize()) });
    }

    for (const s of slots) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "slot";
      b.textContent = s.time;
      b.disabled = !s.available;
      b.addEventListener("click", () => chooseTime(s.time));
      box.appendChild(b);
    }
  }

  function chooseTime(time) {
    selectedTime = time;
    $("summary").textContent = summaryText(time);
    $("slots-area").classList.add("hidden");
    $("search-form").classList.add("hidden");
    $("details-form").classList.remove("hidden");
    $("name").focus();
  }

  function openWaitlist() {
    const select = $("wl-time");
    select.innerHTML = "";
    select.add(new Option(t("wl.anyTime"), ""));
    // Free times can simply be booked, so offer only the busy ones.
    for (const s of lastSlots) {
      if (!s.past && !s.available) select.add(new Option(s.time, s.time));
    }
    $("waitlist-summary").textContent = formatDate($("date").value) + " · " + guests(partySize());
    // Reuse what the guest may have typed in the booking form.
    for (const f of ["name", "phone", "email"]) {
      if (!$("wl-" + f).value) $("wl-" + f).value = $(f).value;
    }
    $("slots-area").classList.add("hidden");
    $("search-form").classList.add("hidden");
    $("waitlist-form").classList.remove("hidden");
    $("wl-name").focus();
  }

  function waitlistDoneText(w) {
    const when = w.time ? atTime(w.date, w.time) : t("wl.anyTimeOn", { date: formatDate(w.date) });
    return t("wl.doneText", { when, guests: guests(w.partySize), phone: w.phone });
  }

  async function submitWaitlist(e) {
    e.preventDefault();
    const submit = $("waitlist-form").querySelector('button[type="submit"]');
    submit.disabled = true;
    const entry = {
      restaurantId: rid,
      date: $("date").value,
      time: $("wl-time").value || null,
      partySize: partySize(),
      name: $("wl-name").value.trim(),
      phone: $("wl-phone").value.trim(),
      email: $("wl-email").value.trim().toLowerCase(),
      notes: $("wl-notes").value.trim(),
    };
    try {
      await TB.store.joinWaitlist(entry);
    } catch (err) {
      console.error(err);
      alert(t("msg.network"));
      return;
    } finally {
      submit.disabled = false;
    }
    lastWaitlist = entry;
    $("waitlist-form").reset();
    $("waitlist-form").classList.add("hidden");
    $("waitlist-done-text").textContent = waitlistDoneText(entry);
    $("waitlist-done").classList.remove("hidden");
  }

  function showSlots() {
    selectedTime = null;
    lastBooking = null;
    lastWaitlist = null;
    $("details-form").classList.add("hidden");
    $("waitlist-form").classList.add("hidden");
    $("waitlist-done").classList.add("hidden");
    $("confirmation").classList.add("hidden");
    $("slots-area").classList.remove("hidden");
    $("search-form").classList.remove("hidden");
  }

  async function submitBooking(e) {
    e.preventDefault();
    const submit = $("details-form").querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await saveBooking();
    } finally {
      submit.disabled = false;
    }
  }

  async function saveBooking() {
    const date = $("date").value;
    const size = partySize();
    const details = {
      restaurantId: rid,
      date,
      time: selectedTime,
      partySize: size,
      name: $("name").value.trim(),
      phone: $("phone").value.trim(),
      email: $("email").value.trim().toLowerCase(),
      notes: $("notes").value.trim(),
      occasion: $("occasion").value,
      area: area(),
      // Confirmation and reminder emails are written in this language.
      lang: TB.i18n.lang,
    };

    let booking;
    try {
      // Fetch fresh availability in case the slot was taken since the list was drawn.
      const table = av.findTable(rid, selectedTime, size, await TB.store.taken(rid, date), area());
      if (!table) throw new TB.store.SlotTakenError();
      booking = await TB.store.create({ ...details, tableId: table.id });
    } catch (err) {
      if (err instanceof TB.store.SlotTakenError) {
        alert(t("msg.slotTaken"));
        showSlots();
        renderSlots();
      } else {
        console.error(err);
        alert(t("msg.network"));
      }
      return;
    }

    selectedTime = null;
    lastBooking = booking;
    $("details-form").reset();
    $("details-form").classList.add("hidden");
    showConfirmation(booking);
    $("confirmation").classList.remove("hidden");
    prefillEmail();
  }

  function showConfirmation(booking) {
    const r = av.restaurant(booking.restaurantId);
    $("confirm-rest").textContent = r ? local(r.name) + " · " + local(r.address) : restaurantName(booking.restaurantId);
    $("confirm-text").textContent = t("conf.text", {
      name: booking.name, date: formatDate(booking.date), time: booking.time, guests: guests(booking.partySize),
    });
    $("confirm-ref").textContent = booking.ref;
    $("confirm-occasion").classList.toggle("hidden", !booking.occasion);
    $("confirm-occasion").textContent = booking.occasion ? occasionLabel(booking.occasion) : "";
    const emailed = !!booking.emailed;
    $("confirm-email").classList.toggle("hidden", !emailed);
    $("confirm-email").textContent = emailed ? t("conf.emailed", { email: booking.email }) : "";
  }


  init();
})();
