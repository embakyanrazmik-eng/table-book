// Copies the database to backups/tablebook-YYYY-MM-DD-HHMM.db. Safe while the server is running.
//   npm run backup
const fs = require("node:fs");
const path = require("node:path");
const { backup } = require("node:sqlite");
const { ROOT } = require("./shared");
const { db } = require("./db");

const dir = path.join(ROOT, "backups");
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
const dest = path.join(dir, "tablebook-" + stamp + ".db");

backup(db, dest).then(() => console.log("Backup saved: " + dest));
