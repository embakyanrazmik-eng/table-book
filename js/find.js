// Find a booking by code and email without signing in, and cancel it.
(function () {
  const { $, esc, formatDate, guests, statusLabel, local, occasionLabel } = TB.ui;
  const { t } = TB.i18n;
  const cfg = TB.config;

  function init() {
    $("brand").textContent = cfg.restaurantName;
    document.title = t("lookup.title") + " · " + cfg.restaurantName;
    $("lookup-form").addEventListener("submit", lookup);
    TB.i18n.onChange(() => {
      document.title = t("lookup.title") + " · " + cfg.restaurantName;
      if ($("lookup-result").innerHTML) lookup();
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
    const r = TB.availability.restaurant(b.restaurantId);
    out.innerHTML =
      '<div class="booking-box">' +
      "<p>" + esc(t("lbl.restaurant")) + " <strong>" + esc(r ? local(r.name) : b.restaurantId) + "</strong>" +
        (r ? '<br><span class="small muted">' + esc(local(r.address)) + "</span>" : "") + "</p>" +
      "<p><strong>" + esc(t("atTime", { date: formatDate(b.date), time: b.time })) + "</strong> · " + esc(guests(b.partySize)) + "</p>" +
      "<p>" + esc(t("lbl.name")) + " " + esc(b.name) + "</p>" +
      (b.occasion ? "<p>" + esc(t("lbl.occasion")) + " " + esc(occasionLabel(b.occasion)) + "</p>" : "") +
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
