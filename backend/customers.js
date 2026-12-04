// Customer records: staff keep each guest's contacts and notes here, so they can get in touch.
// A guest is matched to a record by email (case-insensitive), or by phone digits when there is no email.
// Records are created automatically from bookings and waitlist entries, and staff can add, edit and delete them.
const { db } = require("./db");

const CONTACT_PREFS = ["phone", "sms", "email", "whatsapp", "viber", "telegram"];

const digits = (p) => String(p || "").replace(/[^0-9]/g, "");

const tableExisted = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'customers'").get();

db.exec(`
  CREATE TABLE IF NOT EXISTS customers (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL,
    phone          TEXT NOT NULL DEFAULT '',
    phone_digits   TEXT NOT NULL DEFAULT '',
    email          TEXT NOT NULL DEFAULT '',
    contact_pref   TEXT NOT NULL DEFAULT '',
    lang           TEXT NOT NULL DEFAULT 'hy',
    birthday       TEXT NOT NULL DEFAULT '',
    notes          TEXT NOT NULL DEFAULT '',
    last_contacted TEXT,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS customers_email_idx ON customers (email);
  CREATE INDEX IF NOT EXISTS customers_phone_idx ON customers (phone_digits);
`);

function find(email, phone) {
  if (email) {
    const byEmail = db.prepare("SELECT * FROM customers WHERE email = ? COLLATE NOCASE").get(email);
    if (byEmail) return byEmail;
  }
  const d = digits(phone);
  return d ? db.prepare("SELECT * FROM customers WHERE phone_digits = ? ORDER BY id LIMIT 1").get(d) : undefined;
}

// Called after every booking and waitlist entry. Creates a record for a new guest; for a known one it
// only fills in what is missing, so details staff have edited are never overwritten.
function remember({ name, phone, email, lang }) {
  email = (email || "").toLowerCase();
  const c = find(email, phone);
  if (!c) {
    db.prepare("INSERT INTO customers (name, phone, phone_digits, email, lang) VALUES (?, ?, ?, ?, ?)")
      .run(name, phone || "", digits(phone), email, lang || "hy");
    return;
  }
  const fill = {};
  if (!c.phone && phone) Object.assign(fill, { phone, phone_digits: digits(phone) });
  if (!c.email && email) fill.email = email;
  const keys = Object.keys(fill);
  if (keys.length) {
    db.prepare("UPDATE customers SET " + keys.map((k) => k + " = ?").join(", ") + ", updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
      .run(...keys.map((k) => fill[k]), c.id);
  }
}

// First start with this table: build records from the bookings and waitlist already in the database,
// newest first, so each record gets the guest's latest name and phone.
if (!tableExisted) {
  const rows = [
    ...db.prepare("SELECT name, phone, email, lang, created_at FROM bookings").all(),
    ...db.prepare("SELECT name, phone, email, 'hy' AS lang, created_at FROM waitlist").all(),
  ].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  for (const r of rows) remember(r);
}

// Every record with its booking history, newest activity first.
function list() {
  const customers = db.prepare("SELECT * FROM customers").all();
  const byEmail = new Map();
  const byPhone = new Map();
  const out = customers.map((c) => {
    const o = {
      id: c.id, name: c.name, phone: c.phone, email: c.email, contactPref: c.contact_pref, lang: c.lang,
      birthday: c.birthday, notes: c.notes, lastContacted: c.last_contacted, createdAt: c.created_at,
      bookings: 0, cancelled: 0, waitlist: 0, lastDate: null, restaurants: [], history: [],
    };
    if (c.email) byEmail.set(c.email.toLowerCase(), o);
    if (c.phone_digits && !byPhone.has(c.phone_digits)) byPhone.set(c.phone_digits, o);
    return o;
  });
  const rows = [
    ...db.prepare("SELECT 'booking' AS kind, ref, restaurant_id, day, start_time, party_size, name, phone, email, status FROM bookings").all(),
    ...db.prepare("SELECT 'waitlist' AS kind, NULL AS ref, restaurant_id, day, start_time, party_size, name, phone, email, status FROM waitlist").all(),
  ].sort((a, b) => (a.day + (a.start_time || "") < b.day + (b.start_time || "") ? 1 : -1));
  for (const r of rows) {
    const o = (r.email && byEmail.get(r.email.toLowerCase())) || byPhone.get(digits(r.phone));
    if (!o) continue;
    if (r.kind === "waitlist") o.waitlist++;
    else if (r.status === "cancelled") o.cancelled++;
    else o.bookings++;
    if (!o.lastDate || r.day > o.lastDate) o.lastDate = r.day;
    if (!o.restaurants.includes(r.restaurant_id)) o.restaurants.push(r.restaurant_id);
    if (o.history.length < 20) {
      o.history.push({ kind: r.kind, ref: r.ref, restaurantId: r.restaurant_id, date: r.day, time: r.start_time, partySize: r.party_size, status: r.status });
    }
  }
  const last = (o) => o.lastDate || o.createdAt.slice(0, 10);
  return out.sort((a, b) => (last(a) < last(b) ? 1 : last(a) > last(b) ? -1 : a.name.localeCompare(b.name)));
}

function get(id) {
  return list().find((c) => c.id === id);
}

// fields: {name, phone, email, contactPref, lang, birthday, notes}, already checked by the server.
function create(f) {
  const r = db.prepare(`INSERT INTO customers (name, phone, phone_digits, email, contact_pref, lang, birthday, notes)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(f.name, f.phone, digits(f.phone), f.email, f.contactPref, f.lang, f.birthday, f.notes);
  return Number(r.lastInsertRowid);
}

function update(id, f) {
  return db.prepare(`UPDATE customers SET name = ?, phone = ?, phone_digits = ?, email = ?, contact_pref = ?, lang = ?,
                     birthday = ?, notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`)
    .run(f.name, f.phone, digits(f.phone), f.email, f.contactPref, f.lang, f.birthday, f.notes, id).changes > 0;
}

function markContacted(id) {
  return db.prepare("UPDATE customers SET last_contacted = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(id).changes > 0;
}

function remove(id) {
  return db.prepare("DELETE FROM customers WHERE id = ?").run(id).changes > 0;
}

// Another record already using this email, if any (for duplicate checks).
function emailTaken(email, exceptId) {
  return !!(email && db.prepare("SELECT 1 FROM customers WHERE email = ? COLLATE NOCASE AND id <> ?").get(email, exceptId || 0));
}

module.exports = { CONTACT_PREFS, remember, list, get, create, update, markContacted, remove, emailTaken };
