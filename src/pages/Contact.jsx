// Contact page: a message form, the general phone and email, and finding a booking by code and
// email (without signing in) to see or cancel it. find.html sends visitors to the #find section.
import { useEffect, useState } from "react";
import { config } from "../shared/config.mjs";
import * as av from "../shared/availability.mjs";
import { t } from "../lib/i18n.js";
import * as store from "../lib/store.js";
import { atTime, errorKey, guests, local, occasionLabel, restaurantName, statusLabel, telHref } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import Message from "../components/Message.jsx";
import { mount } from "../main.jsx";

function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", phone: "", restaurantId: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const field = (k) => ({ value: f[k], onChange: (e) => setF((x) => ({ ...x, [k]: e.target.value })) });

  // A signed-in visitor shouldn't have to type their email again.
  useEffect(() => {
    store.guestEmail().then((email) => {
      if (email) setF((x) => (x.email ? x : { ...x, email }));
    }).catch(() => {
      // Not signed in or offline: the field just stays empty.
    });
  }, []);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await store.sendMessage({
        name: f.name.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        restaurantId: f.restaurantId,
        message: f.message.trim(),
      });
      setF((x) => ({ ...x, message: "" }));
      setMsg({ cls: "notice", key: "contact.sent" });
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: errorKey(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>{t("contact.formTitle")}</h2>
      <form className="login-form" autoComplete="on" onSubmit={send}>
        <label><span>{t("f.name")}</span>
          <input type="text" name="name" required maxLength={80} autoComplete="name" {...field("name")} />
        </label>
        <label><span>{t("f.email")}</span>
          <input type="email" name="email" required autoComplete="email" {...field("email")} />
        </label>
        <label><span>{t("f.phone")} <span className="muted">{t("f.optional")}</span></span>
          <input type="tel" name="tel" pattern="[0-9+\(\)\-\s]{6,20}" autoComplete="tel" {...field("phone")} />
        </label>
        <label><span>{t("contact.restaurant")}</span>
          <select {...field("restaurantId")}>
            <option value="">{t("contact.anyRestaurant")}</option>
            {config.restaurants.flatMap((r) => av.branches(r.id)).map((p) => (
              <option key={p.id} value={p.id}>{restaurantName(p.id)}</option>
            ))}
          </select>
        </label>
        <label><span>{t("contact.message")}</span>
          <textarea rows={5} required maxLength={2000} {...field("message")} />
        </label>
        <button type="submit" className="btn" disabled={busy}>{t("contact.send")}</button>
      </form>
      <Message msg={msg} />
    </section>
  );
}

function BookingBox({ b, onCancel }) {
  const r = av.restaurant(b.restaurantId);
  return (
    <div className="booking-box">
      <p>
        {t("lbl.restaurant")} <strong>{r ? local(r.name) : b.restaurantId}</strong>
        {r && <><br /><span className="small muted">{local(r.address)}</span></>}
      </p>
      <p><strong>{atTime(b.date, b.time)}</strong> · {guests(b.partySize)}</p>
      <p>{t("lbl.name")} {b.name}</p>
      {b.occasion && <p>{t("lbl.occasion")} {occasionLabel(b.occasion)}</p>}
      {b.notes && <p>{t("lbl.notes")} {b.notes}</p>}
      <p>{t("lbl.status")} <span className={"badge " + b.status}>{statusLabel(b.status)}</span></p>
      {b.status !== "cancelled" && <button type="button" className="btn danger" onClick={onCancel}>{t("btn.cancelBooking")}</button>}
    </div>
  );
}

// Find a booking by its code and email, and cancel it.
function FindBooking() {
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  // null before the first search, then {booking} or {error: key}.
  const [result, setResult] = useState(null);

  async function lookup() {
    try {
      const booking = await store.find(ref.trim(), email.trim());
      setResult(booking ? { booking } : { error: "lookup.notFound" });
    } catch (err) {
      setResult({ error: "msg.network" });
    }
  }

  async function cancel() {
    if (!confirm(t("confirmCancel"))) return;
    try {
      await store.cancel(ref.trim(), email.trim());
    } catch (err) {
      alert(t("msg.network"));
      return;
    }
    lookup();
  }

  return (
    <section id="find" className="card find-card">
      <h2>{t("lookup.title")}</h2>
      <form className="login-form" onSubmit={(e) => { e.preventDefault(); lookup(); }}>
        <label><span>{t("lookup.ref")}</span>
          <input type="text" required maxLength={6} placeholder={t("lookup.refPh")} className="upper" value={ref} onChange={(e) => setRef(e.target.value)} />
        </label>
        <label><span>{t("f.email")}</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" className="btn">{t("btn.find")}</button>
      </form>
      {result && (result.error
        ? <p className="error">{t(result.error)}</p>
        : <BookingBox b={result.booking} onCancel={cancel} />)}
    </section>
  );
}

function ContactPage() {
  const c = config.contact || {};
  return (
    <Layout page="contact" title={t("contact.title") + " · " + config.restaurantName}>
      <section className="hero">
        <h1>{t("contact.title")}</h1>
        <p>{t("contact.intro")}</p>
      </section>

      <div className="contact-grid">
        <ContactForm />
        {(c.phone || c.email) && (
          <section className="card">
            <h2>{t("contact.direct")}</h2>
            <p><span className="muted">{t("f.phone")}</span><br /><a className="contact-big" href={telHref(c.phone)}>{c.phone}</a></p>
            <p><span className="muted">{t("f.email")}</span><br /><a className="contact-big" href={"mailto:" + (c.email || "")}>{c.email}</a></p>
            <p className="muted small">{t("contact.replyNote")}</p>
          </section>
        )}
      </div>

      <FindBooking />
    </Layout>
  );
}

mount(ContactPage);
