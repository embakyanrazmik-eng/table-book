// Client page: a signed-in guest sees and cancels their own bookings, and sets a password.
import { useCallback, useEffect, useState } from "react";
import { config } from "../shared/config.mjs";
import * as av from "../shared/availability.mjs";
import { t } from "../lib/i18n.js";
import * as store from "../lib/store.js";
import { atTime, guests, occasionLabel, restaurantName, statusLabel } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import Message from "../components/Message.jsx";
import { mount } from "../main.jsx";

function BookingItem({ b, today, onCancel }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="booking-box">
      <p><strong>{restaurantName(b.restaurantId)}</strong></p>
      <p>{atTime(b.date, b.time)} · {guests(b.partySize)}{b.occasion && " · " + occasionLabel(b.occasion)}</p>
      <p className="small muted">{t("lbl.code")} <span className="mono">{b.ref}</span>{b.notes ? " · " + b.notes : ""}</p>
      <p><span className={"badge " + b.status}>{statusLabel(b.status)}</span></p>
      {b.status === "confirmed" && b.date >= today && (
        <button type="button" className="btn danger small" disabled={busy}
          onClick={async () => { setBusy(true); await onCancel(b.ref); setBusy(false); }}>{t("btn.cancel")}</button>
      )}
    </div>
  );
}

// Guests who came in by email link can add a password, or change the one they have.
function PasswordBox({ email }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function save(e) {
    e.preventDefault();
    if (password.length < 6) {
      setMsg({ cls: "error", key: "pw.short" });
      return;
    }
    setBusy(true);
    try {
      await store.setPassword(password);
      setMsg({ cls: "notice", key: "pw.saved" });
      setPassword("");
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: "msg.network" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card narrow">
      <h2>{t("f.password")}</h2>
      <p className="muted">{t("pw.intro")}</p>
      <form className="login-form" onSubmit={save}>
        {/* Lets password managers save the new password under the right address. */}
        <input type="email" autoComplete="username" hidden readOnly value={email} />
        <label><span>{t("f.newPassword")}</span>
          <input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={busy}>{t("pw.save")}</button>
      </form>
      <Message msg={msg} />
    </section>
  );
}

function AccountPage() {
  const [email, setEmail] = useState(null);
  // null while loading, then the list, or "error".
  const [list, setList] = useState(null);

  const load = useCallback(async () => {
    let me;
    try {
      me = await store.guestEmail();
    } catch (err) {
      me = null;
    }
    // Signing in happens on the shared sign-in page.
    if (!me) {
      location.replace("login.html");
      return;
    }
    setEmail(me);
    try {
      setList(await store.myBookings());
    } catch (err) {
      setList("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(ref) {
    if (!confirm(t("confirmCancel"))) return;
    try {
      await store.cancel(ref, email);
    } catch (err) {
      alert(t("msg.network"));
    }
    await load();
  }

  const today = av.isoDate(new Date());
  let bookings = null;
  if (list === "error") {
    bookings = <p className="error">{t("msg.network")}</p>;
  } else if (list && list.length === 0) {
    bookings = <p className="muted">{t("acc.empty")}</p>;
  } else if (list) {
    const key = (b) => b.date + " " + b.time;
    const isUpcoming = (b) => b.date >= today && b.status !== "cancelled";
    const upcoming = list.filter(isUpcoming).sort((a, b) => key(a).localeCompare(key(b)));
    const past = list.filter((b) => !isUpcoming(b)).sort((a, b) => key(b).localeCompare(key(a)));
    const items = (xs) => xs.map((b) => <BookingItem key={b.ref} b={b} today={today} onCancel={cancel} />);
    bookings = (
      <>
        {upcoming.length > 0 && <><h3 className="step-title">{t("acc.upcoming")}</h3>{items(upcoming)}</>}
        {past.length > 0 && <><h3 className="step-title">{t("acc.past")}</h3>{items(past)}</>}
      </>
    );
  }

  return (
    <Layout page="login" title={t("nav.myBookings") + " · " + config.restaurantName}>
      {email && (
        <>
          <section className="hero">
            <h1>{t("nav.myBookings")}</h1>
            <p><span>{t("acc.signedInAs")}</span> <strong>{email}</strong></p>
          </section>
          <section className="card">
            <a className="btn" href="index.html">{t("btn.newBooking")}</a>
            <div>{bookings}</div>
          </section>
          <PasswordBox email={email} />
        </>
      )}
    </Layout>
  );
}

mount(AccountPage);
