// Sign-in page for everyone: email + password (staff and guests), an emailed link
// for guests without a password, and sign-up for new guests.
import { useEffect, useRef, useState } from "react";
import { config } from "../shared/config.mjs";
import { t } from "../lib/i18n.js";
import * as auth from "../lib/auth.js";
import * as store from "../lib/store.js";
import { errorKey } from "../lib/ui.js";
import Layout from "../components/Layout.jsx";
import Message from "../components/Message.jsx";
import { mount } from "../main.jsx";

// Read once at load: the emailed link's token, then removed from the address bar.
const linkToken = new URLSearchParams(location.search).get("token");
if (linkToken) history.replaceState(null, "", location.pathname);

// Opened from an emailed sign-in or sign-up link: use it up and go on signed in.
// Returns an error key to show, or null; redirects when signed in.
async function checkStart() {
  if (linkToken) {
    try {
      const r = await store.useEmailLink(linkToken);
      if (r) {
        location.replace(auth.home(r));
        return "redirect";
      }
      return "login.linkExpired";
    } catch (err) {
      console.error(err);
      return "msg.network";
    }
  }
  // Already signed in: go straight to the right page.
  const r = await auth.role();
  if (r) {
    location.replace(auth.home(r));
    return "redirect";
  }
  return null;
}

// Started once per page load, outside React, so the one-time link token is never sent twice.
const start = checkStart();

function LoginPage() {
  const [ready, setReady] = useState(false);
  // "signin" or "signup".
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // "Remember me": stay signed in after the browser is closed. On by default, as before.
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const emailRef = useRef(null);
  const signup = mode === "signup";

  useEffect(() => {
    start.then((res) => {
      if (res === "redirect") return;
      if (res) setMsg({ cls: "error", key: res });
      setReady(true);
    });
  }, []);

  function switchMode() {
    setMode(signup ? "signin" : "signup");
    setMsg(null);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (signup) await signUp();
      else await signIn();
    } finally {
      setBusy(false);
    }
  }

  async function signIn() {
    let r;
    try {
      r = await store.passwordSignIn(email, password, remember);
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: errorKey(err) });
      return;
    }
    if (r) location.href = auth.home(r);
    else setMsg({ cls: "error", key: "login.wrong" });
  }

  async function signUp() {
    const address = email.trim();
    if (password.length < 6) {
      setMsg({ cls: "error", key: "pw.short" });
      return;
    }
    let res;
    try {
      res = await store.signUp(address, password);
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: errorKey(err) });
      return;
    }
    if (res.exists) setMsg({ cls: "error", key: "login.exists" });
    else setMsg({ cls: "notice", key: "login.confirmSent", params: { email: address } });
  }

  // Guests without a password: only the email field is needed.
  async function sendLink() {
    if (!emailRef.current.reportValidity()) return;
    const address = email.trim();
    setLinkBusy(true);
    setMsg(null);
    try {
      await store.sendSignInLink(address);
      setMsg({ cls: "notice", key: "acc.linkSent", params: { email: address } });
    } catch (err) {
      console.error(err);
      setMsg({ cls: "error", key: errorKey(err, "acc.sendFailed") });
    } finally {
      setLinkBusy(false);
    }
  }

  const title = signup ? "login.signupTitle" : "login.title";
  return (
    <Layout page="login" title={t(title) + " · " + config.restaurantName}>
      {ready && (
        <section className="card narrow">
          <h2>{t(title)}</h2>
          <p className="muted">{t(signup ? "login.signupIntro" : "login.intro")}</p>
          <form className="login-form" onSubmit={submit}>
            <label><span>{t("f.email")}</span>
              <input type="email" ref={emailRef} required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label><span>{t("f.password")}</span>
              {/* New passwords need at least 6 characters; existing ones are checked by the server. */}
              <input type="password" required autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 6 : undefined}
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {!signup && (
              <label className="check">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>{t("login.remember")}</span>
              </label>
            )}
            <button type="submit" className="btn" disabled={busy}>{t(signup ? "login.create" : "btn.signIn")}</button>
          </form>
          <Message msg={msg} />
          {!signup && (
            <p className="small"><span>{t("login.noPassword")}</span>{" "}
              <button type="button" className="link-btn" disabled={linkBusy} onClick={sendLink}>{t("acc.sendLink")}</button></p>
          )}
          <p className="small"><button type="button" className="link-btn" onClick={switchMode}>{t(signup ? "login.toSignin" : "login.toSignup")}</button></p>
        </section>
      )}
    </Layout>
  );
}

mount(LoginPage);
