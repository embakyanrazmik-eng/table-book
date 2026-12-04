// Loads shared/config.mjs and shared/availability.mjs, so the server uses exactly the same
// opening hours, tables and slot rules as the React pages (frontend/ imports them as @shared/...).
const path = require("node:path");

// The backend/ folder: data/ and backups/ are made here.
const ROOT = __dirname;

// Plain ES modules with no top-level await, so require() can load them (Node 22.12 and newer).
const { config } = require("./shared/config.mjs");
const availability = require("./shared/availability.mjs");

module.exports = {
  ROOT,
  config,
  availability,
};
