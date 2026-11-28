// Contact page: a message form, the general phone and email, and every restaurant and branch
// with its address and phone.
import { useEffect, useState } from "react";
import { config } from "../shared/config.mjs";
import * as av from "../shared/availability.mjs";
import { t } from "../lib/i18n.js";
import * as store from "../lib/store.js";
import { cityName, cuisineName, errorKey, local, restaurantName, telHref } from "../lib/ui.js";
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

      <section>
        <h2 className="section-title">{t("contact.venues")}</h2>
        <div className="venue-grid">
          {config.restaurants.map((r) => (
            <article key={r.id} className="card venue-card">
              <h3>{local(r.name)}</h3>
              <p className="muted small">{cuisineName(r.cuisine)}</p>
              <ul className="venue-places">
                {av.branches(r.id).map((p) => (
                  <li key={p.id}>
                    <span className="venue-city">{cityName(p.city)}</span>
                    <span className="venue-address">{local(p.address)}</span>
                    {p.phone && <a className="venue-phone" href={telHref(p.phone)}>{p.phone}</a>}
                    <a className="btn small ghost" href={"index.html?r=" + encodeURIComponent(p.id)}>{t("contact.book")}</a>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </Layout>
  );
}

mount(ContactPage);
