// Staff page: day view of bookings, floor timeline, seat/cancel actions.
(function () {
  const { $, esc, formatDate, statusLabel } = TB.ui;
  const av = TB.availability;
  const cfg = TB.config;

  function init() {
    $("brand").textContent = cfg.restaurantName;
    $("pin-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if ($("pin").value === cfg.adminPin) {
        sessionStorage.setItem("tablebook.staff", "1");
        open();
      } else {
        $("pin-error").classList.remove("hidden");
      }
    });
    if (sessionStorage.getItem("tablebook.staff") === "1") open();
  }

  function open() {
    $("login").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("admin-date").value = av.isoDate(new Date());
    $("admin-date").addEventListener("change", render);
    $("prev-day").addEventListener("click", () => shift(-1));
    $("next-day").addEventListener("click", () => shift(1));
    $("today").addEventListener("click", () => { $("admin-date").value = av.isoDate(new Date()); render(); });
    // Pick up bookings made in another tab.
    window.addEventListener("storage", render);
    render();
  }

  function shift(days) {
    const d = av.parseDate($("admin-date").value || av.isoDate(new Date()));
    d.setDate(d.getDate() + days);
    $("admin-date").value = av.isoDate(d);
    render();
  }

  function render() {
    const date = $("admin-date").value;
    if (!date) return;
    const all = TB.store.list().filter((b) => b.date === date).sort((a, b) => a.time.localeCompare(b.time));
    const active = all.filter((b) => b.status !== "cancelled");
    const covers = active.reduce((n, b) => n + b.partySize, 0);

    $("stats").innerHTML =
      "<span><strong>" + active.length + "</strong> ամրագրում</span>" +
      "<span><strong>" + covers + "</strong> հյուր</span>" +
      "<span>" + esc(formatDate(date)) + "</span>";

    renderRows(all);
    renderTimeline(date, active);
  }

  function renderRows(bookings) {
    $("empty").classList.toggle("hidden", bookings.length > 0);
    $("rows").innerHTML = bookings.map((b) =>
      '<tr class="' + esc(b.status) + '">' +
      "<td>" + esc(b.time) + "</td>" +
      '<td class="mono">' + esc(b.ref) + "</td>" +
      "<td>" + esc(b.name) + "</td>" +
      "<td>" + b.partySize + "</td>" +
      "<td>" + esc(b.tableId) + "</td>" +
      '<td class="small">' + esc(b.phone) + "<br>" + esc(b.email) + "</td>" +
      '<td class="small">' + esc(b.notes || "") + "</td>" +
      '<td><span class="badge ' + esc(b.status) + '">' + esc(statusLabel(b.status)) + "</span></td>" +
      '<td class="nowrap">' + actions(b) + "</td>" +
      "</tr>"
    ).join("");

    $("rows").querySelectorAll("button[data-ref]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const { ref, status } = btn.dataset;
        if (status === "cancelled" && !confirm("Չեղարկե՞լ " + ref + " ամրագրումը։")) return;
        TB.store.update(ref, { status });
        render();
      });
    });
  }

  function actions(b) {
    const btn = (status, label, cls) =>
      '<button type="button" class="btn small ' + cls + '" data-ref="' + esc(b.ref) + '" data-status="' + status + '">' + label + "</button>";
    if (b.status === "confirmed") return btn("seated", "Ժամանել է", "") + " " + btn("cancelled", "Չեղարկել", "danger");
    if (b.status === "seated") return btn("confirmed", "Հետ", "ghost");
    return "";
  }

  function renderTimeline(date, bookings) {
    const el = $("timeline");
    const times = av.startTimes(date);
    if (times.length === 0) {
      el.innerHTML = '<p class="muted">Այս օրը փակ ենք։</p>';
      return;
    }
    const start = times[0];
    const end = times[times.length - 1] + cfg.slotDurationMin;
    const span = end - start;
    const pct = (m) => ((m - start) / span) * 100;

    let ticks = "";
    for (let t = Math.ceil(start / 60) * 60; t < end; t += 60) {
      ticks += '<span class="tick-label" style="left:' + pct(t) + '%">' + av.toHHMM(t) + "</span>";
    }

    let html = '<div class="tl-row tl-head"><div class="tl-label"></div><div class="tl-track">' + ticks + "</div></div>";
    for (const t of cfg.tables) {
      const blocks = bookings.filter((b) => b.tableId === t.id).map((b) => {
        const s = av.toMin(b.time);
        return '<div class="tl-block ' + esc(b.status) + '" style="left:' + pct(s) + "%;width:" +
          (cfg.slotDurationMin / span) * 100 + '%" title="' + esc(b.time + " " + b.name + " (" + b.partySize + ")") + '">' +
          esc(b.time) + " " + esc(b.name) + " · " + b.partySize + "</div>";
      }).join("");
      html += '<div class="tl-row"><div class="tl-label">' + esc(t.id) + ' <span class="muted small">' + t.seats + " տեղ · " + esc(t.area) +
        '</span></div><div class="tl-track">' + blocks + "</div></div>";
    }
    el.innerHTML = html;
  }

  init();
})();
