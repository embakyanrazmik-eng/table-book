// Table & Book server: serves the pages and a JSON API under /api, with data in SQLite.
// Start with `npm start`; settings come from environment variables (see .env.example).

// Dates and "today" follow the restaurant's time zone, wherever the server runs.
process.env.TZ = process.env.TIME_ZONE || "Asia/Yerevan";

const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { ROOT, config: cfg, availability: av } = require("./shared");
const { db, transaction, file: dbFile } = require("./db");
const auth = require("./auth");
const mail = require("./mail");

const PORT = Number(process.env.PORT || 3000);
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const SECURE_COOKIE = mail.SITE_URL.startsWith("https://");
const REMINDER_HOUR = Number(process.env.REMINDER_HOUR || 10);
const LANGS = ["hy", "ru", "en"];

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const bad = (code) => new HttpError(400, code || "invalid");

// ---------- Input checks ----------

function text(v, max, min) {
  v = typeof v === "string" ? v.trim() : "";
  if (v.length < (min || 0) || v.length > max) throw bad();
  return v;
}

function email(v) {
  const e = text(v, 200, 3).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw bad("email");
  return e;
}

function optionalEmail(v) {
  return typeof v === "string" && v.trim() ? email(v) : "";
}

function phone(v) {
  const p = text(v, 20, 6);
  if (!/^[0-9+()\-\s]+$/.test(p)) throw bad("phone");
  return p;
}

function int(v, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw bad();
  return n;
}

function today() {
  return av.isoDate(new Date());
}

// A date guests may book or wait for: today up to maxDaysAhead.
function bookableDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad("date");
  const last = new Date();
  last.setDate(last.getDate() + cfg.maxDaysAhead);
  if (v < today() || v > av.isoDate(last)) throw bad("date");
  return v;
}

function anyDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad("date");
  return v;
}

function lang(v) {
  return LANGS.includes(v) ? v : "hy";
}

function password(v) {
  if (typeof v !== "string" || v.length < 6 || v.length > 200) throw bad("password");
  return v;
}

// A restaurant id from js/config.js.
function restaurantId(v) {
  if (typeof v !== "string" || !av.restaurant(v)) throw bad("restaurant");
  return v;
}

// ---------- Rows to the shapes the pages use ----------

function bookingOut(r) {
  return {
    ref: r.ref, restaurantId: r.restaurant_id, date: r.day, time: r.start_time, partySize: r.party_size, tableId: r.table_id,
    name: r.name, phone: r.phone, email: r.email, notes: r.notes, occasion: r.occasion || "", status: r.status, lang: r.lang,
    createdAt: r.created_at,
  };
}

function blockOut(r) {
  return {
    id: r.id, restaurantId: r.restaurant_id, dateFrom: r.day_from, dateTo: r.day_to, from: r.from_time, to: r.to_time,
    area: r.area, tableId: r.table_id, reason: r.reason,
  };
}

function blocksOn(rid, day) {
  return db.prepare("SELECT * FROM blocks WHERE restaurant_id = ? AND day_from <= ? AND day_to >= ? ORDER BY from_time")
    .all(rid, day, day).map(blockOut);
}

// Staff blocks for a day as held entries {time, until, tableId}, one per table they cover.
// A whole-day block on every table also carries `closed`, so pages can say the venue is closed.
function blockedHeld(rid, day) {
  const tables = av.restaurant(rid).tables;
  const out = [];
  for (const b of blocksOn(rid, day)) {
    const closed = !b.from && !b.to && !b.area && !b.tableId;
    for (const t of tables) {
      if (b.tableId ? t.id !== b.tableId : b.area && t.area !== b.area) continue;
      out.push({ time: b.from || "00:00", until: b.to || "24:00", tableId: t.id, ...(closed ? { closed: true } : {}) });
    }
  }
  return out;
}

function waitlistOut(r) {
  return {
    id: r.id, restaurantId: r.restaurant_id, date: r.day, time: r.start_time, partySize: r.party_size, name: r.name,
    phone: r.phone, email: r.email, notes: r.notes, status: r.status, createdAt: r.created_at,
  };
}

// Tables held at a restaurant on a day by bookings and staff blocks, without any guest details or reasons.
function held(rid, day) {
  return db.prepare("SELECT start_time AS time, table_id AS tableId FROM bookings WHERE restaurant_id = ? AND day = ? AND status <> 'cancelled'")
    .all(rid, day).map((r) => ({ time: r.time, tableId: r.tableId }))
    .concat(blockedHeld(rid, day));
}

function hhmm(v) {
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw bad("time");
  return v;
}

// A seating area the venue has, or null for "any".
function areaOf(rid, v) {
  if (v === undefined || v === null || v === "") return null;
  if (!av.areas(rid).includes(v)) throw bad("area");
  return v;
}

function occasion(v) {
  if (!v) return "";
  if (!Object.hasOwn(cfg.occasions, v)) throw bad("occasion");
  return v;
}

function newRef() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const exists = db.prepare("SELECT 1 FROM bookings WHERE ref = ?");
  let ref;
  do {
    ref = "";
    for (let i = 0; i < 6; i++) ref += chars[crypto.randomInt(chars.length)];
  } while (exists.get(ref));
  return ref;
}

// ---------- Rate limits for guessable endpoints ----------

const hits = new Map();

function limit(ctx, bucket, max, minutes) {
  const key = bucket + ":" + ctx.ip;
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + minutes * 60000 });
    return;
  }
  if (++h.count > max) throw new HttpError(429, "too_many");
}

// ---------- Routes ----------

const routes = [];

function route(method, pattern, handler) {
  const re = new RegExp("^" + pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
  routes.push({ method, re, handler });
}

function requireUser(ctx) {
  if (!ctx.user) throw new HttpError(401, "signed_out");
  return ctx.user;
}

function requireStaff(ctx) {
  if (!requireUser(ctx).isStaff) throw new HttpError(403, "staff_only");
}

function setSession(ctx, email) {
  const { token, maxAge } = auth.createSession(email);
  ctx.cookie = "tb_session=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAge + (SECURE_COOKIE ? "; Secure" : "");
}

function roleOf(email) {
  const u = auth.getUser(email);
  return u && u.is_staff ? "staff" : "guest";
}

route("GET", "/api/me", (ctx) => ({
  email: ctx.user ? ctx.user.email : null,
  role: ctx.user ? (ctx.user.isStaff ? "staff" : "guest") : null,
}));

route("GET", "/api/taken", (ctx) => held(restaurantId(ctx.query.get("restaurant")), anyDate(ctx.query.get("date"))));

route("POST", "/api/bookings", (ctx) => {
  limit(ctx, "book", 30, 60);
  const b = ctx.body;
  const rid = restaurantId(b.restaurantId);
  const day = bookableDate(b.date);
  const partySize = int(b.partySize, 1, cfg.maxPartySize);
  const fields = {
    name: text(b.name, 80, 1),
    phone: phone(b.phone),
    email: email(b.email),
    notes: text(b.notes, 300),
    occasion: occasion(b.occasion),
    lang: lang(b.lang),
  };
  const area = areaOf(rid, b.area);
  const booking = transaction(() => {
    // The server picks the table itself, from the same rules the page uses.
    const taken = held(rid, day);
    if (av.isClosed(taken)) throw new HttpError(409, "closed");
    const slot = av.slots(rid, day, partySize, taken, area).find((s) => s.time === b.time);
    if (!slot || slot.past) throw bad("time");
    if (!slot.available) throw new HttpError(409, "slot_taken");
    const table = av.findTable(rid, slot.time, partySize, taken, area);
    const ref = newRef();
    db.prepare(`INSERT INTO bookings (ref, restaurant_id, day, start_time, party_size, table_id, name, phone, email, notes, occasion, lang)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(ref, rid, day, slot.time, partySize, table.id, fields.name, fields.phone, fields.email, fields.notes, fields.occasion, fields.lang);
    return bookingOut(db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref));
  });
  // A broken email setup must never stop the booking itself.
  mail.bookingEmail(booking, "confirmation").catch((err) => console.error("confirmation email failed:", err.message));
  return { ...booking, emailed: mail.enabled };
});

// A guest's own booking, found by code + email. POST keeps the email out of URLs and logs.
route("POST", "/api/bookings/find", (ctx) => {
  limit(ctx, "find", 30, 10);
  const row = db.prepare("SELECT * FROM bookings WHERE ref = ? AND email = ?")
    .get(text(ctx.body.ref, 10).toUpperCase(), email(ctx.body.email));
  return { booking: row ? bookingOut(row) : null };
});

route("POST", "/api/bookings/cancel", (ctx) => {
  limit(ctx, "find", 30, 10);
  const r = db.prepare("UPDATE bookings SET status = 'cancelled' WHERE ref = ? AND email = ? AND status = 'confirmed'")
    .run(text(ctx.body.ref, 10).toUpperCase(), email(ctx.body.email));
  return { ok: r.changes > 0 };
});

route("POST", "/api/waitlist", (ctx) => {
  limit(ctx, "book", 30, 60);
  const w = ctx.body;
  const rid = restaurantId(w.restaurantId);
  const day = bookableDate(w.date);
  if (av.isClosed(held(rid, day))) throw new HttpError(409, "closed");
  let time = null;
  if (w.time) {
    if (!av.startTimes(rid, day).map(av.toHHMM).includes(w.time)) throw bad("time");
    time = w.time;
  }
  const r = db.prepare(`INSERT INTO waitlist (restaurant_id, day, start_time, party_size, name, phone, email, notes)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(rid, day, time, int(w.partySize, 1, cfg.maxPartySize), text(w.name, 80, 1), phone(w.phone), optionalEmail(w.email), text(w.notes, 300));
  return { id: Number(r.lastInsertRowid) };
});

route("GET", "/api/my-bookings", (ctx) => {
  const { email: me } = requireUser(ctx);
  return db.prepare("SELECT * FROM bookings WHERE email = ?").all(me).map(bookingOut);
});

// ----- Sign-in -----

route("POST", "/api/auth/signin", (ctx) => {
  limit(ctx, "signin", 10, 10);
  const e = email(ctx.body.email);
  const user = auth.getUser(e);
  if (!auth.checkPassword(String(ctx.body.password || ""), user && user.password_hash)) throw new HttpError(401, "wrong");
  setSession(ctx, e);
  return { role: user.is_staff ? "staff" : "guest" };
});

route("POST", "/api/auth/signup", async (ctx) => {
  limit(ctx, "email", 5, 10);
  const e = email(ctx.body.email);
  const pw = password(ctx.body.password);
  const user = auth.getUser(e);
  if (user && user.password_hash) return { exists: true };
  // The password only takes effect once the owner of the address clicks the link.
  const token = auth.createEmailToken(e, "signup", auth.hashPassword(pw));
  await mail.linkEmail(e, "signup", token, lang(ctx.body.lang));
  return { sent: true };
});

route("POST", "/api/auth/link", async (ctx) => {
  limit(ctx, "email", 5, 10);
  const e = email(ctx.body.email);
  const token = auth.createEmailToken(e, "signin");
  await mail.linkEmail(e, "signin", token, lang(ctx.body.lang));
  return { sent: true };
});

// The emailed links open login.html, whose script posts the token here. Email scanners that
// pre-open links only fetch the page, so they can't use the token up.
route("POST", "/api/auth/verify", (ctx) => {
  limit(ctx, "signin", 10, 10);
  const row = auth.consumeEmailToken(ctx.body.token);
  if (!row) throw bad("link_expired");
  if (row.purpose === "signup") {
    db.prepare(`INSERT INTO users (email, password_hash) VALUES (?, ?)
                ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`).run(row.email, row.password_hash);
  } else {
    db.prepare("INSERT INTO users (email) VALUES (?) ON CONFLICT (email) DO NOTHING").run(row.email);
  }
  setSession(ctx, row.email);
  return { role: roleOf(row.email) };
});

route("POST", "/api/auth/password", (ctx) => {
  const { email: me } = requireUser(ctx);
  db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(auth.hashPassword(password(ctx.body.password)), me);
  return { ok: true };
});

route("POST", "/api/auth/signout", (ctx) => {
  auth.deleteSession(ctx.token);
  ctx.cookie = "tb_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + (SECURE_COOKIE ? "; Secure" : "");
  return { ok: true };
});

// ----- Staff -----

route("GET", "/api/staff/bookings", (ctx) => {
  requireStaff(ctx);
  return db.prepare("SELECT * FROM bookings WHERE restaurant_id = ? AND day = ? ORDER BY start_time")
    .all(restaurantId(ctx.query.get("restaurant")), anyDate(ctx.query.get("date"))).map(bookingOut);
});

// Totals for one day at every venue, for the admin menu: {venueId: {bookings, guests, waiting}}.
// Cancelled bookings and closed waitlist entries are left out; venues with nothing are absent.
// Open to everyone, signed in or not: it gives counts only, never names or contacts.
route("GET", "/api/summary", (ctx) => {
  limit(ctx, "summary", 120, 10);
  const day = anyDate(ctx.query.get("date"));
  const out = {};
  const at = (id) => out[id] || (out[id] = { bookings: 0, guests: 0, waiting: 0 });
  for (const r of db.prepare(`SELECT restaurant_id AS id, COUNT(*) AS n, SUM(party_size) AS guests FROM bookings
                              WHERE day = ? AND status <> 'cancelled' GROUP BY restaurant_id`).all(day)) {
    Object.assign(at(r.id), { bookings: r.n, guests: r.guests });
  }
  for (const w of db.prepare(`SELECT restaurant_id AS id, COUNT(*) AS n FROM waitlist
                              WHERE day = ? AND status IN ('waiting', 'contacted') GROUP BY restaurant_id`).all(day)) {
    at(w.id).waiting = w.n;
  }
  return out;
});

route("POST", "/api/staff/bookings/:ref/status", (ctx) => {
  requireStaff(ctx);
  const status = ctx.body.status;
  if (!["confirmed", "seated", "cancelled"].includes(status)) throw bad("status");
  db.prepare("UPDATE bookings SET status = ? WHERE ref = ?").run(status, ctx.params.ref);
  return { ok: true };
});

// ----- Staff closures and table blocks -----

route("GET", "/api/staff/blocks", (ctx) => {
  requireStaff(ctx);
  return blocksOn(restaurantId(ctx.query.get("restaurant")), anyDate(ctx.query.get("date")));
});

// {restaurantId, dateFrom, dateTo?, from?, to?, area?, tableId?, reason?}. No times = the whole day;
// no area or table = every table, so a whole-day block on every table closes the venue.
route("POST", "/api/staff/blocks", (ctx) => {
  requireStaff(ctx);
  const b = ctx.body;
  const rid = restaurantId(b.restaurantId);
  const dayFrom = anyDate(b.dateFrom);
  const dayTo = b.dateTo ? anyDate(b.dateTo) : dayFrom;
  if (dayTo < dayFrom) throw bad("date");
  const from = b.from ? hhmm(b.from) : null;
  const to = b.to ? hhmm(b.to) : null;
  if (from && to && to <= from) throw bad("time");
  const tableId = b.tableId || null;
  if (tableId && !av.restaurant(rid).tables.some((t) => t.id === tableId)) throw bad("table");
  const area = tableId ? null : areaOf(rid, b.area);
  const r = db.prepare(`INSERT INTO blocks (restaurant_id, day_from, day_to, from_time, to_time, area, table_id, reason)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(rid, dayFrom, dayTo, from, to, area, tableId, text(b.reason, 200));
  return { id: Number(r.lastInsertRowid) };
});

route("POST", "/api/staff/blocks/:id/delete", (ctx) => {
  requireStaff(ctx);
  db.prepare("DELETE FROM blocks WHERE id = ?").run(int(ctx.params.id, 1, Number.MAX_SAFE_INTEGER));
  return { ok: true };
});

route("GET", "/api/staff/waitlist", (ctx) => {
  requireStaff(ctx);
  return db.prepare("SELECT * FROM waitlist WHERE restaurant_id = ? AND day = ? ORDER BY created_at")
    .all(restaurantId(ctx.query.get("restaurant")), anyDate(ctx.query.get("date"))).map(waitlistOut);
});

route("POST", "/api/staff/waitlist/:id/status", (ctx) => {
  requireStaff(ctx);
  const status = ctx.body.status;
  if (!["waiting", "contacted", "booked", "removed"].includes(status)) throw bad("status");
  db.prepare("UPDATE waitlist SET status = ? WHERE id = ?").run(status, int(ctx.params.id, 1, Number.MAX_SAFE_INTEGER));
  return { ok: true };
});

// ---------- HTTP plumbing ----------

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > 16 * 1024) {
        reject(new HttpError(413, "too_large"));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function cookie(req, name) {
  const m = (req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
  return m ? m[1] : null;
}

function sendJson(res, status, data, setCookie) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (setCookie) headers["Set-Cookie"] = setCookie;
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

async function handleApi(req, res, url) {
  const ctx = {
    query: url.searchParams,
    params: {},
    body: {},
    ip: TRUST_PROXY && req.headers["x-forwarded-for"]
      ? String(req.headers["x-forwarded-for"]).split(",")[0].trim()
      : req.socket.remoteAddress,
    token: cookie(req, "tb_session"),
    cookie: null,
  };
  try {
    const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname));
    if (!r) throw new HttpError(404, "not_found");
    ctx.params = url.pathname.match(r.re).groups || {};
    if (req.method === "POST") {
      // JSON only: browsers can't send it cross-site without permission, which blocks forged requests.
      if (!String(req.headers["content-type"] || "").startsWith("application/json")) throw new HttpError(415, "json_only");
      try {
        ctx.body = JSON.parse((await readBody(req)) || "{}") || {};
      } catch (err) {
        if (err instanceof HttpError) throw err;
        throw bad("json");
      }
    }
    ctx.user = auth.sessionUser(ctx.token);
    sendJson(res, 200, await r.handler(ctx), ctx.cookie);
  } catch (err) {
    if (err instanceof HttpError) {
      sendJson(res, err.status, { error: err.code }, ctx.cookie);
    } else {
      console.error(err);
      sendJson(res, 500, { error: "server" });
    }
  }
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};

// Only the site's pages, css/, js/ and img/ are public: never server/, data/, .env or .git.
function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname).replace(/^\/+/, "");
  if (!/^([a-z0-9-]+\.html|(css|js)\/[a-z0-9.-]+\.(css|js)|[a-z0-9-]+\.(svg|png|ico)|img\/[a-z0-9-]+\.(jpe?g|png|webp|svg))$/i.test(rel)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }
  fs.readFile(path.join(ROOT, rel), (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(rel).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Keeps sign-in link tokens in the address bar from leaking to other sites.
  res.setHeader("Referrer-Policy", "same-origin");
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) handleApi(req, res, url);
  else serveStatic(req, res, url.pathname);
});

// ---------- Daily reminders ----------

// Checked every 10 minutes: from REMINDER_HOUR on, emails everyone booked for tomorrow once.
async function sendReminders() {
  if (!mail.enabled || new Date().getHours() < REMINDER_HOUR) return;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const rows = db.prepare("SELECT * FROM bookings WHERE day = ? AND status = 'confirmed' AND reminder_sent_at IS NULL")
    .all(av.isoDate(tomorrow));
  for (const row of rows) {
    try {
      await mail.bookingEmail(bookingOut(row), "reminder");
      db.prepare("UPDATE bookings SET reminder_sent_at = ? WHERE ref = ?").run(new Date().toISOString(), row.ref);
    } catch (err) {
      console.error("reminder email failed:", err.message);
    }
  }
}

setInterval(() => {
  auth.cleanUp();
  sendReminders().catch((err) => console.error(err));
}, 10 * 60000);

server.listen(PORT, () => {
  console.log("Table & Book: " + mail.SITE_URL + " (port " + PORT + ")");
  console.log("Database: " + dbFile);
  console.log("Time zone: " + process.env.TZ);
  console.log(mail.enabled ? "Emails: sent over SMTP" : "Emails: SMTP not set up, printed here instead");
});
