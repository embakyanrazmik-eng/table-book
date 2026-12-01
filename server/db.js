// SQLite database in one file (data/tablebook.db by default). Tables are created on first start.
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { ROOT, config } = require("./shared");

const file = process.env.DB_FILE || path.join(ROOT, "data", "tablebook.db");
fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new DatabaseSync(file);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS bookings (
    ref              TEXT PRIMARY KEY,
    day              TEXT NOT NULL,
    start_time       TEXT NOT NULL,
    party_size       INTEGER NOT NULL,
    table_id         TEXT NOT NULL,
    name             TEXT NOT NULL,
    phone            TEXT NOT NULL,
    email            TEXT NOT NULL,
    notes            TEXT NOT NULL DEFAULT '',
    status           TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'seated', 'cancelled')),
    lang             TEXT NOT NULL DEFAULT 'hy',
    reminder_sent_at TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS bookings_day_idx ON bookings (day);
  CREATE INDEX IF NOT EXISTS bookings_email_idx ON bookings (email);

  -- start_time NULL means any time that day.
  CREATE TABLE IF NOT EXISTS waitlist (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    day        TEXT NOT NULL,
    start_time TEXT,
    party_size INTEGER NOT NULL,
    name       TEXT NOT NULL,
    phone      TEXT NOT NULL,
    email      TEXT NOT NULL DEFAULT '',
    notes      TEXT NOT NULL DEFAULT '',
    status     TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'contacted', 'booked', 'removed')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS waitlist_day_idx ON waitlist (day);

  -- password_hash is NULL for guests who only ever signed in by email link.
  CREATE TABLE IF NOT EXISTS users (
    email         TEXT PRIMARY KEY,
    password_hash TEXT,
    is_staff      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  -- Only hashes of tokens are stored, so a copy of the database can't be used to sign in.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    email      TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  -- One-time links from emails: "signin" links, and "signup" links carrying the chosen password.
  CREATE TABLE IF NOT EXISTS email_tokens (
    token_hash    TEXT PRIMARY KEY,
    email         TEXT NOT NULL,
    purpose       TEXT NOT NULL CHECK (purpose IN ('signin', 'signup')),
    password_hash TEXT,
    expires_at    INTEGER NOT NULL
  );

  -- Messages from the contact page. restaurant_id is NULL for a general question.
  CREATE TABLE IF NOT EXISTS messages (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL,
    phone         TEXT NOT NULL DEFAULT '',
    restaurant_id TEXT,
    message       TEXT NOT NULL,
    lang          TEXT NOT NULL DEFAULT 'hy',
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`);

// Bookings and waitlist entries belong to a restaurant. Databases from before the restaurant
// list get the column added, and their rows go to the first restaurant in js/config.js.
for (const table of ["bookings", "waitlist"]) {
  const columns = db.prepare("SELECT name FROM pragma_table_info(?)").all(table).map((c) => c.name);
  if (!columns.includes("restaurant_id")) {
    const first = config.restaurants[0].id.replace(/'/g, "''");
    db.exec("ALTER TABLE " + table + " ADD COLUMN restaurant_id TEXT NOT NULL DEFAULT '" + first + "'");
  }
  db.exec("CREATE INDEX IF NOT EXISTS " + table + "_restaurant_day_idx ON " + table + " (restaurant_id, day)");
}

// The occasion a guest marked the booking with (a key from src/shared/config.mjs), or '' for none.
if (!db.prepare("SELECT name FROM pragma_table_info('bookings')").all().some((c) => c.name === "occasion")) {
  db.exec("ALTER TABLE bookings ADD COLUMN occasion TEXT NOT NULL DEFAULT ''");
}

// Staff closures: a venue closed for a range of days, or some of its tables held for a time.
// from_time/to_time NULL = the whole day; area and table_id NULL = every table.
db.exec(`
  CREATE TABLE IF NOT EXISTS blocks (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id TEXT NOT NULL,
    day_from      TEXT NOT NULL,
    day_to        TEXT NOT NULL,
    from_time     TEXT,
    to_time       TEXT,
    area          TEXT,
    table_id      TEXT,
    reason        TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS blocks_restaurant_idx ON blocks (restaurant_id, day_from);
`);

// Runs fn inside a write transaction, so checks and inserts can't interleave with another process.
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = { db, transaction, file };
