// Guest booking page: pick a restaurant, then a day, party size and time.
import { useEffect, useRef, useState } from "react";
import { config as cfg } from "@shared/config.mjs";
import * as av from "@shared/availability.mjs";
import { menuFor } from "../shared/menus.mjs";
import { getLang, t } from "../lib/i18n.js";
import * as store from "../lib/store.js";
import { areaName, atTime, cityName, cuisineName, formatDate, guests, local, occasionLabel, restaurantName, telHref } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import WeatherBadge from "../components/WeatherBadge.jsx";
import { mount } from "../mount.jsx";

const PHONE_PATTERN = "[0-9+\\(\\)\\-\\s]{6,20}";
const EMPTY_DETAILS = { name: "", phone: "", email: "", occasion: "", notes: "" };
const EMPTY_WAITLIST = { time: "", name: "", phone: "", email: "", notes: "" };

// Small line icons for the restaurant cards.
const ICONS = {
  pin: <><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
};

function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;
}

function Pill({ pressed, small, onClick, children }) {
  return <button type="button" className={"pill" + (small ? " small" : "")} aria-pressed={pressed} onClick={onClick}>{children}</button>;
}

// Today's seating hours, e.g. "12:00–14:30, 18:00–22:00".
function todayHours(r) {
  const periods = r.hours[new Date().getDay()] || [];
  if (!periods.length) return t("rest.closedToday");
  return t("rest.today", { hours: periods.map(([a, b]) => a + "–" + b).join(", ") });
}

// "3 200 ֏"
function priceText(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ֏";
}

// 350 → "350 գ", "500ml" → "500 մլ", "3pc" → "3 հատ" (in the visitor's language).
function portionText(p) {
  if (p === undefined || p === null) return "";
  const m = String(p).match(/^(\d+)(ml|pc)?$/);
  if (!m) return String(p);
  return m[1] + " " + t("dishes.unit." + (m[2] || "g"));
}

// Dram rates from GET /api/rates, fetched once per page (StrictMode runs effects twice in dev).
let ratesRequest = null;

function loadRates() {
  ratesRequest ??= fetch("/api/rates").then((res) => {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }).then((d) => {
    if (!(d.usd > 0) || !(d.rub > 0)) throw new Error("bad_json");
    return d;
  });
  return ratesRequest;
}

// { usd, rub, updatedAt } once loaded; null while loading or if the rates aren't available.
function useRates() {
  const [rates, setRates] = useState(null);
  useEffect(() => {
    let live = true;
    loadRates().then((d) => { if (live) setRates(d); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return rates;
}

const CURRENCIES = { amd: "֏", usd: "$", rub: "₽" };

// 3200 ֏ → "$8.30" or "760 ₽".
function altPrice(amd, cur, rates) {
  if (cur === "usd") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amd * rates.usd);
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(amd * rates.rub);
}

// The restaurant's menu with prices, in a dialog. `mainId` picks the menu, `title` heads it.
// With the exchange rates loaded, the guest may also see approximate prices in dollars or roubles.
function MenuDialog({ mainId, title, onClose }) {
  const ref = useRef(null);
  const sections = menuFor(mainId) || [];
  const rates = useRates();
  const [cur, setCur] = useState("amd");
  const alt = rates && cur !== "amd";

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="dish-dialog" aria-labelledby="dish-dialog-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="dish-dialog-head">
        <div>
          <p className="cuisine">{t("dishes.title")}</p>
          <h2 id="dish-dialog-title">{title}</h2>
        </div>
        <button type="button" className="dish-x" aria-label={t("dishes.close")} title={t("dishes.close")} onClick={() => ref.current.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {rates && sections.length > 0 && (
        <div className="branch-pick" role="group" aria-label={t("cur.label")}>
          <span className="label">{t("cur.label")}</span>
          {Object.entries(CURRENCIES).map(([c, sign]) => (
            <Pill key={c} small pressed={cur === c} onClick={() => setCur(c)}>{sign}</Pill>
          ))}
        </div>
      )}
      {sections.length === 0 && <p className="muted">{t("dishes.none")}</p>}
      {sections.map((s) => (
        <section key={s.title.hy} className="dish-section">
          <h3>{local(s.title)}</h3>
          <ul>
            {s.items.map((it) => (
              <li key={it.name.hy}>
                <span className="dish-item">
                  <span className="dish-name">{local(it.name)}</span>
                  {it.portion !== undefined && <span className="dish-portion">{portionText(it.portion)}</span>}
                </span>
                <span className="dish-price">
                  {priceText(it.price)}
                  {alt && <span className="dish-alt">≈ {altPrice(it.price, cur, rates)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="muted small dish-note">{t("dishes.note")}</p>
      {alt && (
        <p className="muted small">
          {t("cur.rates", { date: new Date(rates.updatedAt).toLocaleDateString(getLang() === "ru" ? "ru-RU" : "hy-AM") })}{" "}
          <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">{t("cur.source")}</a>
        </p>
      )}
    </dialog>
  );
}

function dateLimits() {
  const today = new Date();
  const max = new Date();
  max.setDate(today.getDate() + cfg.maxDaysAhead);
  return { min: av.isoDate(today), max: av.isoDate(max) };
}

// One card per restaurant. A restaurant in several cities gets city buttons that switch the
// card's address, phone and hours; with a city filter on, that city's branch is shown first.
function RestaurantList({ unknown, onChoose }) {
  // City picked above the list (null = all cities), and the branch shown on each card by restaurant id.
  const [cityFilter, setCityFilter] = useState(null);
  const [cardBranch, setCardBranch] = useState({});

  const groups = cfg.restaurants
    .map((x) => av.branches(x.id))
    .filter((ps) => !cityFilter || ps.some((p) => p.city === cityFilter));

  return (
    <section id="restaurants">
      <h2 className="section-title">{t("rest.title")}</h2>
      <p className="section-sub muted">{t("rest.sub")}</p>
      <div className="city-filter" role="group" aria-label={t("rest.city")}>
        {[null, ...av.cities()].map((c) => (
          <Pill key={c || "all"} pressed={c === cityFilter} onClick={() => { setCityFilter(c); setCardBranch({}); }}>
            {c ? cityName(c) : t("rest.allCities")}
          </Pill>
        ))}
      </div>
      {unknown && <p className="error">{t("rest.unknown")}</p>}
      <div className="restaurant-list">
        {groups.map((ps) => {
          const main = ps[0];
          const r = ps.find((p) => p.id === cardBranch[main.id]) ||
            (cityFilter && ps.find((p) => p.city === cityFilter)) || main;
          const name = local(r.name);
          return (
            <article key={main.id} className="restaurant-card">
              <div className="rc-photo">
                {r.image && <img src={r.image} alt={name} loading="lazy" />}
                <span className="chip">{cuisineName(r.cuisine)}</span>
              </div>
              <div className="rc-body">
                <h3>{name}</h3>
                {ps.length > 1 && (
                  <div className="rc-cities" role="group" aria-label={t("rest.city")}>
                    {ps.map((p) => (
                      <Pill key={p.id} small pressed={p.id === r.id} onClick={() => setCardBranch((x) => ({ ...x, [main.id]: p.id }))}>
                        {cityName(p.city)}
                      </Pill>
                    ))}
                  </div>
                )}
                <p className="rc-line"><Icon name="pin" /><span>{local(r.address)}</span></p>
                {r.phone && <p className="rc-line"><Icon name="phone" /><a href={telHref(r.phone)}>{r.phone}</a></p>}
                <p className="rc-line muted"><Icon name="clock" /><span>{todayHours(r)}</span></p>
                <button type="button" className="btn block" onClick={() => onChoose(r.id)}>{t("rest.choose")}</button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// The venue on an OpenStreetMap map (which carries its own credit line), from `coords` in config.mjs.
// No link leads away from the page: the sandbox (no allow-popups) stops the map's own links,
// which all open a new tab, while its credit text stays on show.
function MapBox({ r }) {
  const [lat, lon] = r.coords;
  const bbox = [lon - 0.006, lat - 0.0035, lon + 0.006, lat + 0.0035].map((n) => n.toFixed(5)).join(",");
  const name = local(r.name);
  return (
    <div className="map-box">
      <iframe title={t("map.title", { name })} loading="lazy" sandbox="allow-scripts allow-same-origin"
        src={"https://www.openstreetmap.org/export/embed.html?bbox=" + bbox + "&layer=mapnik&marker=" + lat + "," + lon} />
    </div>
  );
}

function RestaurantHead({ rid, onChoose, onBack }) {
  const r = av.restaurant(rid);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  // The same restaurant's other cities, to switch branch without going back to the list.
  const ps = av.branches(r.mainId);
  return (
    <div className="restaurant-head">
      {r.image && <img className="restaurant-thumb" src={r.image} alt={local(r.name)} />}
      <div className="restaurant-head-text">
        <p className="cuisine">{cuisineName(r.cuisine)}</p>
        <h2>{restaurantName(rid)}</h2>
        <p className="muted small">{[local(r.address), r.phone].filter(Boolean).join(" · ")}</p>
        {ps.length > 1 && (
          <div className="branch-pick" role="group" aria-label={t("rest.city")}>
            <span className="label">{t("rest.city")}</span>
            {ps.map((p) => (
              <Pill key={p.id} small pressed={p.id === rid} onClick={() => { if (p.id !== rid) onChoose(p.id); }}>{cityName(p.city)}</Pill>
            ))}
          </div>
        )}
      </div>
      <div className="restaurant-head-actions">
        {menuFor(r.mainId) && <button type="button" className="btn ghost small" onClick={() => setMenuOpen(true)}>{t("dishes.open")}</button>}
        {r.coords && (
          <button type="button" className="btn ghost small" aria-expanded={mapOpen} onClick={() => setMapOpen((o) => !o)}>
            {mapOpen ? t("map.hide") : t("map.open")}
          </button>
        )}
        <button type="button" className="btn ghost small" onClick={onBack}>{t("rest.change")}</button>
      </div>
      {mapOpen && r.coords && <MapBox r={r} />}
      {menuOpen && <MenuDialog mainId={r.mainId} title={local(r.name)} onClose={() => setMenuOpen(false)} />}
    </div>
  );
}

function BookingPage() {
  const limits = useState(dateLimits)[0];
  // The chosen restaurant's id, or null while the list is shown. Kept in the address as ?r=.
  const [rid, setRid] = useState(() => {
    const id = new URLSearchParams(location.search).get("r");
    return id && av.restaurant(id) ? id : null;
  });
  // A link with an unknown ?r= shows a note above the list.
  const [unknown, setUnknown] = useState(() => {
    const id = new URLSearchParams(location.search).get("r");
    return !!id && !av.restaurant(id);
  });
  const [date, setDate] = useState(limits.min);
  const [party, setParty] = useState(2);
  // Seating area the guest wants ("" = any). Only offered when the venue has more than one.
  const [areaPick, setAreaPick] = useState("");
  // "slots", "details", "waitlist", "waitlistDone" or "confirmation".
  const [step, setStep] = useState("slots");
  const [selectedTime, setSelectedTime] = useState(null);
  // Tables held on the chosen day: {status: "loading" | "network" | "ok", held}. Bump `reload` to read again.
  const [taken, setTaken] = useState({ status: "loading", held: [] });
  const [reload, setReload] = useState(0);
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [wl, setWl] = useState(EMPTY_WAITLIST);
  const [booking, setBooking] = useState(null);
  const [waitlistEntry, setWaitlistEntry] = useState(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const wlNameRef = useRef(null);

  const dateOk = !!date && date >= limits.min && date <= limits.max;
  const open = rid && dateOk && av.startTimes(rid, date).length > 0;
  const areas = rid ? av.areas(rid) : [];
  // An area the current venue doesn't have (after switching branch) counts as "any".
  const area = areas.includes(areaPick) ? areaPick : null;

  // Reads the day's held tables; a slow answer for an old date never overwrites a newer one.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setTaken({ status: "loading", held: [] });
    store.taken(rid, date).then(
      (held) => { if (current) setTaken({ status: "ok", held }); },
      () => { if (current) setTaken({ status: "network", held: [] }); },
    );
    return () => { current = false; };
  }, [rid, date, open, reload]);

  // Shrinks the hero banner while a restaurant is open.
  useEffect(() => {
    document.body.classList.toggle("booking-mode", !!rid);
  }, [rid]);

  useEffect(() => {
    if (step === "details") nameRef.current.focus();
    if (step === "waitlist") wlNameRef.current.focus();
  }, [step]);

  // A guest signed in on the client page shouldn't have to retype their address.
  function prefillEmail() {
    store.guestEmail().then((email) => {
      if (email) setDetails((d) => (d.email ? d : { ...d, email }));
    }).catch(() => {});
  }
  useEffect(prefillEmail, []);

  function showSlots() {
    setSelectedTime(null);
    setBooking(null);
    setWaitlistEntry(null);
    setStep("slots");
  }

  function chooseRestaurant(id) {
    setRid(id);
    setUnknown(false);
    history.replaceState(null, "", "?r=" + encodeURIComponent(id));
    showSlots();
    setReload((n) => n + 1);
    window.scrollTo(0, 0);
  }

  function showRestaurants() {
    setRid(null);
    showSlots();
    history.replaceState(null, "", location.pathname);
  }

  // Closed by the staff for the whole day (holiday, private event...): nothing to book or wait for.
  const closedDay = taken.status === "ok" && av.isClosed(taken.held);
  const slots = open && taken.status === "ok" && !closedDay ? av.slots(rid, date, party, taken.held, area) : [];
  const free = slots.filter((s) => s.available).length;
  const allPast = slots.length > 0 && slots.every((s) => s.past);

  let slotsMsg;
  if (!dateOk) slotsMsg = t("msg.pickDate", { days: cfg.maxDaysAhead });
  else if (!open) slotsMsg = t("msg.closed", { date: formatDate(date) });
  else if (taken.status === "loading") slotsMsg = t("msg.loading");
  else if (taken.status === "network") slotsMsg = t("msg.network");
  else if (closedDay) slotsMsg = t("msg.closedDay", { date: formatDate(date) });
  else if (free) slotsMsg = formatDate(date) + " · " + guests(party);
  else if (allPast) slotsMsg = t("msg.noneLeftToday");
  else if (area) slotsMsg = t("msg.fullyBookedArea", { guests: guests(party), area: areaName(area) });
  else slotsMsg = t("msg.fullyBooked", { guests: guests(party) });

  const summary = atTime(date, selectedTime) + " · " + guests(party) + (area ? " · " + areaName(area) : "");

  function chooseTime(time) {
    setSelectedTime(time);
    setStep("details");
  }

  function openWaitlist() {
    // Reuse what the guest may have typed in the booking form.
    setWl((w) => ({
      ...w,
      time: "",
      name: w.name || details.name,
      phone: w.phone || details.phone,
      email: w.email || details.email,
    }));
    setStep("waitlist");
  }

  async function submitWaitlist(e) {
    e.preventDefault();
    setBusy(true);
    const entry = {
      restaurantId: rid,
      date,
      time: wl.time || null,
      partySize: party,
      name: wl.name.trim(),
      phone: wl.phone.trim(),
      email: wl.email.trim().toLowerCase(),
      notes: wl.notes.trim(),
    };
    try {
      await store.joinWaitlist(entry);
    } catch (err) {
      console.error(err);
      alert(t("msg.network"));
      return;
    } finally {
      setBusy(false);
    }
    setWaitlistEntry(entry);
    setWl(EMPTY_WAITLIST);
    setStep("waitlistDone");
  }

  async function submitBooking(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveBooking();
    } finally {
      setBusy(false);
    }
  }

  async function saveBooking() {
    const fields = {
      restaurantId: rid,
      date,
      time: selectedTime,
      partySize: party,
      name: details.name.trim(),
      phone: details.phone.trim(),
      email: details.email.trim().toLowerCase(),
      notes: details.notes.trim(),
      occasion: details.occasion,
      area,
      // Confirmation and reminder emails are written in this language.
      lang: getLang(),
    };
    let saved;
    try {
      // Fresh availability, in case the slot was taken since the list was drawn.
      const table = av.findTable(rid, selectedTime, party, await store.taken(rid, date), area);
      if (!table) throw new store.SlotTakenError();
      saved = await store.create({ ...fields, tableId: table.id });
    } catch (err) {
      if (err instanceof store.SlotTakenError) {
        alert(t("msg.slotTaken"));
        showSlots();
        setReload((n) => n + 1);
      } else {
        console.error(err);
        alert(t("msg.network"));
      }
      return;
    }
    setSelectedTime(null);
    setBooking(saved);
    setDetails(EMPTY_DETAILS);
    setStep("confirmation");
    prefillEmail();
  }

  const setD = (k) => ({ value: details[k], onChange: (e) => setDetails((d) => ({ ...d, [k]: e.target.value })) });
  const setW = (k) => ({ value: wl[k], onChange: (e) => setWl((w) => ({ ...w, [k]: e.target.value })) });
  const optional = <span className="muted">{t("f.optional")}</span>;

  const banner = (
    <section className="hero-banner">
      <div className="wrap">
        <p className="eyebrow">{t("hero.eyebrow")}</p>
        <h1>{t("hero.title")}</h1>
        <p className="hero-text">{t("hero.text")}</p>
        <WeatherBadge />
        <a className="btn hero-btn" href="#restaurants">{t("rest.title")}</a>
      </div>
    </section>
  );

  return (
    <Layout page="home" title={t("page.title") + " · " + cfg.restaurantName} banner={banner} footer>
      {!rid && <RestaurantList unknown={unknown} onChoose={chooseRestaurant} />}

      {rid && (
        <section className="card booking-card">
          <RestaurantHead rid={rid} onChoose={chooseRestaurant} onBack={showRestaurants} />

          {step === "slots" && (
            <>
              <form className="row" onSubmit={(e) => e.preventDefault()}>
                <label><span>{t("f.date")}</span>
                  <input type="date" required min={limits.min} max={limits.max} value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
                <label><span>{t("f.guests")}</span>
                  <select value={party} onChange={(e) => setParty(Number(e.target.value))}>
                    {Array.from({ length: cfg.maxPartySize }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{guests(n)}</option>)}
                  </select>
                </label>
                {/* A venue with a single area has nothing to choose. */}
                {areas.length > 1 && (
                  <label><span>{t("f.area")}</span>
                    <select value={area || ""} onChange={(e) => setAreaPick(e.target.value)}>
                      <option value="">{t("area.any")}</option>
                      {areas.map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
                    </select>
                  </label>
                )}
              </form>

              <div>
                <h2 className="step-title">{t("slots.title")}</h2>
                <p className="muted">{slotsMsg}</p>
                <div className="slots">
                  {slots.map((s) => (
                    <button key={s.time} type="button" className="slot" disabled={!s.available} onClick={() => chooseTime(s.time)}>{s.time}</button>
                  ))}
                </div>
                {/* Nothing to wait for once every time today has passed. */}
                {slots.length > 0 && !allPast && (
                  <div className={"waitlist-cta" + (free === 0 ? " prominent" : "")}>
                    <p>{t("wl.cta")}</p>
                    <button type="button" className="btn ghost" onClick={openWaitlist}>{t("wl.join")}</button>
                  </div>
                )}
              </div>
            </>
          )}

          {step === "waitlist" && (
            <form autoComplete="on" onSubmit={submitWaitlist}>
              <h2 className="step-title">{t("wl.title")}</h2>
              <p className="summary">{formatDate(date) + " · " + guests(party)}</p>
              <div className="grid">
                <label className="full"><span>{t("wl.time")}</span>
                  <select {...setW("time")}>
                    <option value="">{t("wl.anyTime")}</option>
                    {/* Free times can simply be booked, so offer only the busy ones. */}
                    {slots.filter((s) => !s.past && !s.available).map((s) => <option key={s.time} value={s.time}>{s.time}</option>)}
                  </select>
                </label>
                <label><span>{t("f.name")}</span>
                  <input type="text" name="name" ref={wlNameRef} required maxLength={80} {...setW("name")} />
                </label>
                <label><span>{t("f.phone")}</span>
                  <input type="tel" name="tel" required pattern={PHONE_PATTERN} {...setW("phone")} />
                </label>
                <label className="full"><span>{t("f.email")} {optional}</span>
                  <input type="email" name="email" {...setW("email")} />
                </label>
                <label className="full"><span>{t("f.notes")} {optional}</span>
                  <textarea rows={2} maxLength={300} {...setW("notes")} />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn ghost" onClick={showSlots}>{t("btn.back")}</button>
                <button type="submit" className="btn" disabled={busy}>{t("wl.submit")}</button>
              </div>
            </form>
          )}

          {step === "waitlistDone" && waitlistEntry && (
            <div className="confirmation">
              <div className="tick" aria-hidden="true">&#10003;</div>
              <h2>{t("wl.doneTitle")}</h2>
              <p>{t("wl.doneText", {
                when: waitlistEntry.time ? atTime(waitlistEntry.date, waitlistEntry.time) : t("wl.anyTimeOn", { date: formatDate(waitlistEntry.date) }),
                guests: guests(waitlistEntry.partySize),
                phone: waitlistEntry.phone,
              })}</p>
              <button type="button" className="btn" onClick={showSlots}>{t("btn.ok")}</button>
            </div>
          )}

          {step === "details" && (
            <form autoComplete="on" onSubmit={submitBooking}>
              <h2 className="step-title">{t("details.title")}</h2>
              <p className="summary">{summary}</p>
              <div className="grid">
                <label><span>{t("f.name")}</span>
                  <input type="text" name="name" ref={nameRef} required maxLength={80} {...setD("name")} />
                </label>
                <label><span>{t("f.phone")}</span>
                  <input type="tel" name="tel" required pattern={PHONE_PATTERN} {...setD("phone")} />
                </label>
                <label className="full"><span>{t("f.email")}</span>
                  <input type="email" name="email" required {...setD("email")} />
                </label>
                <label className="full"><span>{t("f.occasion")} {optional}</span>
                  <select {...setD("occasion")}>
                    <option value="">{t("occasion.none")}</option>
                    {Object.keys(cfg.occasions).map((k) => <option key={k} value={k}>{occasionLabel(k)}</option>)}
                  </select>
                </label>
                <label className="full"><span>{t("f.requests")} {optional}</span>
                  <textarea rows={3} maxLength={300} placeholder={t("f.requestsPh")} {...setD("notes")} />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn ghost" onClick={showSlots}>{t("btn.changeTime")}</button>
                <button type="submit" className="btn" disabled={busy}>{t("btn.confirm")}</button>
              </div>
            </form>
          )}

          {step === "confirmation" && booking && <Confirmation booking={booking} onNew={() => { showSlots(); setReload((n) => n + 1); }} />}
        </section>
      )}
    </Layout>
  );
}

function Confirmation({ booking, onNew }) {
  const r = av.restaurant(booking.restaurantId);
  return (
    <div className="confirmation">
      <div className="tick" aria-hidden="true">&#10003;</div>
      <h2>{t("conf.title")}</h2>
      <p><strong>{r ? local(r.name) + " · " + local(r.address) : restaurantName(booking.restaurantId)}</strong></p>
      <p>{t("conf.text", { name: booking.name, date: formatDate(booking.date), time: booking.time, guests: guests(booking.partySize) })}</p>
      {booking.occasion && <p>{occasionLabel(booking.occasion)}</p>}
      <p><span>{t("conf.refLabel")}</span> <strong className="ref">{booking.ref}</strong></p>
      <p className="muted"><span>{t("conf.keep")}</span> <a href="contact.html#find">{t("lookup.title")}</a></p>
      {booking.emailed && <p className="notice">{t("conf.emailed", { email: booking.email })}</p>}
      <div className="actions" style={{ justifyContent: "center" }}>
        <a className="btn ghost" href="account.html">{t("nav.myBookings")}</a>
        <button type="button" className="btn" onClick={onNew}>{t("btn.newBooking")}</button>
      </div>
    </div>
  );
}

mount(BookingPage);
