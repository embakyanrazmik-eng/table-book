// Client page: a signed-in guest sees and cancels their own bookings.
(function () {
  const { $, esc, formatDate, guests, statusLabel } = TB.ui;
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  function init() {
    $("brand").textContent = cfg.restaurantName;
    TB.i18n.onChange(redrawTexts);
    drawStaticTexts();
    renderAccount();
  }

  function drawStaticTexts() {
    document.title = t("nav.myBookings") + " · " + cfg.restaurantName;
  }

  function redrawTexts() {
    drawStaticTexts();
    renderAccount();
  }

  function atTime(date, time) {
    return t("atTime", { date: formatDate(date), time });
  }

  async function renderAccount() {
    let email;
    try {
      email = await TB.store.guestEmail();
    } catch (err) {
      email = null;
    }
    // Signing in happens on the shared sign-in page.
    if (!email) {
      location.replace("login.html");
      return;
    }

    $("guest-email").textContent = email;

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
      });
    });
  }


  init();
})();
