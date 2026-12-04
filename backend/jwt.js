// JSON Web Tokens (HS256) for sign-in, built on node:crypto.
// The secret comes from JWT_SECRET in .env; without it one is made once and kept next to the database.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { file: dbFile } = require("./db");

function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const keyFile = path.join(path.dirname(dbFile), "jwt-secret");
  try {
    return fs.readFileSync(keyFile, "utf8").trim();
  } catch (err) {
    const secret = crypto.randomBytes(48).toString("base64url");
    fs.writeFileSync(keyFile, secret, { mode: 0o600 });
    return secret;
  }
}

const SECRET = loadSecret();

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const signPart = (data) => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");

// payload gets iat and exp (seconds) added; maxAge is in seconds.
function sign(payload, maxAge) {
  const now = Math.floor(Date.now() / 1000);
  const data = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ ...payload, iat: now, exp: now + maxAge });
  return data + "." + signPart(data);
}

// The payload of a valid, unexpired token, or null.
function verify(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  const expected = Buffer.from(signPart(head + "." + body));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    if (JSON.parse(Buffer.from(head, "base64url").toString()).alg !== "HS256") return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return typeof payload.exp === "number" && payload.exp > Date.now() / 1000 ? payload : null;
  } catch (err) {
    return null;
  }
}

module.exports = { sign, verify };
