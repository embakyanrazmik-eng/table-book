// Loads the site's own src/shared/config.mjs and src/shared/availability.mjs, so the server uses
// exactly the same opening hours, tables and slot rules as the React pages.
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

// Plain ES modules with no top-level await, so require() can load them (Node 22.12 and newer).
const { config } = require("../src/shared/config.mjs");
const availability = require("../src/shared/availability.mjs");

module.exports = {
  ROOT,
  config,
  availability,
};
