// Talks to the Table & Book server (server/server.js). Everything else uses TB.store only.
// Every method returns a Promise; network and server errors are thrown.
window.TB = window.TB || {};

TB.store = (function () {
  // Error thrown when the chosen table was taken by someone else meanwhile.
  class SlotTakenError extends Error {}

  // GET without a body, POST with one. Errors carry the HTTP status and the server's error code.
  async function api(path, body) {
    const res = await fetch("/api/" + path, body === undefined
      ? { credentials: "same-origin" }
      : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "http_" + res.status);
      err.status = res.status;
      err.code = data.error;
      throw err;
    }
    return data;
  }

  function q(restaurantId, date) {
    return "?restaurant=" + encodeURIComponent(restaurantId) + "&date=" + encodeURIComponent(date);
  }

  // Who is signed in, asked once per page.
  let me = null;
  function whoAmI() {
    if (!me) me = api("me").catch((err) => { me = null; throw err; });
    return me;
  }

  return {
    SlotTakenError,
    async taken(restaurantId, date) {
      return api("taken" + q(restaurantId, date));
    },
    // The server picks the table; the reply says whether a confirmation email went out.
    async create(booking) {
      try {
        return await api("bookings", booking);
      } catch (err) {
        if (err.code === "slot_taken") throw new SlotTakenError();
        throw err;
      }
    },
    async find(ref, email) {
      return (await api("bookings/find", { ref, email })).booking;
    },
    async cancel(ref, email) {
      return (await api("bookings/cancel", { ref, email })).ok;
    },
    async listForDate(restaurantId, date) {
      return api("staff/bookings" + q(restaurantId, date));
    },
    // {venueId: {bookings, guests, waiting}} for one day at every restaurant and branch. No sign-in needed.
    async summary(date) {
      return api("summary?date=" + encodeURIComponent(date));
    },
    async setStatus(ref, status) {
      await api("staff/bookings/" + encodeURIComponent(ref) + "/status", { status });
    },
    // One password sign-in for everyone: returns "staff", "guest", or null for a wrong email or password.
    async passwordSignIn(email, password) {
      try {
        const { role } = await api("auth/signin", { email, password });
        me = null;
        return role;
      } catch (err) {
        if (err.status === 401) return null;
        throw err;
      }
    },
    // Returns {exists} for an address that already has a password, else {sent}: a confirmation email went out.
    async signUp(email, password) {
      return api("auth/signup", { email, password, lang: TB.i18n.lang });
    },
    async sendSignInLink(email) {
      await api("auth/link", { email, lang: TB.i18n.lang });
    },
    // Signs in with the token from an emailed link. Returns the role, or null if the link is used up or expired.
    async useEmailLink(token) {
      try {
        const { role } = await api("auth/verify", { token });
        me = null;
        return role;
      } catch (err) {
        if (err.code === "link_expired") return null;
        throw err;
      }
    },
    async setPassword(password) {
      await api("auth/password", { password });
    },
    async isSignedIn() {
      return (await whoAmI()).role === "staff";
    },
    // Staff have an email too, so they also count as signed in here.
    async guestEmail() {
      return (await whoAmI()).email;
    },
    async signOut() {
      await api("auth/signout", {});
      me = null;
    },
    async guestSignOut() {
      if ((await whoAmI()).email) await this.signOut();
    },
    async myBookings() {
      return api("my-bookings");
    },
    // Waitlist entries: {id, restaurantId, date, time (null = any time), partySize, name, phone, email, notes, status}.
    async joinWaitlist(entry) {
      return (await api("waitlist", entry)).id;
    },
    async waitlistForDate(restaurantId, date) {
      return api("staff/waitlist" + q(restaurantId, date));
    },
    // Staff only: the customer database. Each record: {id, name, phone, email, contactPref, lang, birthday,
    // notes, lastContacted, createdAt, bookings, cancelled, waitlist, lastDate, restaurants, history}.
    async customers() {
      return api("staff/customers");
    },
    // Creates a record, or updates it when id is given. Returns the saved record.
    async saveCustomer(id, fields) {
      return api("staff/customers" + (id ? "/" + id : ""), fields);
    },
    async markContacted(id) {
      return api("staff/customers/" + id + "/contacted", {});
    },
    async deleteCustomer(id) {
      await api("staff/customers/" + id + "/delete", {});
    },
    async setWaitlistStatus(id, status) {
      await api("staff/waitlist/" + id + "/status", { status });
    },
  };
})();
