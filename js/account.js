// Client page: sign in by email link to see and cancel own bookings, or find one by code.
(function () {
  const { $, esc, formatDate, guests, statusLabel } = TB.ui;
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  // Kept so it can be redrawn when the language changes.
  let signinMsg = null;

  function init() {
    $("brand").textContent = cfg.restaurantName;

    $("lookup-form").addEventListener("submit", lookup);
    $("signin-form").addEventListener("submit", sendSignInLink);
    $("guest-signout").addEventListener("click", async () => {
      await TB.store.guestSignOut();
      renderAccount();
    });

    TB.i18n.onChange(redrawTexts);
    drawStaticTexts();
    renderAccount();
  }

  function drawStaticTexts() {
    document.title = t("nav.myBookings") + " · " + cfg.restaurantName;
  }

  function redrawTexts() {
    drawStaticTexts();
    if (signinMsg) $("signin-msg").textContent = t(signinMsg.key, signinMsg.params);
    renderAccount();
    if ($("lookup-result").innerHTML) lookup();
  }

  function atTime(date, time) {
    return t("atTime", { date: formatDate(date), time });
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
        renderAccount();
      });
    }
  }

  init();
})();
