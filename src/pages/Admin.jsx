// Admin panel (staff only): day view of bookings, floor timeline, seat/cancel actions.
// The menu on the left (every restaurant and city with the day's totals) works for everyone;
// the day view on the right needs an admin sign-in, separate from the guests' page (login.html).
import { useEffect, useRef, useState } from "react";
import { config as cfg } from "../shared/config.mjs";
import * as av from "../shared/availability.mjs";
import { t } from "../lib/i18n.js";
import * as auth from "../lib/auth.js";
import * as store from "../lib/store.js";
import { areaName, cityName, formatDate, local, occasionLabel, restaurantName, statusLabel, storage, telHref } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import StaffSignIn from "../components/StaffSignIn.jsx";
import { mount } from "../main.jsx";

const REST_KEY = "tablebook.staffRestaurant";
const MENU_KEY = "tablebook.staffMenu";
// How often the shared database is re-read, so bookings from other devices show up.
const REFRESH_MS = 30000;
const NONE = { bookings: 0, guests: 0, waiting: 0 };
const PHONE = window.matchMedia("(max-width: 639px)");

function Stat({ n, k }) {
  return <span><strong>{n}</strong> {t(k, { n })}</span>;
}

// Booking count, plus waitlist count when anyone is waiting. The tooltip spells both out.
function Counts({ x }) {
  const tip = x.bookings + " " + t("stats.bookings", { n: x.bookings }) + " · " + x.guests + " " + t("stats.guests", { n: x.guests });
  return (
    <>
      <span className={"menu-count" + (x.bookings ? "" : " zero")} title={tip}>{x.bookings}</span>
      {x.waiting > 0 && <span className="menu-count wait" title={x.waiting + " " + t("stats.waiting", { n: x.waiting })}>{x.waiting}</span>}
    </>
  );
}

// A button that stays disabled while its action runs.
function ActionButton({ cls, onClick, children }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={"btn small " + cls} disabled={busy}
      onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}>{children}</button>
  );
}

function total(summary, ids) {
  const s = { ...NONE };
  for (const id of ids) {
    const x = summary[id];
    if (x) { s.bookings += x.bookings; s.guests += x.guests; s.waiting += x.waiting; }
  }
  return s;
}

// "rest" groups cities under each restaurant; "city" groups restaurants under each city.
function menuGroups(mode) {
  if (mode === "city") {
    return av.cities().map((city) => ({
      key: "city:" + city,
      title: cityName(city),
      items: cfg.restaurants
        .flatMap((r) => av.branches(r.id).filter((p) => p.city === city))
        .map((p) => ({ id: p.id, label: local(p.name) })),
    }));
  }
  return cfg.restaurants.map((r) => ({
    key: "rest:" + r.id,
    title: local(r.name),
    items: av.branches(r.id).map((p) => ({ id: p.id, label: cityName(p.city) })),
  }));
}

// ----- Menu on the left -----

function AdminMenu({ date, current, summary, drawerOpen, setDrawer, onPick }) {
  const [mode, setMode] = useState(() => (storage.get(MENU_KEY) === "city" ? "city" : "rest"));
  // Groups opened or closed by hand, by key. Others are open only while they hold the venue on the right.
  const [groupOpen, setGroupOpen] = useState({});
  const closeRef = useRef(null);
  const toggleRef = useRef(null);
  const wasOpen = useRef(false);

  // The drawer shows (and locks the page behind it) through a class on <body>. Focus then moves
  // into the drawer, and back to the ☰ button when it closes.
  useEffect(() => {
    document.body.classList.toggle("menu-open", drawerOpen);
    if (drawerOpen) closeRef.current.focus();
    else if (wasOpen.current && PHONE.matches) toggleRef.current.focus();
    wasOpen.current = drawerOpen;
  }, [drawerOpen]);

  function pick(m) {
    setMode(m);
    storage.set(MENU_KEY, m);
  }

  const all = total(summary, Object.keys(summary));
  return (
    <>
      {/* On phones the menu folds into this ☰ button and opens as a drawer from the left. */}
      <button type="button" className="menu-toggle" ref={toggleRef} aria-controls="admin-menu" aria-expanded={drawerOpen} onClick={() => setDrawer(true)}>
        <span className="burger" aria-hidden="true"><span></span><span></span><span></span></span>
        <span className="menu-toggle-text">{t("menu.title")}</span>
        <span className={"menu-count" + (all.bookings ? "" : " zero")} title={all.bookings + " " + t("stats.bookings", { n: all.bookings })}>{all.bookings}</span>
      </button>
      <div className="menu-backdrop" hidden={!drawerOpen} onClick={() => setDrawer(false)}></div>
      <aside className="card admin-menu" id="admin-menu">
        <button type="button" className="menu-close" ref={closeRef} aria-label={t("menu.close")} onClick={() => setDrawer(false)}>&times;</button>
        <h2>{t("menu.title")}</h2>
        <p className="muted small menu-date">{date ? formatDate(date) : ""}</p>
        <div className="menu-total">
          <Stat n={all.bookings} k="stats.bookings" /><Stat n={all.guests} k="stats.guests" /><Stat n={all.waiting} k="stats.waiting" />
        </div>
        <div className="menu-tabs" role="group" aria-label={t("menu.view")}>
          <button type="button" className="pill small" aria-pressed={mode === "rest"} onClick={() => pick("rest")}>{t("menu.byRestaurant")}</button>
          <button type="button" className="pill small" aria-pressed={mode === "city"} onClick={() => pick("city")}>{t("menu.byCity")}</button>
        </div>
        <nav className="menu-list">
          {menuGroups(mode).map((g) => {
            const sum = total(summary, g.items.map((i) => i.id));
            const open = g.key in groupOpen ? groupOpen[g.key] : g.items.some((i) => i.id === current);
            return (
              <details key={g.key} className="menu-group" open={open}>
                {/* Only a click counts as opening or closing by hand. */}
                <summary onClick={(e) => { e.preventDefault(); setGroupOpen((x) => ({ ...x, [g.key]: !open })); }}>
                  <span className="menu-name">{g.title}</span>
                  <span className="menu-sub">{sum.guests} {t("stats.guests", { n: sum.guests })}</span>
                  <Counts x={sum} />
                </summary>
                <ul className="menu-items">
                  {g.items.map((i) => (
                    <li key={i.id}>
                      <button type="button" className="menu-item" aria-current={i.id === current} onClick={() => onPick(i.id)}>
                        <span className="menu-name">{i.label}</span>
                        <Counts x={summary[i.id] || NONE} />
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

// ----- Day view on the right -----

// Held entries {time, until, tableId} for the staff blocks, as the server builds them for guests.
function blockHeld(rid, blocks) {
  const out = [];
  for (const b of blocks) {
    for (const tb of av.restaurant(rid).tables) {
      if (b.tableId ? tb.id !== b.tableId : b.area && tb.area !== b.area) continue;
      out.push({ time: b.from || "00:00", until: b.to || "24:00", tableId: tb.id, block: b });
    }
  }
  return out;
}

// A whole-day block on every table closes the venue for guests.
function closesVenue(b) {
  return !b.from && !b.to && !b.area && !b.tableId;
}

// Free table for a waitlist entry right now, e.g. "19:30 · T5", or "" if none.
function freeTableFor(rid, date, w, active, blocked) {
  const held = active.map((b) => ({ time: b.time, tableId: b.tableId })).concat(blocked);
  const slot = av.slots(rid, date, w.partySize, held).find((s) => s.available && (!w.time || s.time === w.time));
  return slot ? slot.time + " · " + av.findTable(rid, slot.time, w.partySize, held).id : "";
}

function blockWhat(b) {
  if (b.tableId) return t("blocks.table", { id: b.tableId });
  if (b.area) return t("blocks.area", { area: areaName(b.area) });
  return t("blocks.whole");
}

function blockWhen(b) {
  const days = b.dateFrom === b.dateTo ? "" : formatDate(b.dateFrom) + " – " + formatDate(b.dateTo) + " · ";
  return days + (b.from || b.to ? (b.from || "00:00") + "–" + (b.to || "24:00") : t("blocks.allDay"));
}

const EMPTY_BLOCK = { dateFrom: "", dateTo: "", scope: "", allDay: true, from: "", to: "", reason: "" };

// Closures and table blocks for the day shown, and the form that adds one.
function Blocks({ rid, date, blocks, bookingCount, onChanged }) {
  const [form, setForm] = useState(EMPTY_BLOCK);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const closed = blocks.some(closesVenue);
  const set = (k) => ({ value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  // Opening the form starts it on the day shown.
  function toggle(e) {
    const isOpen = e.currentTarget.open;
    setOpen(isOpen);
    if (isOpen) {
      setForm((f) => ({ ...f, dateFrom: date, dateTo: date }));
      setMsg("");
    }
  }

  async function remove(id) {
    if (!confirm(t("blocks.confirmRemove"))) return;
    try {
      await store.removeBlock(id);
    } catch (err) {
      console.error(err);
      alert(t("msg.network"));
    }
    onChanged();
  }

  async function add(e) {
    e.preventDefault();
    const block = {
      restaurantId: rid,
      dateFrom: form.dateFrom,
      dateTo: form.dateTo,
      from: form.allDay ? null : form.from || null,
      to: form.allDay ? null : form.to || null,
      area: form.scope.startsWith("area:") ? form.scope.slice(5) : null,
      tableId: form.scope.startsWith("table:") ? form.scope.slice(6) : null,
      reason: form.reason.trim(),
    };
    setMsg("");
    if (block.dateTo < block.dateFrom || (block.from && block.to && block.to <= block.from)) {
      setMsg(t("blocks.badRange"));
      return;
    }
    setBusy(true);
    try {
      await store.addBlock(block);
    } catch (err) {
      console.error(err);
      setMsg(t("msg.network"));
      return;
    } finally {
      setBusy(false);
    }
    setForm((f) => ({ ...f, reason: "" }));
    setOpen(false);
    onChanged();
  }

  // An area or table picked at another venue is not offered here, so it falls back to the whole venue.
  const scopes = [
    { value: "", label: t("blocks.whole") },
    ...av.areas(rid).map((a) => ({ value: "area:" + a, label: t("blocks.area", { area: areaName(a) }) })),
    ...av.restaurant(rid).tables.map((tb) => ({
      value: "table:" + tb.id,
      label: t("blocks.table", { id: tb.id }) + " · " + t("seats", { n: tb.seats }) + " · " + areaName(tb.area),
    })),
  ];
  const scope = scopes.some((s) => s.value === form.scope) ? form.scope : "";

  return (
    <section className="card">
      <h2>{t("blocks.title")}</h2>
      {closed && <p className="notice warn">{t("blocks.closedNote", { n: bookingCount })}</p>}
      {blocks.length > 0 && (
        <ul className="block-list">
          {blocks.map((b) => (
            <li key={b.id} className="block-item">
              <span><strong>{blockWhat(b)}</strong> · {blockWhen(b)}{b.reason && <span className="muted"> — {b.reason}</span>}</span>
              <ActionButton cls="ghost" onClick={() => remove(b.id)}>{t("blocks.remove")}</ActionButton>
            </li>
          ))}
        </ul>
      )}
      {blocks.length === 0 && <p className="muted">{t("blocks.empty")}</p>}
      <details className="block-add" open={open} onToggle={toggle}>
        <summary className="btn ghost small">{t("blocks.add")}</summary>
        <form className="grid" onSubmit={add}>
          <label><span>{t("blocks.from")}</span> <input type="date" required {...set("dateFrom")} /></label>
          <label><span>{t("blocks.to")}</span> <input type="date" required {...set("dateTo")} /></label>
          <label><span>{t("blocks.what")}</span>
            <select value={scope} onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}>
              {scopes.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={form.allDay} onChange={(e) => setForm((f) => ({ ...f, allDay: e.target.checked }))} />
            <span>{t("blocks.allDay")}</span>
          </label>
          {!form.allDay && <>
            <label><span>{t("blocks.timeFrom")}</span> <input type="time" step="1800" {...set("from")} /></label>
            <label><span>{t("blocks.timeTo")}</span> <input type="time" step="1800" {...set("to")} /></label>
          </>}
          <label className="full"><span>{t("blocks.reason")} <span className="muted">{t("f.optional")}</span></span>
            <input type="text" maxLength={200} placeholder={t("blocks.reasonPh")} {...set("reason")} />
          </label>
          <div className="actions full">
            <button type="submit" className="btn" disabled={busy}>{t("blocks.save")}</button>
          </div>
        </form>
        {msg && <p className="error">{msg}</p>}
      </details>
    </section>
  );
}

function Timeline({ rid, date, bookings, blocked }) {
  const times = av.startTimes(rid, date);
  if (times.length === 0) return <p className="muted">{t("timeline.closed")}</p>;
  const start = times[0];
  const end = times[times.length - 1] + cfg.slotDurationMin;
  const span = end - start;
  const pct = (m) => ((m - start) / span) * 100 + "%";
  const ticks = [];
  for (let m = Math.ceil(start / 60) * 60; m < end; m += 60) ticks.push(m);
  return (
    <>
      <div className="tl-row tl-head">
        <div className="tl-label"></div>
        <div className="tl-track">{ticks.map((m) => <span key={m} className="tick-label" style={{ left: pct(m) }}>{av.toHHMM(m)}</span>)}</div>
      </div>
      {av.restaurant(rid).tables.map((table) => (
        <div key={table.id} className="tl-row">
          <div className="tl-label">{table.id} <span className="muted small">{t("seats", { n: table.seats })} · {areaName(table.area)}</span></div>
          <div className="tl-track">
            {/* Staff blocks first, clipped to the opening hours, so bookings draw on top of them. */}
            {blocked.filter((h) => h.tableId === table.id).map((h) => {
              const s = Math.max(start, av.toMin(h.time));
              const e = Math.min(end, av.toMin(h.until));
              if (e <= s) return null;
              const label = h.block.reason || t("blocks.blocked");
              return (
                <div key={"block" + h.block.id} className="tl-block tl-held" title={label}
                  style={{ left: pct(s), width: ((e - s) / span) * 100 + "%" }}>{label}</div>
              );
            })}
            {bookings.filter((b) => b.tableId === table.id).map((b) => (
              <div key={b.ref} className={"tl-block " + b.status}
                title={b.time + " " + b.name + " (" + b.partySize + ")" + (b.occasion ? " · " + occasionLabel(b.occasion) : "")}
                style={{ left: pct(av.toMin(b.time)), width: (cfg.slotDurationMin / span) * 100 + "%" }}>
                {b.occasion && (cfg.occasions[b.occasion] || "") + " "}{b.time} {b.name} · {b.partySize}
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function BookingRows({ bookings, onChanged }) {
  async function set(ref, status) {
    if (status === "cancelled" && !confirm(t("confirmCancelRef", { ref }))) return;
    try {
      await store.setStatus(ref, status);
    } catch (err) {
      console.error(err);
      alert(t("msg.network"));
    }
    onChanged();
  }
  return bookings.map((b) => (
    <tr key={b.ref} className={b.status}>
      <td>{b.time}</td>
      <td className="mono">{b.ref}</td>
      <td>{b.name}{b.occasion && <><br /><span className="occasion">{occasionLabel(b.occasion)}</span></>}</td>
      <td>{b.partySize}</td>
      <td>{b.tableId}</td>
      <td className="small">{b.phone}<br />{b.email}</td>
      <td className="small">{b.notes || ""}</td>
      <td><span className={"badge " + b.status}>{statusLabel(b.status)}</span></td>
      <td className="nowrap">
        {b.status === "confirmed" && <>
          <ActionButton cls="" onClick={() => set(b.ref, "seated")}>{t("btn.seat")}</ActionButton>{" "}
          <ActionButton cls="danger" onClick={() => set(b.ref, "cancelled")}>{t("btn.cancel")}</ActionButton>
        </>}
        {b.status === "seated" && <ActionButton cls="ghost" onClick={() => set(b.ref, "confirmed")}>{t("btn.back")}</ActionButton>}
      </td>
    </tr>
  ));
}

function WaitlistRows({ rid, date, waitlist, active, blocked, onChanged }) {
  // Open entries first, oldest first within each group.
  const done = (w) => w.status === "booked" || w.status === "removed";
  const list = waitlist.slice().sort((a, b) => done(a) - done(b) || String(a.createdAt).localeCompare(String(b.createdAt)));

  async function set(id, status) {
    try {
      await store.setWaitlistStatus(id, status);
    } catch (err) {
      console.error(err);
      alert(t("msg.network"));
    }
    onChanged();
  }

  return list.map((w) => {
    const free = done(w) ? "" : freeTableFor(rid, date, w, active, blocked);
    const btn = (status, key, cls) => <ActionButton cls={cls} onClick={() => set(w.id, status)}>{t(key)}</ActionButton>;
    return (
      <tr key={w.id} className={"wl-" + w.status}>
        <td>{w.time || t("wl.any")}</td>
        <td>{w.name}</td>
        <td>{w.partySize}</td>
        <td className="small"><a href={telHref(w.phone)}>{w.phone}</a>{w.email && <><br />{w.email}</>}</td>
        <td className="small">{w.notes || ""}</td>
        <td>{free ? <span className="badge free">{free}</span> : done(w) ? "" : <span className="muted small">{t("wl.noFree")}</span>}</td>
        <td><span className={"badge " + w.status}>{t("wl.status." + w.status)}</span></td>
        <td className="nowrap">
          {w.status === "waiting" && <>{btn("contacted", "wl.btn.contacted", "")} {btn("booked", "wl.btn.booked", "ghost")} {btn("removed", "wl.btn.removed", "danger")}</>}
          {w.status === "contacted" && <>{btn("booked", "wl.btn.booked", "")} {btn("removed", "wl.btn.removed", "danger")} {btn("waiting", "btn.back", "ghost")}</>}
          {done(w) && btn("waiting", "wl.btn.restore", "ghost")}
        </td>
      </tr>
    );
  });
}

function Dashboard({ rid, setRid, date, setDate, day, onChanged }) {
  function shift(days) {
    const d = av.parseDate(date || av.isoDate(new Date()));
    d.setDate(d.getDate() + days);
    setDate(av.isoDate(d));
  }

  const all = day && !day.error ? day.bookings.slice().sort((a, b) => a.time.localeCompare(b.time)) : [];
  const waitlist = day && !day.error ? day.waitlist : [];
  const blocks = day && !day.error ? day.blocks : [];
  const blocked = blockHeld(rid, blocks);
  const active = all.filter((b) => b.status !== "cancelled");
  const covers = active.reduce((n, b) => n + b.partySize, 0);
  const waiting = waitlist.filter((w) => w.status === "waiting" || w.status === "contacted").length;

  return (
    <div>
      <section className="card">
        <div className="row between">
          <div className="row">
            <label><span>{t("f.restaurant")}</span>{" "}
              {/* Each restaurant is a group, with one option per city it has a venue in. */}
              <select value={rid} onChange={(e) => setRid(e.target.value)}>
                {cfg.restaurants.map((r) => (
                  <optgroup key={r.id} label={local(r.name)}>
                    {av.branches(r.id).map((p) => <option key={p.id} value={p.id}>{restaurantName(p.id)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <button type="button" className="btn ghost" aria-label={t("day.prev")} onClick={() => shift(-1)}>&larr;</button>
            <label><span>{t("f.date")}</span> <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <button type="button" className="btn ghost" aria-label={t("day.next")} onClick={() => shift(1)}>&rarr;</button>
            <button type="button" className="btn ghost" onClick={() => setDate(av.isoDate(new Date()))}>{t("btn.today")}</button>
          </div>
          <div className="stats">
            {day && day.error ? t("stats.network") : day && <>
              <Stat n={active.length} k="stats.bookings" /><Stat n={covers} k="stats.guests" /><Stat n={waiting} k="stats.waiting" />
              <span>{formatDate(date)}</span>
            </>}
          </div>
        </div>
      </section>

      {day && !day.error && <Blocks rid={rid} date={date} blocks={blocks} bookingCount={active.length} onChanged={onChanged} />}

      <section className="card">
        <h2>{t("timeline.title")}</h2>
        <div className="timeline-scroll"><div className="timeline">{day && !day.error && <Timeline rid={rid} date={date} bookings={active} blocked={blocked} />}</div></div>
      </section>

      <section className="card">
        <h2>{t("bookings.title")}</h2>
        <div className="table-scroll">
          <table className="list">
            <thead>
              <tr>
                <th>{t("th.time")}</th><th>{t("th.code")}</th><th>{t("f.name")}</th>
                <th>{t("f.guests")}</th><th>{t("th.table")}</th><th>{t("th.contact")}</th>
                <th>{t("f.notes")}</th><th>{t("th.status")}</th><th></th>
              </tr>
            </thead>
            <tbody><BookingRows bookings={all} onChanged={onChanged} /></tbody>
          </table>
        </div>
        {all.length === 0 && <p className="muted">{t("bookings.empty")}</p>}
      </section>

      <section className="card">
        <h2>{t("wl.title")}</h2>
        <div className="table-scroll">
          <table className="list">
            <thead>
              <tr>
                <th>{t("wl.time")}</th><th>{t("f.name")}</th><th>{t("f.guests")}</th>
                <th>{t("th.contact")}</th><th>{t("f.notes")}</th><th>{t("wl.freeTable")}</th>
                <th>{t("th.status")}</th><th></th>
              </tr>
            </thead>
            <tbody><WaitlistRows rid={rid} date={date} waitlist={waitlist} active={active} blocked={blocked} onChanged={onChanged} /></tbody>
          </table>
        </div>
        {waitlist.length === 0 && <p className="muted">{t("wl.empty")}</p>}
      </section>
    </div>
  );
}

function AdminPage() {
  // null while checking, then true once an admin is signed in and the day view is open.
  const [signedIn, setSignedIn] = useState(null);
  // The restaurant picked last time on this device, else the first one.
  const [rid, setRidState] = useState(() => {
    const saved = storage.get(REST_KEY);
    return saved && av.restaurant(saved) ? saved : cfg.restaurants[0].id;
  });
  const [date, setDate] = useState(() => av.isoDate(new Date()));
  // The day's totals by venue id, and the date they are for.
  const [summary, setSummary] = useState({ date: null, data: {} });
  // The open venue's day: {bookings, waitlist}, {error: true}, or null while loading.
  const [day, setDay] = useState(null);
  // Bumped to read the database again: every REFRESH_MS, and after each change.
  const [tick, setTick] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    auth.role().then((r) => setSignedIn(r === "staff"));
    const timer = setInterval(() => {
      if (!document.hidden) setTick((n) => n + 1);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  // Signed out: only the menu's totals.
  useEffect(() => {
    if (signedIn !== false || !date) return;
    let current = true;
    store.summary(date).then((data) => { if (current) setSummary({ date, data }); }, (err) => console.error(err));
    return () => { current = false; };
  }, [signedIn, date, tick]);

  // Signed in: the venue's bookings and waitlist, and the menu's totals.
  useEffect(() => {
    if (!signedIn || !date || !rid) return;
    let current = true;
    Promise.all([store.listForDate(rid, date), store.waitlistForDate(rid, date), store.summary(date), store.blocksForDate(rid, date)]).then(
      ([bookings, waitlist, data, blocks]) => {
        if (!current) return;
        setDay({ bookings, waitlist, blocks });
        setSummary({ date, data });
      },
      (err) => {
        // Signed out elsewhere or the session ran out: back to the admin sign-in form.
        if (err.status === 401 || err.status === 403) {
          location.reload();
          return;
        }
        console.error(err);
        if (current) setDay({ error: true });
      },
    );
    return () => { current = false; };
  }, [signedIn, rid, date, tick]);

  // Phones: Escape closes the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setDrawerOpen(false); };
    // Turning a tablet or widening the window shows the menu in place, so the drawer is let go.
    const onWide = () => { if (!PHONE.matches) setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    PHONE.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      PHONE.removeEventListener("change", onWide);
    };
  }, [drawerOpen]);

  // Opens a restaurant or branch on the right, from the list or the menu, and remembers it.
  // Signed out, the pick is only highlighted; it opens on the right after signing in.
  function setRid(id) {
    setRidState(id);
    storage.set(REST_KEY, id);
  }

  function pickFromMenu(id) {
    setRid(id);
    // On a phone the pick closes the drawer, showing the venue's day view (or the sign-in form).
    if (drawerOpen) {
      setDrawerOpen(false);
      window.scrollTo({ top: 0 });
    }
  }

  // Another day's totals are cleared until the new ones arrive.
  const menuSummary = summary.date === date ? summary.data : {};
  // Signing out reloads the page, which brings back the sign-in form.
  const signOutButton = {
    visible: !!signedIn,
    onClick: async () => {
      try {
        await store.signOut();
      } catch (err) {
        console.error(err);
      }
      location.reload();
    },
  };

  return (
    <Layout page="admin" title={t("admin.title")} wide signOutButton={signOutButton}>
      <div className="admin-layout">
        <AdminMenu date={date} current={rid} summary={menuSummary} drawerOpen={drawerOpen} setDrawer={setDrawerOpen} onPick={pickFromMenu} />
        <div className="admin-main">
          {signedIn === false && (
            <StaffSignIn keys={{ title: "admin.loginTitle", intro: "admin.loginIntro", notStaff: "admin.notAdmin" }}
              onSignedIn={() => setSignedIn(true)} />
          )}
          {signedIn && (
            <Dashboard rid={rid} setRid={setRid} date={date} setDate={setDate}
              day={day} onChanged={() => setTick((n) => n + 1)} />
          )}
        </div>
      </div>
    </Layout>
  );
}

mount(AdminPage);
