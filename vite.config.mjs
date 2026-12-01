// Builds the React pages into dist/, which server/server.js serves. Each page keeps its own
// HTML file (index.html, login.html, ...), so links in emails and bookmarks keep working.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const PAGES = ["index", "login", "find", "account", "contact", "admin", "customers"];

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(PAGES.map((p) => [p, p + ".html"])),
    },
  },
  server: {
    // `npm run dev` serves the pages with live reload and passes /api on to the Node server (npm start).
    proxy: { "/api": "http://localhost:" + (process.env.API_PORT || 3000) },
  },
});
