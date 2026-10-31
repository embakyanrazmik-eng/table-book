// Booking storage. Everything else talks to TB.store only.
// With supabaseUrl/supabaseAnonKey set in config.js, bookings live in the shared
// Supabase database; otherwise they stay in this browser's localStorage.
// Every method returns a Promise so both backends look the same to callers.
window.TB = window.TB || {};

TB.store = (function () {
  const cfg = TB.config;

  // Error thrown when the chosen table was taken by someone else meanwhile.
  class SlotTakenError extends Error {}

  function localBackend() {
    const KEY = "tablebook.bookings.v1";
    const SESSION = "tablebook.staff";
    const GUEST = "tablebook.guest";
    const WAITLIST = "tablebook.waitlist.v1";
    // Demo guest accounts, {email: password}. Not real security: local mode is for trying the app out.
    const ACCOUNTS = "tablebook.accounts.v1";

    function readAccounts() {
      try {
        return JSON.parse(localStorage.getItem(ACCOUNTS)) || {};
      } catch (e) {
        return {};
      }
    }

    function writeAccounts(accounts) {
      localStorage.setItem(ACCOUNTS, JSON.stringify(accounts));
    }

    function readWaitlist() {
      try {
        return JSON.parse(localStorage.getItem(WAITLIST)) || [];
      } catch (e) {
        return [];
      }
    }

    function readAll() {
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    function writeAll(bookings) {
      localStorage.setItem(KEY, JSON.stringify(bookings));
    }

    function newRef(all) {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let ref;
      do {
        ref = "";
        for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
      } while (all.some((b) => b.ref === ref));
      return ref;
    }

    function active(b) {
      return b.status !== "cancelled";
    }

    function overlaps(a, b) {
      return Math.abs(TB.availability.toMin(a) - TB.availability.toMin(b)) < cfg.slotDurationMin;
    }

    return {
      mode: "local",
      async taken(date) {
        return readAll().filter((b) => b.date === date && active(b)).map((b) => ({ time: b.time, tableId: b.tableId }));
      },
      async create(booking) {
        const all = readAll();
        const clash = all.some((b) => b.date === booking.date && b.tableId === booking.tableId && active(b) && overlaps(b.time, booking.time));
        if (clash) throw new SlotTakenError();
        const saved = { ...booking, ref: newRef(all), status: "confirmed", createdAt: new Date().toISOString() };
        all.push(saved);
        writeAll(all);
        return saved;
      },
      async find(ref, email) {
        return readAll().find((b) => b.ref === ref.trim().toUpperCase() && b.email === email.trim().toLowerCase()) || null;
      },
      async cancel(ref, email) {
        const all = readAll();
        const b = all.find((x) => x.ref === ref.trim().toUpperCase() && x.email === email.trim().toLowerCase() && x.status === "confirmed");
        if (!b) return false;
        b.status = "cancelled";
        writeAll(all);
        return true;
      },
      async listForDate(date) {
        return readAll().filter((b) => b.date === date);
      },
      async setStatus(ref, status) {
        const all = readAll();
        const b = all.find((x) => x.ref === ref);
        if (b) b.status = status;
        writeAll(all);
      },
      // Guest accounts live in this browser only; staff use any email with the PIN from config.js as the password.
      async passwordSignIn(email, password) {
        email = email.trim().toLowerCase();
        if (readAccounts()[email] === password) {
          sessionStorage.setItem(GUEST, email);
          return "guest";
        }
        if (password === cfg.adminPin) {
          sessionStorage.setItem(SESSION, "1");
          return "staff";
        }
        return null;
      },
      async signUp(email, password) {
        email = email.trim().toLowerCase();
        const accounts = readAccounts();
        if (accounts[email]) return { exists: true };
        accounts[email] = password;
        writeAccounts(accounts);
        sessionStorage.setItem(GUEST, email);
        return { instant: true };
      },
      async setPassword(password) {
        const email = sessionStorage.getItem(GUEST);
        if (!email) return;
        const accounts = readAccounts();
        accounts[email] = password;
        writeAccounts(accounts);
      },
      async isSignedIn() {
        return sessionStorage.getItem(SESSION) === "1";
      },
      async signOut() {
        sessionStorage.removeItem(SESSION);
      },
      // Local mode can't send email, so guest sign-in happens at once without a link.
      async sendSignInLink(email) {
        sessionStorage.setItem(GUEST, email.trim().toLowerCase());
        return { instant: true };
      },
      async guestEmail() {
        return sessionStorage.getItem(GUEST);
      },
      async myBookings() {
        const email = sessionStorage.getItem(GUEST);
        return email ? readAll().filter((b) => b.email === email) : [];
      },
      async guestSignOut() {
        sessionStorage.removeItem(GUEST);
      },
      // Waitlist entries: {id, date, time (null = any time), partySize, name, phone, email, notes, status}.
      async joinWaitlist(entry) {
        const list = readWaitlist();
        const id = list.reduce((max, w) => Math.max(max, w.id), 0) + 1;
        list.push({ ...entry, id, status: "waiting", createdAt: new Date().toISOString() });
        localStorage.setItem(WAITLIST, JSON.stringify(list));
        return id;
      },
      async waitlistForDate(date) {
        return readWaitlist().filter((w) => w.date === date);
      },
      async setWaitlistStatus(id, status) {
        const list = readWaitlist();
        const w = list.find((x) => x.id === id);
        if (w) w.status = status;
        localStorage.setItem(WAITLIST, JSON.stringify(list));
      },
    };
  }

  function supabaseBackend() {
    const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

    // Database rows use day/start_time/snake_case; the app uses date/time/camelCase.
    function fromRow(r) {
      return {
        ref: r.ref,
        date: r.day,
        time: r.start_time.slice(0, 5),
        partySize: r.party_size,
        tableId: r.table_id,
        name: r.name,
        phone: r.phone,
        email: r.email,
        notes: r.notes,
        status: r.status,
        lang: r.lang,
        createdAt: r.created_at,
      };
    }

    function check({ data, error }) {
      if (error) throw error;
      return data;
    }

    return {
      mode: "supabase",
      async taken(date) {
        const rows = check(await db.rpc("taken_slots", { p_day: date }));
        return rows.map((r) => ({ time: r.start_time.slice(0, 5), tableId: r.table_id }));
      },
      async create(b) {
        const { data, error } = await db.rpc("create_booking", {
          p_day: b.date, p_start: b.time, p_party: b.partySize, p_table: b.tableId,
          p_name: b.name, p_phone: b.phone, p_email: b.email, p_notes: b.notes, p_lang: b.lang || "hy",
        });
        if (error && /slot_taken/.test(error.message)) throw new SlotTakenError();
        if (error) throw error;
        return { ...b, ref: data, status: "confirmed" };
      },
      async find(ref, email) {
        const rows = check(await db.rpc("find_booking", { p_ref: ref, p_email: email }));
        return rows.length ? fromRow(rows[0]) : null;
      },
      async cancel(ref, email) {
        return check(await db.rpc("cancel_booking", { p_ref: ref, p_email: email }));
      },
      async listForDate(date) {
        const rows = check(await db.from("bookings").select("*").eq("day", date).order("start_time"));
        return rows.map(fromRow);
      },
      async setStatus(ref, status) {
        check(await db.from("bookings").update({ status }).eq("ref", ref));
      },
      // One password sign-in for everyone: returns "staff", "guest", or null for a wrong email or password.
      async passwordSignIn(email, password) {
        const { error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error && error.status >= 400 && error.status < 500) return null;
        if (error) throw error;
        const { data: staff } = await db.rpc("is_staff");
        return staff ? "staff" : "guest";
      },
      // Returns {exists} for a taken address, else {instant}: false means a confirmation email was sent.
      async signUp(email, password) {
        const back = location.protocol.startsWith("http") ? location.origin + location.pathname : undefined;
        const { data, error } = await db.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: back } });
        if (error && /already/i.test(error.message)) return { exists: true };
        if (error) throw error;
        // With email confirmation on, Supabase hides taken addresses by returning a user with no identities.
        if (data.user && data.user.identities && data.user.identities.length === 0) return { exists: true };
        return { instant: !!data.session };
      },
      async setPassword(password) {
        check(await db.auth.updateUser({ password }));
      },
      async isSignedIn() {
        const { data } = await db.auth.getSession();
        if (!data.session) return false;
        const { data: ok } = await db.rpc("is_staff");
        return !!ok;
      },
      async signOut() {
        await db.auth.signOut();
      },
      // Emails the guest a one-time sign-in link that brings them back to this page.
      async sendSignInLink(email) {
        const back = location.protocol.startsWith("http") ? location.origin + location.pathname : undefined;
        check(await db.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { emailRedirectTo: back } }));
        return { instant: false };
      },
      async guestEmail() {
        const { data } = await db.auth.getSession();
        return data.session ? data.session.user.email.toLowerCase() : null;
      },
      // Database rules only return rows whose email matches the signed-in guest.
      async myBookings() {
        const { data } = await db.auth.getSession();
        if (!data.session) return [];
        const email = data.session.user.email.toLowerCase();
        return check(await db.from("bookings").select("*").eq("email", email)).map(fromRow);
      },
      async guestSignOut() {
        await db.auth.signOut();
      },
      async joinWaitlist(w) {
        return check(await db.rpc("join_waitlist", {
          p_day: w.date, p_start: w.time, p_party: w.partySize,
          p_name: w.name, p_phone: w.phone, p_email: w.email, p_notes: w.notes,
        }));
      },
      async waitlistForDate(date) {
        const rows = check(await db.from("waitlist").select("*").eq("day", date).order("created_at"));
        return rows.map((r) => ({
          id: r.id,
          date: r.day,
          time: r.start_time ? r.start_time.slice(0, 5) : null,
          partySize: r.party_size,
          name: r.name,
          phone: r.phone,
          email: r.email,
          notes: r.notes,
          status: r.status,
          createdAt: r.created_at,
        }));
      },
      async setWaitlistStatus(id, status) {
        check(await db.from("waitlist").update({ status }).eq("id", id));
      },
    };
  }

  const useSupabase = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  if (useSupabase && !window.supabase) {
    console.error("Supabase library failed to load; check the internet connection.");
  }
  const backend = useSupabase && window.supabase ? supabaseBackend() : localBackend();
  backend.SlotTakenError = SlotTakenError;
  backend.misconfigured = useSupabase && !window.supabase;
  return backend;
})();
