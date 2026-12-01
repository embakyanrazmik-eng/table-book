// Staff-only sign-in, used by the admin panel and the customers page. Only staff accounts get in:
// a guest's correct password is not enough, they are signed straight back out, so a guest session
// never stays behind on these pages.
import { useEffect, useRef, useState } from "react";
import { t } from "../lib/i18n.js";
import { refreshRole } from "../lib/auth.js";
import * as store from "../lib/store.js";
import { errorKey } from "../lib/ui.js";
import Message from "./Message.jsx";

// `keys` names the texts: {title, intro, notStaff}. `onSignedIn` runs once a staff member is in.
export default function StaffSignIn({ keys, onSignedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const emailRef = useRef(null);

  useEffect(() => {
    emailRef.current.focus();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await store.passwordSignIn(email, password);
      if (r === "staff") {
        await refreshRole();
        onSignedIn();
        return;
      }
      if (r === "guest") {
        await store.signOut();
        setMsg({ cls: "error", key: keys.notStaff });
      } else {
        setMsg({ cls: "error", key: "login.wrong" });
      }
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: errorKey(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card narrow">
      <h2>{t(keys.title)}</h2>
      <p className="muted">{t(keys.intro)}</p>
      <form className="login-form" onSubmit={submit}>
        <label><span>{t("f.email")}</span>
          <input type="email" ref={emailRef} required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label><span>{t("f.password")}</span>
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={busy}>{t("btn.signIn")}</button>
      </form>
      <Message msg={msg} />
    </section>
  );
}
