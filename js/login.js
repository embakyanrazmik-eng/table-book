// Sign-in page for guests (email link) and staff (password, or PIN in local mode).
(function () {
  const { $ } = TB.ui;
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
    TB.i18n.onChange(() => {
      document.title = t("login.title") + " · " + cfg.restaurantName;
      if (msg) $("login-msg").textContent = t(msg.key, msg.params);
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

  init();
})();
