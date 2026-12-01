// Find a booking by code and email without signing in, and cancel it.
import { useState } from "react";
import { config } from "../shared/config.mjs";
import * as av from "../shared/availability.mjs";
import { t } from "../lib/i18n.js";
import * as store from "../lib/store.js";
import { atTime, guests, local, occasionLabel, statusLabel } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import { mount } from "../main.jsx";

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

function FindPage() {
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
    <Layout page="find" title={t("lookup.title") + " · " + config.restaurantName}>
      <section className="card narrow">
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
    </Layout>
  );
}

mount(FindPage);
