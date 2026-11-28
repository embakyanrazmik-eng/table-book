// Contact page: a message form, the general phone and email, and every restaurant and branch
// with its address and phone.
(function () {
  const { $, esc, local, cityName, cuisineName, restaurantName } = TB.ui;
  const { t } = TB.i18n;
  const av = TB.availability;
  const cfg = TB.config;

  // Kept so it can be redrawn when the language changes.
  let msg = null;

  function init() {
    $("brand").textContent = cfg.restaurantName;
    const c = cfg.contact || {};
    $("c-main-phone").textContent = c.phone || "";
    $("c-main-phone").href = "tel:" + (c.phone || "").replace(/[^0-9+]/g, "");
    $("c-main-email").textContent = c.email || "";
    $("c-main-email").href = "mailto:" + (c.email || "");
    $("contact-direct").classList.toggle("hidden", !c.phone && !c.email);

    $("contact-form").addEventListener("submit", send);
    TB.i18n.onChange(draw);
    draw();
    prefill();
  }

  function draw() {
    document.title = t("contact.title") + " · " + cfg.restaurantName;
    drawRestaurantSelect();
    drawVenues();
    if (msg) $("contact-msg").textContent = t(msg.key);
  }

  function drawRestaurantSelect() {
    const select = $("c-restaurant");
    const chosen = select.value;
    select.innerHTML = "";
    select.add(new Option(t("contact.anyRestaurant"), ""));
    for (const r of cfg.restaurants) {
      for (const p of av.branches(r.id)) select.add(new Option(restaurantName(p.id), p.id));
    }
    select.value = chosen;
  }

  function drawVenues() {
    $("venue-list").innerHTML = cfg.restaurants.map((r) =>
      '<article class="card venue-card">' +
        "<h3>" + esc(local(r.name)) + "</h3>" +
        '<p class="muted small">' + esc(cuisineName(r.cuisine)) + "</p>" +
        '<ul class="venue-places">' +
        av.branches(r.id).map((p) =>
          "<li>" +
            '<span class="venue-city">' + esc(cityName(p.city)) + "</span>" +
            '<span class="venue-address">' + esc(local(p.address)) + "</span>" +
            (p.phone ? '<a class="venue-phone" href="tel:' + esc(p.phone.replace(/[^0-9+]/g, "")) + '">' + esc(p.phone) + "</a>" : "") +
            '<a class="btn small ghost" href="index.html?r=' + encodeURIComponent(p.id) + '">' + esc(t("contact.book")) + "</a>" +
          "</li>"
        ).join("") +
        "</ul>" +
      "</article>"
    ).join("");
  }

  // A signed-in visitor shouldn't have to type their email again.
  async function prefill() {
    try {
      const email = await TB.store.guestEmail();
      if (email && !$("c-email").value) $("c-email").value = email;
    } catch (err) {
      // Not signed in or offline: the field just stays empty.
    }
  }

  function setMsg(cls, key) {
    msg = key ? { key } : null;
    $("contact-msg").className = cls || "";
    $("contact-msg").textContent = key ? t(key) : "";
  }

  async function send(e) {
    e.preventDefault();
    const btn = $("c-submit");
    btn.disabled = true;
    setMsg(null);
    try {
      await TB.store.sendMessage({
        name: $("c-name").value.trim(),
        email: $("c-email").value.trim(),
        phone: $("c-phone").value.trim(),
        restaurantId: $("c-restaurant").value,
        message: $("c-message").value.trim(),
      });
      $("c-message").value = "";
      setMsg("notice", "contact.sent");
    } catch (err) {
      console.error(err);
      setMsg("error", err.status === 429 ? "msg.tooMany" : "msg.network");
    } finally {
      btn.disabled = false;
    }
  }

  init();
})();
