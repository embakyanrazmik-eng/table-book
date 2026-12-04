// Passwords, sign-in sessions and one-time email links.
const crypto = require("node:crypto");
const { db } = require("./db");

const SESSION_DAYS = 30;
const LINK_MINUTES = 60;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return "scrypt$" + salt.toString("base64") + "$" + key.toString("base64");
}

// Checked against a dummy hash when the user doesn't exist, so timing doesn't reveal which emails have accounts.
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString("hex"));

function checkPassword(password, stored) {
  const [alg, salt, key] = (stored || DUMMY_HASH).split("$");
  if (alg !== "scrypt") return false;
  const expected = Buffer.from(key, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "base64"), expected.length);
  return crypto.timingSafeEqual(expected, actual) && !!stored;
}

function newToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getUser(email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email) || null;
}

function createSession(email) {
  const token = newToken();
  db.prepare("INSERT INTO sessions (token_hash, email, expires_at) VALUES (?, ?, ?)")
    .run(hashToken(token), email, Date.now() + SESSION_DAYS * 86400000);
  return { token, maxAge: SESSION_DAYS * 86400 };
}

// The signed-in user for a session token, or null.
function sessionUser(token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.email, u.is_staff FROM sessions s JOIN users u ON u.email = s.email
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(hashToken(token), Date.now());
  return row ? { email: row.email, isStaff: !!row.is_staff } : null;
}

function deleteSession(token) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

function createEmailToken(email, purpose, passwordHash) {
  const token = newToken();
  db.prepare("INSERT INTO email_tokens (token_hash, email, purpose, password_hash, expires_at) VALUES (?, ?, ?, ?, ?)")
    .run(hashToken(token), email, purpose, passwordHash || null, Date.now() + LINK_MINUTES * 60000);
  return token;
}

// Uses up a link from an email. Returns its row, or null if it's unknown, used or expired.
function consumeEmailToken(token) {
  const hash = hashToken(String(token || ""));
  const row = db.prepare("SELECT * FROM email_tokens WHERE token_hash = ?").get(hash);
  if (!row) return null;
  db.prepare("DELETE FROM email_tokens WHERE token_hash = ?").run(hash);
  return row.expires_at > Date.now() ? row : null;
}

function cleanUp() {
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  db.prepare("DELETE FROM email_tokens WHERE expires_at <= ?").run(now);
}

module.exports = {
  hashPassword, checkPassword, getUser,
  createSession, sessionUser, deleteSession,
  createEmailToken, consumeEmailToken, cleanUp,
};
