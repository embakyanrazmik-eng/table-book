// Customers (staff only): the guest database. Staff look people up, keep their details and notes,
// and get in touch by phone, SMS, WhatsApp, Viber, Telegram or email.
import { useEffect, useRef, useState } from "react";
import { config } from "../shared/config.mjs";
import { getLang, t } from "../lib/i18n.js";
import * as auth from "../lib/auth.js";
import * as store from "../lib/store.js";
import { guests, restaurantName, statusLabel } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import StaffSignIn from "../components/StaffSignIn.jsx";
import { mount } from "../main.jsx";

const PREFS = ["phone", "sms", "whatsapp", "viber", "telegram", "email"];

// ---------- Contact links ----------

// Phone in international digits for messenger links: "091 23 45 67" (Armenia) → "37491234567".
function intl(phone) {
  const raw = String(phone || "").trim();
  const d = raw.replace(/[^0-9]/g, "");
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

function ContactLink({ pref, c, cls }) {
  const href = contactLink(pref, c);
  if (!href) return null;
  const external = href.startsWith("https:") ? { target: "_blank", rel: "noopener" } : {};
  return <a className={cls} href={href} {...external}>{t("pref." + pref)}</a>;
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

function CustomerRow({ c, onOpen }) {
  const extra = [];
  if (c.cancelled) extra.push(t("cust.cancelled", { n: c.cancelled }));
  if (c.waitlist) extra.push(t("cust.waitlist", { n: c.waitlist }));
  return (
    <tr>
      <td>
        <button type="button" className="link-btn" onClick={onOpen}><strong>{c.name}</strong></button>
        {birthdaySoon(c.birthday) && <> <span className="badge waiting" title={shortDate(c.birthday)}>🎂 {t("cust.bdaySoon")}</span></>}
        {c.notes && <div className="muted small cust-note">{c.notes}</div>}
      </td>
      <td className="small">
        {c.phone && <a href={"tel:+" + intl(c.phone)}>{c.phone}</a>}
        {c.phone && c.email && <br />}
        {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
      </td>
      <td>{c.contactPref ? <ContactLink pref={c.contactPref} c={c} cls="badge contacted" /> : <span className="muted">—</span>}</td>
      <td>{c.bookings}{extra.length > 0 && <div className="muted small">{extra.join(", ")}</div>}</td>
      <td className="nowrap">{c.lastDate ? shortDate(c.lastDate) : <span className="muted">—</span>}</td>
      <td className="nowrap">{c.lastContacted ? shortDate(c.lastContacted) : <span className="muted">{t("cust.never")}</span>}</td>
      <td><button type="button" className="btn ghost small" onClick={onOpen}>{t("cust.open")}</button></td>
    </tr>
  );
}

// ---------- Dialog: every detail, quick contact links, booking history ----------

function formFrom(c) {
  return {
    name: c ? c.name : "",
    phone: c ? c.phone : "",
    email: c ? c.email : "",
    contactPref: c ? c.contactPref : "",
    lang: c ? c.lang : getLang(),
    birthday: c ? c.birthday : "",
    notes: c ? c.notes : "",
  };
}

// `record` is the saved customer, or null for a new one. `onSaved` / `onDeleted` update the list.
function CustomerDialog({ record, onClose, onSaved, onDeleted }) {
  const [c, setC] = useState(record);
  const [f, setF] = useState(() => formFrom(record));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const field = (k) => ({ value: f[k], onChange: (e) => setF((x) => ({ ...x, [k]: e.target.value })) });

  useEffect(() => {
    dialogRef.current.showModal();
    nameRef.current.focus();
  }, []);

  async function save(e) {
    e.preventDefault();
    if (!f.phone.trim() && !f.email.trim()) return setMsg("cust.needContact");
    setBusy(true);
    setMsg(null);
    try {
      onSaved(await store.saveCustomer(c && c.id, f));
      onClose();
    } catch (err) {
      console.error(err);
      setMsg(
        err.code === "customer_exists" ? "cust.exists" :
        err.code === "email" ? "cust.badEmail" :
        err.code === "phone" ? "cust.badPhone" :
        err.status === 400 ? "cust.badInput" : "msg.network");
    } finally {
      setBusy(false);
    }
  }

  async function markContacted() {
    try {
      const saved = await store.markContacted(c.id);
      setC(saved);
      onSaved(saved);
    } catch (err) {
      console.error(err);
      setMsg("msg.network");
    }
  }

  async function remove() {
    if (!confirm(t("cust.confirmDelete", { name: c.name }))) return;
    try {
      await store.deleteCustomer(c.id);
      onDeleted(c.id);
      onClose();
    } catch (err) {
      console.error(err);
      setMsg("msg.network");
    }
  }

  // The preferred way first, highlighted.
  const order = c && c.contactPref ? [c.contactPref, ...PREFS.filter((p) => p !== c.contactPref)] : PREFS;
  const hasLinks = c && order.some((p) => contactLink(p, c));
  const hist = c ? c.history : [];

  return (
    // Escape closes the dialog through its cancel event, which goes through onClose like the buttons.
    <dialog className="cust-dialog" ref={dialogRef} aria-labelledby="cust-dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form method="dialog" onSubmit={save}>
        <div className="cust-dialog-head">
          <h2 id="cust-dialog-title">{c ? c.name : t("cust.addTitle")}</h2>
          <button type="button" className="cust-x" aria-label={t("menu.close")} onClick={onClose}>&times;</button>
        </div>

        {hasLinks && (
          <div className="cust-contact-bar">
            {order.map((p) => <ContactLink key={p} pref={p} c={c} cls={"btn small " + (p === c.contactPref ? "" : "ghost")} />)}
          </div>
        )}

        <div className="grid">
          <label className="full"><span>{t("f.name")}</span>
            <input type="text" ref={nameRef} required maxLength={80} {...field("name")} />
          </label>
          <label><span>{t("f.phone")}</span>
            <input type="tel" maxLength={20} placeholder="+374 ..." {...field("phone")} />
          </label>
          <label><span>{t("f.email")}</span>
            <input type="email" maxLength={200} {...field("email")} />
          </label>
          <label><span>{t("cust.pref")}</span>
            <select {...field("contactPref")}>
              <option value="">{t("pref.none")}</option>
              {PREFS.map((p) => <option key={p} value={p}>{t("pref." + p)}</option>)}
            </select>
          </label>
          <label><span>{t("cust.lang")}</span>
            <select {...field("lang")}>
              <option value="hy">Հայերեն</option>
              <option value="ru">Русский</option>
            </select>
          </label>
          <label><span>{t("cust.birthday")}</span>
            <input type="date" {...field("birthday")} />
          </label>
          <label className="full"><span>{t("f.notes")}</span>
            <textarea rows={3} maxLength={1000} placeholder={t("cust.notesPh")} {...field("notes")} />
          </label>
        </div>
        <p className="error">{msg ? t(msg) : ""}</p>

        {c && (
          <div className="cust-contacted">
            <span className="muted">{c.lastContacted ? t("cust.lastContactedOn", { date: shortDate(c.lastContacted) }) : t("cust.neverContacted")}</span>
            <button type="button" className="btn ghost small" onClick={markContacted}>{t("cust.markContacted")}</button>
          </div>
        )}

        {hist.length > 0 && (
          <div>
            <h3 className="step-title">{t("cust.history")}</h3>
            <div className="table-scroll">
              <table className="list">
                <tbody>
                  {hist.map((h, i) => (
                    <tr key={i}>
                      <td className="nowrap">{shortDate(h.date)}{h.time ? " " + h.time : ""}</td>
                      <td className="small">{restaurantName(h.restaurantId)}</td>
                      <td>{guests(h.partySize)}</td>
                      <td><span className={"badge " + h.status}>{h.kind === "waitlist" ? t("cust.wlEntry") : statusLabel(h.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="cust-dialog-foot">
          {c && <button type="button" className="btn danger" onClick={remove}>{t("cust.delete")}</button>}
          <span className="spacer"></span>
          <button type="button" className="btn ghost" onClick={onClose}>{t("cust.cancel")}</button>
          <button type="submit" className="btn" disabled={busy}>{t("cust.save")}</button>
        </div>
      </form>
    </dialog>
  );
}

// ---------- Page ----------

function CustomerList() {
  // null while loading, then the records, or "error".
  const [list, setList] = useState(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  // The dialog: {record} with the record open in it (null for a new one), or null when closed.
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    store.customers().then(setList, (err) => {
      console.error(err);
      setList("error");
    });
  }, []);

  // Replaces or adds the record in the list after the server saved it.
  function put(saved) {
    setList((xs) => (xs.some((c) => c.id === saved.id) ? xs.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...xs]));
  }

  const records = Array.isArray(list) ? list : [];
  const q = query.trim().toLowerCase();
  const shown = records.filter((c) => matches(c, q)).sort(SORTS[sort] || SORTS.recent);

  return (
    <div>
      <div className="hero">
        <h1>{t("cust.title")}</h1>
        <p>{t("cust.sub")}</p>
      </div>

      <section className="card">
        <div className="row between cust-toolbar">
          <div className="row">
            <label className="cust-search"><span>{t("cust.search")}</span>
              <input type="search" placeholder={t("cust.searchPh")} autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <label><span>{t("cust.sort")}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">{t("cust.sortRecent")}</option>
                <option value="name">{t("cust.sortName")}</option>
                <option value="visits">{t("cust.sortVisits")}</option>
                <option value="contacted">{t("cust.sortContacted")}</option>
              </select>
            </label>
          </div>
          <div className="row">
            <p className="muted">{Array.isArray(list) ? t("cust.count", { n: shown.length, total: records.length }) : ""}</p>
            <button type="button" className="btn" onClick={() => setDialog({ record: null })}>{t("cust.add")}</button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="list cust-table">
            <thead>
              <tr>
                <th>{t("f.name")}</th><th>{t("th.contact")}</th><th>{t("cust.pref")}</th>
                <th>{t("cust.visits")}</th><th>{t("cust.last")}</th>
                <th>{t("cust.lastContacted")}</th><th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => <CustomerRow key={c.id} c={c} onOpen={() => setDialog({ record: c })} />)}
            </tbody>
          </table>
        </div>
        {list === "error" && <p className="muted">{t("cust.error")}</p>}
        {Array.isArray(list) && shown.length === 0 && <p className="muted">{records.length ? t("cust.noMatch") : t("cust.empty")}</p>}
      </section>

      {dialog && (
        <CustomerDialog record={dialog.record} onClose={() => setDialog(null)} onSaved={put}
          onDeleted={(id) => setList((xs) => xs.filter((c) => c.id !== id))} />
      )}
    </div>
  );
}

function CustomersPage() {
  // Guests' names and contacts: the page has its own sign-in, for staff accounts only.
  // null while checking, then whether a staff member is signed in.
  const [signedIn, setSignedIn] = useState(null);

  useEffect(() => {
    auth.role().then((r) => setSignedIn(r === "staff"));
  }, []);

  return (
    <Layout page="customers" title={t("cust.title") + " · " + config.restaurantName} wide>
      {signedIn === false && (
        <StaffSignIn keys={{ title: "cust.loginTitle", intro: "cust.loginIntro", notStaff: "cust.notStaff" }} onSignedIn={() => setSignedIn(true)} />
      )}
      {signedIn && <CustomerList />}
    </Layout>
  );
}

mount(CustomersPage);
