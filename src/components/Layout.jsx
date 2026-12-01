// The frame every page shares: header with navigation, sign-in link, theme and language switches.
import { useEffect } from "react";
import { config } from "../shared/config.mjs";
import { LANGS, setLang, t, useLang } from "../lib/i18n.js";
import { home, signOut, useRole } from "../lib/auth.js";
import { toggleTheme, useTheme } from "../lib/theme.js";
import "../styles.css";

const LINK_LABEL = { staff: "nav.staff", guest: "nav.myBookings" };

function ThemeToggle() {
  const dark = useTheme() === "dark";
  const label = t(dark ? "theme.toLight" : "theme.toDark");
  // The button offers the other theme: a moon in light mode, a sun in dark mode (see styles.css).
  return (
    <button type="button" className="theme-toggle" aria-pressed={dark} aria-label={label} title={label} onClick={toggleTheme}>
      <svg className="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      <svg className="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    </button>
  );
}

function LangSwitch() {
  const lang = useLang();
  return (
    <div className="lang-switch" role="group" aria-label="Language / Լեզու / Язык">
      {Object.entries(LANGS).map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-pressed={code === lang} onClick={() => setLang(code)}>{label}</button>
      ))}
    </div>
  );
}

// `page` marks the current link. `signOutButton` replaces the default "Sign out" button: {visible, onClick}.
// `title` is the browser tab title, `wide` widens the main column, `footer` shows the photo credits,
// `banner` is drawn full width between the header and the main column.
export default function Layout({ page, title, wide, footer, banner, signOutButton, children }) {
  useLang();
  const { role } = useRole();

  useEffect(() => {
    document.title = title;
  }, [title]);

  const current = (name) => (page === name ? "page" : undefined);
  const out = signOutButton || { visible: !!role, onClick: signOut };

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <a className="brand" href="index.html">{config.restaurantName}</a>
          <nav>
            <a href="index.html" aria-current={current("home")}>{t("nav.home")}</a>
            {/* "Sign in / Sign up" when signed out, "My bookings" for a guest. Staff have the fixed admin link. */}
            <a href={home(role)} aria-current={current("login")} className={role === "staff" ? "hidden" : undefined}>
              {t(LINK_LABEL[role] || "nav.signInUp")}
            </a>
            <a href="find.html" aria-current={current("find")}>{t("nav.find")}</a>
            <a href="contact.html" aria-current={current("contact")}>{t("nav.contact")}</a>
            <a href="admin.html" aria-current={current("admin")}>{t("nav.staff")}</a>
            <a href="customers.html" aria-current={current("customers")}>{t("nav.customers")}</a>
            {out.visible && <button type="button" className="nav-btn" onClick={out.onClick}>{t("btn.signOut")}</button>}
            <ThemeToggle />
            <LangSwitch />
          </nav>
        </div>
      </header>

      {banner}

      <main className={"wrap" + (wide ? " wide" : "")}>{children}</main>

      {footer && (
        <footer className="site-footer">
          <div className="wrap">
            <span>{config.restaurantName}</span>
            <span className="muted small">{t("footer.photos")} <a href="https://unsplash.com" rel="noopener">Unsplash</a></span>
          </div>
        </footer>
      )}
    </>
  );
}
