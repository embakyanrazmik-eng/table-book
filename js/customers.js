// Customers (staff only): the guest database. Staff look people up, keep their details and notes,
// and get in touch by phone, SMS, WhatsApp, Viber, Telegram or email.
(function () {
  const { $, esc, restaurantName, statusLabel } = TB.ui;
  const { t } = TB.i18n;
  const cfg = TB.config;

  const PREFS = ["phone", "sms", "whatsapp", "viber", "telegram", "email"];

  let list = [];
  // The record open in the dialog, or null for a new one.
  let editing = null;
  // Kept so messages can be redrawn when the language changes.
  let loginMsg = null;
  let formMsg = null;

  function setTitle() {
    document.title = t("cust.title") + " · " + cfg.restaurantName;
  }

  async function init() {
    $("brand").textContent = cfg.restaurantName;
    setTitle();
    drawPrefOptions();
    TB.i18n.onChange(() => {
      setTitle();
      drawPrefOptions();
      if (loginMsg) $("cust-login-msg").textContent = t(loginMsg);
      if (formMsg) $("cust-form-msg").textContent = t(formMsg);
      render();
      if ($("cust-dialog").open) drawDialogExtras();
    });
    $("cust-q").addEventListener("input", render);
    $("cust-sort").addEventListener("change", render);
    $("cust-login-form").addEventListener("submit", signIn);
    $("cust-add").addEventListener("click", () => openDialog(null));
    $("cust-rows").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-edit]");
      if (btn) openDialog(list.find((c) => c.id === Number(btn.dataset.edit)));
    });
    $("cust-form").addEventListener("submit", save);
    $("cust-close").addEventListener("click", closeDialog);
    $("cust-cancel").addEventListener("click", closeDialog);
    $("cust-delete").addEventListener("click", remove);
    $("cust-contacted-btn").addEventListener("click", markContacted);
    if ((await TB.auth.role()) === "staff") open();
    else {
      $("cust-login").classList.remove("hidden");
      $("cust-email").focus();
    }
  }

  // ---------- Sign-in ----------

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
    await load();
  }

  async function load() {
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

  // ---------- Contact links ----------

  // Phone in international digits for messenger links: "091 23 45 67" (Armenia) → "37491234567".
  function intl(phone) {
    const raw = String(phone || "").trim();
    let d = raw.replace(/[^0-9]/g, "");
    if (!d) return "";
    if (raw.startsWith("+")) return d;
    if (d.startsWith("00")) return d.slice(2);
    if (d.startsWith("0")) return "374" + d.slice(1);
    return d;
  }

  // Link for one way of getting in touch, or null if the customer has no phone/email for it.
  function contactLink(pref, c) {
    const n = intl(c.phone);
    switch (pref) {
      case "phone": return n && "tel:+" + n;
      case "sms": return n && "sms:+" + n;
      case "whatsapp": return n && "https://wa.me/" + n;
      case "viber": return n && "viber://chat?number=%2B" + n;
      case "telegram": return n && "https://t.me/+" + n;
      case "email": return c.email && "mailto:" + c.email;
    }
    return null;
  }

  function linkHtml(pref, c, cls) {
    const href = contactLink(pref, c);
    if (!href) return "";
    const external = href.startsWith("https:") ? ' target="_blank" rel="noopener"' : "";
    return '<a class="' + cls + '" href="' + esc(href) + '"' + external + ">" + esc(t("pref." + pref)) + "</a>";
  }

  function drawPrefOptions() {
    const sel = $("c-pref");
    const v = sel.value;
    sel.innerHTML = '<option value="">' + esc(t("pref.none")) + "</option>" +
      PREFS.map((p) => '<option value="' + p + '">' + esc(t("pref." + p)) + "</option>").join("");
    sel.value = v;
  }

  // ---------- List ----------

  function shortDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.slice(0, 10).split("-");
    return d + "." + m + "." + y;
  }

  // Matches name, email, phone or notes; digits in the query are compared without spaces or dashes.
  function matches(c, q) {
    if (!q) return true;
    const digits = q.replace(/[^0-9]/g, "");
    return (c.name + " " + c.email + " " + c.notes).toLowerCase().includes(q) ||
      (digits.length > 2 && c.phone.replace(/[^0-9]/g, "").includes(digits));
  }

  const SORTS = {
    recent: (a, b) => (b.lastDate || b.createdAt).localeCompare(a.lastDate || a.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    visits: (a, b) => b.bookings - a.bookings || a.name.localeCompare(b.name),
    // Never contacted first, then the longest ago.
    contacted: (a, b) => (a.lastContacted || "").localeCompare(b.lastContacted || "") || a.name.localeCompare(b.name),
  };

  // True when the birthday falls within the next 7 days.
  function birthdaySoon(bd) {
    if (!bd) return false;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const [, m, d] = bd.split("-").map(Number);
    let next = new Date(now.getFullYear(), m - 1, d);
    if (next < now) next = new Date(now.getFullYear() + 1, m - 1, d);
    return (next - now) / 86400000 <= 7;
  }

  function render() {
    if ($("cust-page").classList.contains("hidden")) return;
    const q = $("cust-q").value.trim().toLowerCase();
    const shown = list.filter((c) => matches(c, q)).sort(SORTS[$("cust-sort").value] || SORTS.recent);
    $("cust-count").textContent = t("cust.count", { n: shown.length, total: list.length });
    $("cust-rows").innerHTML = shown.map((c) => {
      const extra = [];
      if (c.cancelled) extra.push(t("cust.cancelled", { n: c.cancelled }));
      if (c.waitlist) extra.push(t("cust.waitlist", { n: c.waitlist }));
      const contact = [
        c.phone ? '<a href="tel:+' + esc(intl(c.phone)) + '">' + esc(c.phone) + "</a>" : "",
        c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "",
      ].filter(Boolean).join("<br>");
      const pref = c.contactPref ? linkHtml(c.contactPref, c, "badge contacted") : '<span class="muted">—</span>';
      return "<tr>" +
        '<td><button type="button" class="link-btn" data-edit="' + c.id + '"><strong>' + esc(c.name) + "</strong></button>" +
          (birthdaySoon(c.birthday) ? ' <span class="badge waiting" title="' + esc(shortDate(c.birthday)) + '">🎂 ' + esc(t("cust.bdaySoon")) + "</span>" : "") +
          (c.notes ? '<div class="muted small cust-note">' + esc(c.notes) + "</div>" : "") + "</td>" +
        '<td class="small">' + contact + "</td>" +
        "<td>" + pref + "</td>" +
        "<td>" + c.bookings + (extra.length ? '<div class="muted small">' + esc(extra.join(", ")) + "</div>" : "") + "</td>" +
        '<td class="nowrap">' + (c.lastDate ? esc(shortDate(c.lastDate)) : '<span class="muted">—</span>') + "</td>" +
        '<td class="nowrap">' + (c.lastContacted ? esc(shortDate(c.lastContacted)) : '<span class="muted">' + esc(t("cust.never")) + "</span>") + "</td>" +
        '<td><button type="button" class="btn ghost small" data-edit="' + c.id + '">' + esc(t("cust.open")) + "</button></td>" +
        "</tr>";
    }).join("");
    const empty = $("cust-empty");
    empty.textContent = list.length ? t("cust.noMatch") : t("cust.empty");
    empty.classList.toggle("hidden", shown.length > 0);
  }

  // ---------- Dialog ----------

  function setFormMsg(key) {
    formMsg = key;
    $("cust-form-msg").textContent = key ? t(key) : "";
  }

  function openDialog(c) {
    editing = c || null;
    setFormMsg(null);
    $("c-name").value = c ? c.name : "";
    $("c-phone").value = c ? c.phone : "";
    $("c-email").value = c ? c.email : "";
    $("c-pref").value = c ? c.contactPref : "";
    $("c-lang").value = c ? c.lang : TB.i18n.lang;
    $("c-birthday").value = c ? c.birthday : "";
    $("c-notes").value = c ? c.notes : "";
    $("cust-delete").classList.toggle("hidden", !c);
    drawDialogExtras();
    $("cust-dialog").showModal();
    $("c-name").focus();
  }

  // Title, contact buttons, "last contacted" and history: everything that depends on the saved record.
  function drawDialogExtras() {
    const c = editing;
    $("cust-dialog-title").textContent = c ? c.name : t("cust.addTitle");
    const bar = $("cust-contact-bar");
    if (c) {
      // The preferred way first, highlighted.
      const order = c.contactPref ? [c.contactPref, ...PREFS.filter((p) => p !== c.contactPref)] : PREFS;
      bar.innerHTML = order.map((p) => linkHtml(p, c, "btn small " + (p === c.contactPref ? "" : "ghost"))).join("");
    }
    bar.classList.toggle("hidden", !c || !bar.innerHTML);
    $("cust-contacted-row").classList.toggle("hidden", !c);
    if (c) {
      $("cust-contacted-text").textContent = c.lastContacted
        ? t("cust.lastContactedOn", { date: shortDate(c.lastContacted) })
        : t("cust.neverContacted");
    }
    const hist = c ? c.history : [];
    $("cust-history-box").classList.toggle("hidden", !hist.length);
    $("cust-history").innerHTML = hist.map((h) =>
      "<tr>" +
        '<td class="nowrap">' + esc(shortDate(h.date)) + (h.time ? " " + esc(h.time) : "") + "</td>" +
        '<td class="small">' + esc(restaurantName(h.restaurantId)) + "</td>" +
        "<td>" + esc(TB.ui.guests(h.partySize)) + "</td>" +
        '<td><span class="badge ' + esc(h.status) + '">' + esc(h.kind === "waitlist" ? t("cust.wlEntry") : statusLabel(h.status)) + "</span></td>" +
      "</tr>").join("");
  }

  function closeDialog() {
    $("cust-dialog").close();
    editing = null;
  }

  function fields() {
    return {
      name: $("c-name").value,
      phone: $("c-phone").value,
      email: $("c-email").value,
      contactPref: $("c-pref").value,
      lang: $("c-lang").value,
      birthday: $("c-birthday").value,
      notes: $("c-notes").value,
    };
  }

  // Replaces or adds the record in the list after the server saved it.
  function put(saved) {
    const i = list.findIndex((c) => c.id === saved.id);
    if (i >= 0) list[i] = saved;
    else list.unshift(saved);
  }

  async function save(e) {
    e.preventDefault();
    const f = fields();
    if (!f.phone.trim() && !f.email.trim()) return setFormMsg("cust.needContact");
    const btn = $("cust-save");
    btn.disabled = true;
    setFormMsg(null);
    try {
      put(await TB.store.saveCustomer(editing && editing.id, f));
      closeDialog();
      render();
    } catch (err) {
      console.error(err);
      setFormMsg(
        err.code === "customer_exists" ? "cust.exists" :
        err.code === "email" ? "cust.badEmail" :
        err.code === "phone" ? "cust.badPhone" :
        err.status === 400 ? "cust.badInput" : "msg.network");
    } finally {
      btn.disabled = false;
    }
  }

  async function markContacted() {
    if (!editing) return;
    try {
      editing = await TB.store.markContacted(editing.id);
      put(editing);
      drawDialogExtras();
      render();
    } catch (err) {
      console.error(err);
      setFormMsg("msg.network");
    }
  }

  async function remove() {
    if (!editing || !confirm(t("cust.confirmDelete", { name: editing.name }))) return;
    try {
      await TB.store.deleteCustomer(editing.id);
      list = list.filter((c) => c.id !== editing.id);
      closeDialog();
      render();
    } catch (err) {
      console.error(err);
      setFormMsg("msg.network");
    }
  }

  init();
})();
