// Guest booking page.
(function () {
  const { $, esc, formatDate, guests, statusLabel } = TB.ui;
  const av = TB.availability;
  const cfg = TB.config;

  const NETWORK_ERROR = "Կապի սխալ։ Ստուգեք ինտերնետը և նորից փորձեք։";
  const SLOT_TAKEN = "Ցավոք, այդ ժամն արդեն զբաղված է։ Խնդրում ենք ընտրել այլ ժամ։";

  let selectedTime = null;
  // Slots from the last render, used to offer waitlist times.
  let lastSlots = [];

  function init() {
    $("brand").textContent = cfg.restaurantName;
    document.title = "Սեղանի ամրագրում · " + cfg.restaurantName;

    const today = new Date();
    const max = new Date();
    max.setDate(today.getDate() + cfg.maxDaysAhead);
    $("date").min = av.isoDate(today);
    $("date").max = av.isoDate(max);
    $("date").value = av.isoDate(today);

    for (let n = 1; n <= cfg.maxPartySize; n++) {
      $("party").add(new Option(guests(n), n, false, n === 2));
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

    renderSlots();
    renderAccount();
  }

  async function sendSignInLink(e) {
    e.preventDefault();
    const email = $("signin-email").value.trim();
    const btn = $("signin-form").querySelector("button");
    btn.disabled = true;
    $("signin-msg").className = "";
    try {
      const { instant } = await TB.store.sendSignInLink(email);
      if (instant) {
        renderAccount();
      } else {
        $("signin-msg").className = "notice";
        $("signin-msg").textContent = "Մուտքի հղումն ուղարկվեց " + email + " հասցեին։ Բացեք նամակը և սեղմեք հղման վրա։";
      }
    } catch (err) {
      console.error(err);
      $("signin-msg").className = "error";
      $("signin-msg").textContent = "Չհաջողվեց ուղարկել նամակը։ Ստուգեք էլ. փոստը կամ փորձեք մի քանի րոպե հետո։";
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
      box.innerHTML = '<p class="error">' + esc(NETWORK_ERROR) + "</p>";
      return;
    }
    if (list.length === 0) {
      box.innerHTML = '<p class="muted">Այս էլ. փոստով ամրագրումներ դեռ չկան։</p>';
      return;
    }

    const today = av.isoDate(new Date());
    const key = (b) => b.date + " " + b.time;
    const isUpcoming = (b) => b.date >= today && b.status !== "cancelled";
    const upcoming = list.filter(isUpcoming).sort((a, b) => key(a).localeCompare(key(b)));
    const past = list.filter((b) => !isUpcoming(b)).sort((a, b) => key(b).localeCompare(key(a)));

    const item = (b) =>
      '<div class="booking-box">' +
      "<p><strong>" + esc(formatDate(b.date)) + ", ժամը " + esc(b.time) + "</strong> · " + guests(b.partySize) + "</p>" +
      '<p class="small muted">Կոդ՝ <span class="mono">' + esc(b.ref) + "</span>" + (b.notes ? " · " + esc(b.notes) : "") + "</p>" +
      '<p><span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></p>" +
      (b.status === "confirmed" && b.date >= today
        ? '<button type="button" class="btn danger small" data-cancel="' + esc(b.ref) + '">Չեղարկել</button>'
        : "") +
      "</div>";

    box.innerHTML =
      (upcoming.length ? '<h3 class="step-title">Առաջիկա</h3>' + upcoming.map(item).join("") : "") +
      (past.length ? '<h3 class="step-title">Անցած և չեղարկված</h3>' + past.map(item).join("") : "");

    box.querySelectorAll("button[data-cancel]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("Չեղարկե՞լ այս ամրագրումը։")) return;
        btn.disabled = true;
        try {
          await TB.store.cancel(btn.dataset.cancel, email);
        } catch (err) {
          alert(NETWORK_ERROR);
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
    selectedTime = null;
    lastSlots = [];
    $("waitlist-cta").classList.add("hidden");

    if (!date || date < $("date").min || date > $("date").max) {
      $("slots-msg").textContent = "Խնդրում ենք ընտրել ամսաթիվ առաջիկա " + cfg.maxDaysAhead + " օրվա ընթացքում։";
      return;
    }
    if (av.startTimes(date).length === 0) {
      $("slots-msg").textContent = formatDate(date) + "՝ մենք փակ ենք։ Խնդրում ենք ընտրել այլ օր։";
      return;
    }

    $("slots-msg").textContent = "Բեռնվում է...";
    let held;
    try {
      held = await TB.store.taken(date);
    } catch (err) {
      if (id === renderId) $("slots-msg").textContent = NETWORK_ERROR;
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
      $("slots-msg").textContent = "Այսօր ազատ ժամեր այլևս չկան։ Խնդրում ենք ընտրել այլ օր։";
    } else {
      $("slots-msg").textContent = "Ցավոք, այս օրը " + guests(partySize()) + "ի համար ազատ սեղան չկա։";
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
    $("summary").textContent = formatDate($("date").value) + ", ժամը " + time + " · " + guests(partySize());
    $("slots-area").classList.add("hidden");
    $("search-form").classList.add("hidden");
    $("details-form").classList.remove("hidden");
    $("name").focus();
  }

  function openWaitlist() {
    const select = $("wl-time");
    select.innerHTML = "";
    select.add(new Option("Ցանկացած ժամ", ""));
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
      alert(NETWORK_ERROR);
      return;
    } finally {
      submit.disabled = false;
    }
    $("waitlist-form").reset();
    $("waitlist-form").classList.add("hidden");
    $("waitlist-done-text").textContent =
      formatDate(entry.date) + ", " + (entry.time ? "ժամը " + entry.time : "ցանկացած ժամ") + " · " + guests(entry.partySize) +
      "։ Երբ սեղան ազատվի, կզանգահարենք " + entry.phone + " համարով։";
    $("waitlist-done").classList.remove("hidden");
  }

  function showSlots() {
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
    };

    let booking;
    try {
      // Fetch fresh availability in case the slot was taken since the list was drawn.
      const table = av.findTable(selectedTime, size, await TB.store.taken(date));
      if (!table) throw new TB.store.SlotTakenError();
      booking = await TB.store.create({ ...details, tableId: table.id });
    } catch (err) {
      if (err instanceof TB.store.SlotTakenError) {
        alert(SLOT_TAKEN);
        showSlots();
        renderSlots();
      } else {
        console.error(err);
        alert(NETWORK_ERROR);
      }
      return;
    }

    $("details-form").reset();
    $("details-form").classList.add("hidden");
    $("confirm-text").textContent =
      "Շնորհակալություն, " + booking.name + "։ Սպասում ենք ձեզ " + formatDate(booking.date) +
      ", ժամը " + booking.time + "-ին (" + guests(booking.partySize) + ")։";
    $("confirm-ref").textContent = booking.ref;
    const emailed = cfg.confirmationEmails && TB.store.mode === "supabase";
    $("confirm-email").classList.toggle("hidden", !emailed);
    $("confirm-email").textContent = emailed
      ? "Կոդը և մանրամասներն ուղարկել ենք " + booking.email + " հասցեին։ Այցից մեկ օր առաջ կստանաք հիշեցում։"
      : "";
    $("confirmation").classList.remove("hidden");
    renderAccount();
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
      out.innerHTML = '<p class="error">' + esc(NETWORK_ERROR) + "</p>";
      return;
    }
    if (!b) {
      out.innerHTML = '<p class="error">Այս կոդով և էլ. փոստով ամրագրում չի գտնվել։</p>';
      return;
    }
    const cancelled = b.status === "cancelled";
    out.innerHTML =
      '<div class="booking-box">' +
      "<p><strong>" + esc(formatDate(b.date)) + ", ժամը " + esc(b.time) + "</strong> · " + guests(b.partySize) + "</p>" +
      "<p>Անուն՝ " + esc(b.name) + "</p>" +
      (b.notes ? "<p>Նշումներ՝ " + esc(b.notes) + "</p>" : "") +
      '<p>Կարգավիճակ՝ <span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></p>" +
      (cancelled ? "" : '<button type="button" class="btn danger" id="cancel-btn">Չեղարկել ամրագրումը</button>') +
      "</div>";
    if (!cancelled) {
      $("cancel-btn").addEventListener("click", async () => {
        if (!confirm("Չեղարկե՞լ այս ամրագրումը։")) return;
        try {
          await TB.store.cancel(ref, email);
        } catch (err) {
          alert(NETWORK_ERROR);
          return;
        }
        lookup();
        renderSlots();
      });
    }
  }

  init();
})();
