// One sign-in for everyone: works out who is signed in and draws the header link to match.
window.TB = window.TB || {};

TB.auth = (function () {
  const HOME = { staff: "admin.html", guest: "account.html" };
  const LABEL = { staff: "nav.staff", guest: "nav.myBookings" };

  // "staff", "guest" or null. Staff are checked first: in Supabase mode they have a guest email too.
  async function role() {
    try {
      if (await TB.store.isSignedIn()) return "staff";
      if (await TB.store.guestEmail()) return "guest";
    } catch (err) {
      console.error(err);
    }
    return null;
  }

  function home(r) {
    return HOME[r] || "login.html";
  }

  async function signOut() {
    await TB.store.signOut();
    await TB.store.guestSignOut();
    location.href = "index.html";
  }

  // Header: "Sign in" when signed out, otherwise a link to the person's own page and "Sign out".
  async function drawNav() {
    const link = document.getElementById("auth-link");
    const out = document.getElementById("auth-signout");
    if (!link) return;
    const r = await role();
    link.href = home(r);
    link.dataset.i18n = LABEL[r] || "nav.signIn";
    link.textContent = TB.i18n.t(link.dataset.i18n);
    if (out) {
      out.classList.toggle("hidden", !r);
      out.onclick = signOut;
    }
  }

  drawNav();

  return { role, home, signOut, drawNav };
})();
