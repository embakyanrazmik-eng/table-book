// Customers (staff only): every guest's name, phone and email, to get in touch with them.
(function () {
  const { $, esc, restaurantName } = TB.ui;
  const { t } = TB.i18n;
  const cfg = TB.config;

  let list = [];
  // Kept so the sign-in message can be redrawn when the language changes.
  let loginMsg = null;

  function setTitle() {
    document.title = t("cust.title") + " · " + cfg.restaurantName;
  }

  async function init() {
    $("brand").textContent = cfg.restaurantName;
    setTitle();
    TB.i18n.onChange(() => {
      setTitle();
      if (loginMsg) $("cust-login-msg").textContent = t(loginMsg);
      render();
    });
    $("cust-q").addEventListener("input", render);
    $("cust-login-form").addEventListener("submit", signIn);
    if ((await TB.auth.role()) === "staff") open();
    else {
      $("cust-login").classList.remove("hidden");
      $("cust-email").focus();
    }
  }

  function setLoginMsg(key) {
    loginMsg = key;
    $("cust-login-msg").className = key ? "error" : "";
    $("cust-login-msg").textContent = key ? t(key) : "";
  }

  // Only staff accounts get in. A guest's correct password is not enough: they are signed
  // straight back out, so a guest session never stays behind on this page.
  async function signIn(e) {
    e.preventDefault();
    const btn = $("cust-login-submit");
    btn.disabled = true;
    setLoginMsg(null);
    try {
      const r = await TB.store.passwordSignIn($("cust-email").value, $("cust-password").value);
      if (r === "staff") {
        $("cust-login").classList.add("hidden");
        $("cust-login-form").reset();
        TB.auth.drawNav();
        open();
        return;
      }
      if (r === "guest") {
        await TB.store.signOut();
        setLoginMsg("cust.notStaff");
      } else {
        setLoginMsg("login.wrong");
      }
    } catch (err) {
      console.error(err);
      setLoginMsg(err.status === 429 ? "msg.tooMany" : "msg.network");
    } finally {
      btn.disabled = false;
    }
  }

  async function open() {
    $("cust-page").classList.remove("hidden");
    try {
      list = await TB.store.customers();
    } catch (err) {
      console.error(err);
      $("cust-empty").textContent = t("cust.error");
      $("cust-empty").classList.remove("hidden");
      return;
    }
    render();
  }

  // Matches name, email or phone; digits in the query are compared without spaces or dashes.
  function matches(c, q) {
    if (!q) return true;
    const digits = q.replace(/[^0-9]/g, "");
    return (c.name + " " + c.email).toLowerCase().includes(q) ||
      (digits.length > 0 && c.phone.replace(/[^0-9]/g, "").includes(digits));
  }

  function shortDate(iso) {
    const [y, m, d] = iso.split("-");
    return d + "." + m + "." + y;
  }

  function render() {
    const q = $("cust-q").value.trim().toLowerCase();
    const shown = list.filter((c) => matches(c, q));
    $("cust-count").textContent = t("cust.count", { n: shown.length, total: list.length });
    $("cust-rows").innerHTML = shown.map((c) => {
      const extra = [];
      if (c.cancelled) extra.push(t("cust.cancelled", { n: c.cancelled }));
      if (c.waitlist) extra.push(t("cust.waitlist", { n: c.waitlist }));
      return "<tr>" +
        "<td><strong>" + esc(c.name) + "</strong></td>" +
        '<td class="nowrap"><a href="tel:' + esc(c.phone.replace(/[^0-9+]/g, "")) + '">' + esc(c.phone) + "</a></td>" +
        "<td>" + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : '<span class="muted">—</span>') + "</td>" +
        "<td>" + c.bookings + (extra.length ? '<div class="muted small">' + esc(extra.join(", ")) + "</div>" : "") + "</td>" +
        '<td class="nowrap">' + esc(shortDate(c.lastDate)) + "</td>" +
        '<td class="small">' + c.restaurants.map((id) => esc(restaurantName(id))).join("<br>") + "</td>" +
        "</tr>";
    }).join("");
    const empty = $("cust-empty");
    empty.textContent = list.length ? t("cust.noMatch") : t("cust.empty");
    empty.classList.toggle("hidden", shown.length > 0);
  }

  init();
})();
