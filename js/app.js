// Guest booking page: pick a restaurant, then a day, party size and time.
(function () {
  const { $, esc, formatDate, guests, local, restaurantName, cuisineName } = TB.ui;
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

  function init() {
    $("brand").textContent = cfg.restaurantName;

    const today = new Date();
    const max = new Date();
    max.setDate(today.getDate() + cfg.maxDaysAhead);
    $("date").min = av.isoDate(today);
    $("date").max = av.isoDate(max);
    $("date").value = av.isoDate(today);

    for (let n = 1; n <= cfg.maxPartySize; n++) {
      $("party").add(new Option("", n, false, n === 2));
    }

    $("date").addEventListener("change", renderSlots);
    $("party").addEventListener("change", renderSlots);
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
  }

  // Today's seating hours, e.g. "12:00–14:30, 18:00–22:00".
  function todayHours(r) {
    const periods = r.hours[new Date().getDay()] || [];
    if (!periods.length) return t("rest.closedToday");
    return t("rest.today", { hours: periods.map(([a, b]) => a + "–" + b).join(", ") });
  }

  function renderRestaurants() {
    const box = $("restaurant-list");
    box.innerHTML = cfg.restaurants.map((x) => {
      const r = av.restaurant(x.id);
      return '<article class="restaurant-card">' +
        "<h3>" + esc(local(r.name)) + "</h3>" +
        '<p class="cuisine">' + esc(cuisineName(r.cuisine)) + "</p>" +
        '<p class="small">' + esc(local(r.address)) + "</p>" +
        (r.phone ? '<p class="small"><a href="tel:' + esc(r.phone.replace(/[^0-9+]/g, "")) + '">' + esc(r.phone) + "</a></p>" : "") +
        '<p class="small muted">' + esc(todayHours(r)) + "</p>" +
        '<span class="spacer"></span>' +
        '<button type="button" class="btn" data-rest="' + esc(r.id) + '">' + esc(t("rest.choose")) + "</button>" +
        "</article>";
    }).join("");
    box.querySelectorAll("button[data-rest]").forEach((btn) => {
      btn.addEventListener("click", () => chooseRestaurant(btn.dataset.rest));
    });
  }

  function drawRestaurantHead() {
    const r = av.restaurant(rid);
    $("rest-name").textContent = local(r.name);
    $("rest-info").textContent = [cuisineName(r.cuisine), local(r.address), r.phone].filter(Boolean).join(" · ");
  }

  function chooseRestaurant(id) {
    rid = id;
    drawRestaurantHead();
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
    return atTime($("date").value, time) + " · " + guests(partySize());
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

    const slots = av.slots(r, date, partySize(), held);
    lastSlots = slots;
    const open = slots.filter((s) => s.available).length;
    // Nothing to wait for once every time today has passed.
    $("waitlist-cta").classList.toggle("hidden", slots.every((s) => s.past));
    $("waitlist-cta").classList.toggle("prominent", open === 0);
    if (open) {
      $("slots-msg").textContent = formatDate(date) + " · " + guests(partySize());
    } else if (slots.every((s) => s.past)) {
      $("slots-msg").textContent = t("msg.noneLeftToday");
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
      // Confirmation and reminder emails are written in this language.
      lang: TB.i18n.lang,
    };

    let booking;
    try {
      // Fetch fresh availability in case the slot was taken since the list was drawn.
      const table = av.findTable(rid, selectedTime, size, await TB.store.taken(rid, date));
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
    const emailed = !!booking.emailed;
    $("confirm-email").classList.toggle("hidden", !emailed);
    $("confirm-email").textContent = emailed ? t("conf.emailed", { email: booking.email }) : "";
  }


  init();
})();
