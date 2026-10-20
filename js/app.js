// Guest booking page.
(function () {
  const { $, esc, formatDate, guests } = TB.ui;
  const av = TB.availability;
  const cfg = TB.config;

  let selectedTime = null;

  function init() {
    $("brand").textContent = cfg.restaurantName;
    document.title = "Book a Table · " + cfg.restaurantName;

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

    renderSlots();
  }

  function partySize() {
    return Number($("party").value);
  }

  function renderSlots() {
    const date = $("date").value;
    const box = $("slots");
    box.innerHTML = "";
    selectedTime = null;

    if (!date || date < $("date").min || date > $("date").max) {
      $("slots-msg").textContent = "Please choose a date within the next " + cfg.maxDaysAhead + " days.";
      return;
    }

    const slots = av.slots(date, partySize());
    if (slots.length === 0) {
      $("slots-msg").textContent = "We're closed on " + formatDate(date) + ". Please pick another day.";
      return;
    }
    const open = slots.filter((s) => s.available).length;
    if (open) {
      $("slots-msg").textContent = formatDate(date) + " · " + guests(partySize());
    } else if (slots.every((s) => s.past)) {
      $("slots-msg").textContent = "There are no more times left today. Please pick another day.";
    } else {
      $("slots-msg").textContent = "Sorry, we're fully booked for " + guests(partySize()) + " on " + formatDate(date) + ".";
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
    $("summary").textContent = formatDate($("date").value) + " at " + time + " · " + guests(partySize());
    $("slots-area").classList.add("hidden");
    $("search-form").classList.add("hidden");
    $("details-form").classList.remove("hidden");
    $("name").focus();
  }

  function showSlots() {
    $("details-form").classList.add("hidden");
    $("confirmation").classList.add("hidden");
    $("slots-area").classList.remove("hidden");
    $("search-form").classList.remove("hidden");
  }

  function submitBooking(e) {
    e.preventDefault();
    const date = $("date").value;
    const size = partySize();
    // Check again in case the slot was taken since the list was drawn.
    const table = av.findTable(date, selectedTime, size);
    if (!table) {
      alert("Sorry, that time has just been taken. Please pick another.");
      showSlots();
      renderSlots();
      return;
    }
    const booking = TB.store.add({
      date,
      time: selectedTime,
      partySize: size,
      tableId: table.id,
      name: $("name").value.trim(),
      phone: $("phone").value.trim(),
      email: $("email").value.trim().toLowerCase(),
      notes: $("notes").value.trim(),
    });

    $("details-form").reset();
    $("details-form").classList.add("hidden");
    $("confirm-text").textContent =
      "Thanks " + booking.name + ", we'll see you on " + formatDate(booking.date) +
      " at " + booking.time + " for " + guests(booking.partySize) + ".";
    $("confirm-ref").textContent = booking.ref;
    $("confirmation").classList.remove("hidden");
  }

  function lookup(e) {
    e.preventDefault();
    const out = $("lookup-result");
    const b = TB.store.get($("lookup-ref").value.trim());
    if (!b || b.email !== $("lookup-email").value.trim().toLowerCase()) {
      out.innerHTML = '<p class="error">No booking found with that reference and email.</p>';
      return;
    }
    const cancelled = b.status === "cancelled";
    out.innerHTML =
      '<div class="booking-box">' +
      "<p><strong>" + esc(formatDate(b.date)) + " at " + esc(b.time) + "</strong> · " + guests(b.partySize) + "</p>" +
      "<p>Name: " + esc(b.name) + "</p>" +
      (b.notes ? "<p>Notes: " + esc(b.notes) + "</p>" : "") +
      '<p>Status: <span class="badge ' + esc(b.status) + '">' + esc(b.status) + "</span></p>" +
      (cancelled ? "" : '<button type="button" class="btn danger" id="cancel-btn">Cancel booking</button>') +
      "</div>";
    if (!cancelled) {
      $("cancel-btn").addEventListener("click", () => {
        if (!confirm("Cancel this booking?")) return;
        TB.store.update(b.ref, { status: "cancelled" });
        lookup(e);
        renderSlots();
      });
    }
  }

  init();
})();
