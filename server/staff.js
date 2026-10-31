// Manage staff accounts from the command line:
//   npm run staff -- add anna@example.com secret123   add a staff member, or reset their password
//   npm run staff -- remove anna@example.com          take away staff access (the account stays a guest)
//   npm run staff -- list
const { db } = require("./db");
const { hashPassword } = require("./auth");

const [command, rawEmail, password] = process.argv.slice(2);
const email = (rawEmail || "").trim().toLowerCase();

function usage() {
  console.log("Usage:\n  npm run staff -- add <email> <password>\n  npm run staff -- remove <email>\n  npm run staff -- list");
  process.exit(1);
}

if (command === "add") {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 6) {
    console.log("Give an email and a password of at least 6 characters.");
    usage();
  }
  db.prepare(`INSERT INTO users (email, password_hash, is_staff) VALUES (?, ?, 1)
              ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, is_staff = 1`)
    .run(email, hashPassword(password));
  console.log("Staff member saved: " + email);
} else if (command === "remove") {
  if (!email) usage();
  const r = db.prepare("UPDATE users SET is_staff = 0 WHERE email = ?").run(email);
  console.log(r.changes ? "Staff access removed: " + email : "No account with that email.");
} else if (command === "list") {
  const rows = db.prepare("SELECT email FROM users WHERE is_staff = 1 ORDER BY email").all();
  console.log(rows.length ? rows.map((r) => r.email).join("\n") : "No staff accounts yet.");
} else {
  usage();
}
