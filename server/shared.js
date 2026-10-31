// Loads the site's own js/config.js and js/availability.js, so the server uses exactly
// the same opening hours, tables and slot rules as the pages.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");

// The browser files write to window.TB and read the global TB, so window is the context itself.
const context = {};
context.window = context;
vm.createContext(context);
for (const file of ["js/config.js", "js/availability.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context, { filename: file });
}

module.exports = {
  ROOT,
  config: context.TB.config,
  availability: context.TB.availability,
};
