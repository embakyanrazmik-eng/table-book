// Sign-in page for guests (email link) and staff (password, or PIN in local mode),
// plus finding a booking by code without signing in.
(function () {
  const { $, esc, formatDate, guests, statusLabel } = TB.ui;
  const { t } = TB.i18n;
  const cfg = TB.config;

  const local = TB.store.mode === "local";
  // "link" for guests, "password" for staff.
  let mode = "link";
  // Kept so it can be redrawn when the language changes.
  let msg = null;

  async function init() {
    $("brand").textContent = cfg.restaurantName;
    document.title = t("login.title") + " · " + cfg.restaurantName;

    // Already signed in, or just back from the emailed link: go straight to the right page.
    const r = await TB.auth.role();
    if (r) {
      location.replace(TB.auth.home(r));
      return;
    }

    $("login-form").addEventListener("submit", submit);
    $("mode-toggle").addEventListener("click", () => setMode(mode === "link" ? "password" : "link"));
    $("lookup-form").addEventListener("submit", lookup);
    TB.i18n.onChange(() => {
      document.title = t("login.title") + " · " + cfg.restaurantName;
      if (msg) $("login-msg").textContent = t(msg.key, msg.params);
      if ($("lookup-result").innerHTML) lookup();
    });
    setMode("link");
  }

  function setMode(m) {
    mode = m;
    const staff = m === "password";
    setMsg(null);
    $("password-row").classList.toggle("hidden", !staff);
    $("login-password").required = staff;
    // Local mode has no staff accounts, just the PIN from config.js.
    const hideEmail = staff && local;
    $("email-label").classList.toggle("hidden", hideEmail);
    $("login-email").required = !hideEmail;
    $("password-label").dataset.i18n = local ? "f.pin" : "f.password";
    $("login-intro").dataset.i18n = !staff ? "acc.intro" : local ? "login.staffIntroPin" : "login.staffIntro";
    $("login-submit").dataset.i18n = staff ? "btn.signIn" : "acc.sendLink";
    $("mode-toggle").dataset.i18n = staff ? "login.linkToggle" : local ? "login.staffTogglePin" : "login.staffToggle";
    TB.i18n.apply();
  }

  function setMsg(cls, key, params) {
    msg = key ? { key, params } : null;
    $("login-msg").className = cls || "";
    $("login-msg").textContent = key ? t(key, params) : "";
  }

  async function submit(e) {
    e.preventDefault();
    const btn = $("login-submit");
    btn.disabled = true;
    setMsg(null);
    try {
      if (mode === "password") await staffSignIn();
      else await sendLink();
    } finally {
      btn.disabled = false;
    }
  }

  async function staffSignIn() {
    let ok = false;
    let key = local ? "login.wrongPin" : "login.wrongPassword";
    try {
      ok = await TB.store.signIn($("login-email").value.trim(), $("login-password").value);
    } catch (err) {
      key = "msg.network";
    }
    if (ok) {
      location.href = "admin.html";
    } else {
      setMsg("error", key);
    }
  }

  async function sendLink() {
    const email = $("login-email").value.trim();
    try {
      const { instant } = await TB.store.sendSignInLink(email);
      if (instant) {
        location.href = "account.html";
      } else {
        setMsg("notice", "acc.linkSent", { email });
      }
    } catch (err) {
      console.error(err);
      setMsg("error", "acc.sendFailed");
    }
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
      "<p><strong>" + esc(t("atTime", { date: formatDate(b.date), time: b.time })) + "</strong> · " + esc(guests(b.partySize)) + "</p>" +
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
      });
    }
  }

  init();
})();
