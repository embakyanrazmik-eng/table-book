// Guest booking page.
(function () {
  const { $, esc, formatDate, guests, statusLabel } = TB.ui;
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  let selectedTime = null;
  // Slots from the last render, used to offer waitlist times.
  let lastSlots = [];
  // Kept so their messages can be redrawn when the language changes.
  let lastBooking = null;
  let lastWaitlist = null;
  let signinMsg = null;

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
    $("lookup-form").addEventListener("submit", lookup);
    $("signin-form").addEventListener("submit", sendSignInLink);
    $("waitlist-btn").addEventListener("click", openWaitlist);
    $("wl-back").addEventListener("click", showSlots);
    $("waitlist-form").addEventListener("submit", submitWaitlist);
    $("wl-done-btn").addEventListener("click", showSlots);
    $("guest-signout").addEventListener("click", async () => {
      if ($("email").value === $("guest-email").textContent) $("email").value = "";
      await TB.store.guestSignOut();
      renderAccount();
    });

    TB.i18n.onChange(redrawTexts);
    drawStaticTexts();
    renderSlots();
    renderAccount();
  }

  function drawStaticTexts() {
    document.title = t("page.title") + " · " + cfg.restaurantName;
    for (const opt of $("party").options) opt.text = guests(Number(opt.value));
  }

  // After a language switch: redraw every message without losing what the guest typed.
  function redrawTexts() {
    drawStaticTexts();
    renderSlots();
    if (selectedTime) $("summary").textContent = summaryText(selectedTime);
    if (!$("waitlist-form").classList.contains("hidden")) {
      $("waitlist-summary").textContent = formatDate($("date").value) + " · " + guests(partySize());
      $("wl-time").options[0].text = t("wl.anyTime");
    }
    if (lastBooking) showConfirmation(lastBooking);
    if (lastWaitlist) $("waitlist-done-text").textContent = waitlistDoneText(lastWaitlist);
    if (signinMsg) $("signin-msg").textContent = t(signinMsg.key, signinMsg.params);
    renderAccount();
    if ($("lookup-result").innerHTML) lookup();
  }

  function atTime(date, time) {
    return t("atTime", { date: formatDate(date), time });
  }

  function summaryText(time) {
    return atTime($("date").value, time) + " · " + guests(partySize());
  }

  function setSigninMsg(cls, key, params) {
    signinMsg = { key, params };
    $("signin-msg").className = cls;
    $("signin-msg").textContent = t(key, params);
  }

  async function sendSignInLink(e) {
    e.preventDefault();
    const email = $("signin-email").value.trim();
    const btn = $("signin-form").querySelector("button");
    btn.disabled = true;
    signinMsg = null;
    $("signin-msg").className = "";
    $("signin-msg").textContent = "";
    try {
      const { instant } = await TB.store.sendSignInLink(email);
      if (instant) {
        renderAccount();
      } else {
        setSigninMsg("notice", "acc.linkSent", { email });
      }
    } catch (err) {
      console.error(err);
      setSigninMsg("error", "acc.sendFailed");
    } finally {
      btn.disabled = false;
    }
  }

  async function renderAccount() {
    let email;
    try {
      email = await TB.store.guestEmail();
    } catch (err) {
      email = null;
    }
    $("signed-out").classList.toggle("hidden", !!email);
    $("signed-in").classList.toggle("hidden", !email);
    if (!email) return;

    $("guest-email").textContent = email;
    // Save the guest retyping their address when booking.
    if (!$("email").value) $("email").value = email;

    const box = $("my-bookings");
    let list;
    try {
      list = await TB.store.myBookings();
    } catch (err) {
      box.innerHTML = '<p class="error">' + esc(t("msg.network")) + "</p>";
      return;
    }
    if (list.length === 0) {
      box.innerHTML = '<p class="muted">' + esc(t("acc.empty")) + "</p>";
      return;
    }

    const today = av.isoDate(new Date());
    const key = (b) => b.date + " " + b.time;
    const isUpcoming = (b) => b.date >= today && b.status !== "cancelled";
    const upcoming = list.filter(isUpcoming).sort((a, b) => key(a).localeCompare(key(b)));
    const past = list.filter((b) => !isUpcoming(b)).sort((a, b) => key(b).localeCompare(key(a)));

    const item = (b) =>
      '<div class="booking-box">' +
      "<p><strong>" + esc(atTime(b.date, b.time)) + "</strong> · " + esc(guests(b.partySize)) + "</p>" +
      '<p class="small muted">' + esc(t("lbl.code")) + ' <span class="mono">' + esc(b.ref) + "</span>" + (b.notes ? " · " + esc(b.notes) : "") + "</p>" +
      '<p><span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></p>" +
      (b.status === "confirmed" && b.date >= today
        ? '<button type="button" class="btn danger small" data-cancel="' + esc(b.ref) + '">' + esc(t("btn.cancel")) + "</button>"
        : "") +
      "</div>";

    box.innerHTML =
      (upcoming.length ? '<h3 class="step-title">' + esc(t("acc.upcoming")) + "</h3>" + upcoming.map(item).join("") : "") +
      (past.length ? '<h3 class="step-title">' + esc(t("acc.past")) + "</h3>" + past.map(item).join("") : "");

    box.querySelectorAll("button[data-cancel]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm(t("confirmCancel"))) return;
        btn.disabled = true;
        try {
          await TB.store.cancel(btn.dataset.cancel, email);
        } catch (err) {
          alert(t("msg.network"));
        }
        renderAccount();
        renderSlots();
      });
    });
  }

  function partySize() {
    return Number($("party").value);
  }

  // Bumped on every render so a slow response for an old date can't overwrite a newer one.
  let renderId = 0;

  async function renderSlots() {
    const id = ++renderId;
    const date = $("date").value;
    const box = $("slots");
    box.innerHTML = "";
    lastSlots = [];
    $("waitlist-cta").classList.add("hidden");

    if (!date || date < $("date").min || date > $("date").max) {
      $("slots-msg").textContent = t("msg.pickDate", { days: cfg.maxDaysAhead });
      return;
    }
    if (av.startTimes(date).length === 0) {
      $("slots-msg").textContent = t("msg.closed", { date: formatDate(date) });
      return;
    }

    $("slots-msg").textContent = t("msg.loading");
    let held;
    try {
      held = await TB.store.taken(date);
    } catch (err) {
      if (id === renderId) $("slots-msg").textContent = t("msg.network");
      return;
    }
    if (id !== renderId) return;

    const slots = av.slots(date, partySize(), held);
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
      const table = av.findTable(selectedTime, size, await TB.store.taken(date));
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
    renderAccount();
  }

  function showConfirmation(booking) {
    $("confirm-text").textContent = t("conf.text", {
      name: booking.name, date: formatDate(booking.date), time: booking.time, guests: guests(booking.partySize),
    });
    $("confirm-ref").textContent = booking.ref;
    const emailed = cfg.confirmationEmails && TB.store.mode === "supabase";
    $("confirm-email").classList.toggle("hidden", !emailed);
    $("confirm-email").textContent = emailed ? t("conf.emailed", { email: booking.email }) : "";
  }

  async function lookup(e) {
    if (e) e.preventDefault();
    const out = $("lookup-result");
    const ref = $("lookup-ref").value.trim();
    const email = $("lookup-email").value.trim();
    let b;
    try {
      b = await TB.store.find(ref, email);
    } catch (err) {
      out.innerHTML = '<p class="error">' + esc(t("msg.network")) + "</p>";
      return;
    }
    if (!b) {
      out.innerHTML = '<p class="error">' + esc(t("lookup.notFound")) + "</p>";
      return;
    }
    const cancelled = b.status === "cancelled";
    out.innerHTML =
      '<div class="booking-box">' +
      "<p><strong>" + esc(atTime(b.date, b.time)) + "</strong> · " + esc(guests(b.partySize)) + "</p>" +
      "<p>" + esc(t("lbl.name")) + " " + esc(b.name) + "</p>" +
      (b.notes ? "<p>" + esc(t("lbl.notes")) + " " + esc(b.notes) + "</p>" : "") +
      "<p>" + esc(t("lbl.status")) + ' <span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></p>" +
      (cancelled ? "" : '<button type="button" class="btn danger" id="cancel-btn">' + esc(t("btn.cancelBooking")) + "</button>") +
      "</div>";
    if (!cancelled) {
      $("cancel-btn").addEventListener("click", async () => {
        if (!confirm(t("confirmCancel"))) return;
        try {
          await TB.store.cancel(ref, email);
        } catch (err) {
          alert(t("msg.network"));
          return;
        }
        lookup();
        renderSlots();
      });
    }
  }

  init();
})();
