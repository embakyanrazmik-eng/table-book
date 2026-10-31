// Sign-in page for everyone: email + password (staff and guests), an emailed link
// for guests without a password, and sign-up for new guests.
(function () {
  const { $ } = TB.ui;
  const { t } = TB.i18n;
  const cfg = TB.config;

  // "signin" or "signup".
  let mode = "signin";
  // Kept so it can be redrawn when the language changes.
  let msg = null;

  async function init() {
    $("brand").textContent = cfg.restaurantName;

    // Opened from an emailed sign-in or sign-up link: use it up and go on signed in.
    let linkError = null;
    const token = new URLSearchParams(location.search).get("token");
    if (token) {
      history.replaceState(null, "", location.pathname);
      try {
        const r = await TB.store.useEmailLink(token);
        if (r) {
          location.replace(TB.auth.home(r));
          return;
        }
        linkError = "login.linkExpired";
      } catch (err) {
        console.error(err);
        linkError = "msg.network";
      }
    }

    // Already signed in: go straight to the right page.
    const r = await TB.auth.role();
    if (r) {
      location.replace(TB.auth.home(r));
      return;
    }

    $("login-form").addEventListener("submit", submit);
    $("send-link").addEventListener("click", sendLink);
    $("mode-toggle").addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));
    TB.i18n.onChange(() => {
      drawTitle();
      if (msg) $("login-msg").textContent = t(msg.key, msg.params);
    });
    setMode("signin");
    if (linkError) setMsg("error", linkError);
  }

  function drawTitle() {
    document.title = t(mode === "signup" ? "login.signupTitle" : "login.title") + " · " + cfg.restaurantName;
  }

  function setMode(m) {
    mode = m;
    const signup = m === "signup";
    setMsg(null);
    $("login-heading").dataset.i18n = signup ? "login.signupTitle" : "login.title";
    $("login-intro").dataset.i18n = signup ? "login.signupIntro" : "login.intro";
    $("login-submit").dataset.i18n = signup ? "login.create" : "btn.signIn";
    $("mode-toggle").dataset.i18n = signup ? "login.toSignin" : "login.toSignup";
    $("login-password").autocomplete = signup ? "new-password" : "current-password";
    // New passwords need at least 6 characters; existing ones are checked by the server.
    $("login-password").minLength = signup ? 6 : 0;
    $("link-row").classList.toggle("hidden", signup);
    TB.i18n.apply();
    drawTitle();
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
      if (mode === "signup") await signUp();
      else await signIn();
    } finally {
      btn.disabled = false;
    }
  }

  async function signIn() {
    let r;
    try {
      r = await TB.store.passwordSignIn($("login-email").value, $("login-password").value);
    } catch (err) {
      console.error(err);
      setMsg("error", err.status === 429 ? "msg.tooMany" : "msg.network");
      return;
    }
    if (r) location.href = TB.auth.home(r);
    else setMsg("error", "login.wrong");
  }

  async function signUp() {
    const email = $("login-email").value.trim();
    const password = $("login-password").value;
    if (password.length < 6) {
      setMsg("error", "pw.short");
      return;
    }
    let res;
    try {
      res = await TB.store.signUp(email, password);
    } catch (err) {
      console.error(err);
      setMsg("error", err.status === 429 ? "msg.tooMany" : "msg.network");
      return;
    }
    if (res.exists) setMsg("error", "login.exists");
    else setMsg("notice", "login.confirmSent", { email });
  }

  // Guests without a password: only the email field is needed.
  async function sendLink() {
    const field = $("login-email");
    if (!field.reportValidity()) return;
    const email = field.value.trim();
    const btn = $("send-link");
    btn.disabled = true;
    setMsg(null);
    try {
      await TB.store.sendSignInLink(email);
      setMsg("notice", "acc.linkSent", { email });
    } catch (err) {
      console.error(err);
      setMsg("error", err.status === 429 ? "msg.tooMany" : "acc.sendFailed");
    } finally {
      btn.disabled = false;
    }
  }

  init();
})();
