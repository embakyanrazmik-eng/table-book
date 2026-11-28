// Talks to the Table & Book server (server/server.js). Everything else uses TB.store only.
// Every method returns a Promise; network and server errors are thrown.
window.TB = window.TB || {};

TB.store = (function () {
  // Error thrown when the chosen table was taken by someone else meanwhile.
  class SlotTakenError extends Error {}

  // After sign-in the server returns a JWT and the user; both are kept in localStorage.
  const TOKEN_KEY = "tablebook.token";
  const USER_KEY = "tablebook.user";

  function saved(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function saveAuth(reply) {
    try {
      localStorage.setItem(TOKEN_KEY, reply.token);
      localStorage.setItem(USER_KEY, JSON.stringify(reply.user));
    } catch (e) {
      // Storage blocked: the sign-in won't last past this page.
    }
  }

  function clearAuth() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (e) {
      // Nothing stored.
    }
  }

  // GET without a body, POST with one. Errors carry the HTTP status and the server's error code.
  async function api(path, body) {
    const headers = {};
    const token = saved(TOKEN_KEY);
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch("/api/" + path, body === undefined
      ? { headers }
      : { method: "POST", headers, body: JSON.stringify(body) });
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
    if (!me) {
      me = api("me").then((r) => {
        // The token expired or was signed out elsewhere: forget it.
        if (!r.email && saved(TOKEN_KEY)) clearAuth();
        return r;
      }).catch((err) => { me = null; throw err; });
    }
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
        const reply = await api("auth/signin", { email, password });
        saveAuth(reply);
        me = null;
        return reply.user.role;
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
        const reply = await api("auth/verify", { token });
        saveAuth(reply);
        me = null;
        return reply.user.role;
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
      try {
        await api("auth/signout", {});
      } finally {
        clearAuth();
        me = null;
      }
    },
    // The signed-in user saved at sign-in ({email, role}), or null. The server still checks the token.
    savedUser() {
      try {
        return JSON.parse(saved(USER_KEY) || "null");
      } catch (e) {
        return null;
      }
    },
    async guestSignOut() {
      if ((await whoAmI()).email) await this.signOut();
    },
    // Contact page message: {name, email, phone, restaurantId (or ""), message}.
    async sendMessage(m) {
      await api("contact", { ...m, lang: TB.i18n.lang });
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
