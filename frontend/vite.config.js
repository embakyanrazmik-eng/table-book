// Builds the React pages into frontend/dist/, which backend/server.js serves. Each page keeps its own
// HTML file (index.html, login.html, ...), so links in emails and bookmarks keep working.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const PAGES = ["index", "login", "find", "account", "contact", "admin", "restaurants"];

// Restaurant settings and slot rules live with the server (backend/shared/); the pages import them as @shared/...
const SHARED = fileURLToPath(new URL("../backend/shared", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@shared": SHARED } },
  // Photos (img/) and hello.html live in backend/public/ and are copied into dist/ as is.
  publicDir: "../backend/public",
  build: {
    rollupOptions: {
      input: Object.fromEntries(PAGES.map((p) => [p, p + ".html"])),
    },
  },
  server: {
    port: 5173,
    // The dev server may read this folder and backend/shared/ (outside it).
    fs: { allow: [".", SHARED] },
    // `npm run dev` passes /api on to the Node server (npm start in backend/; another port: API_PORT=3001).
    proxy: { "/api": "http://localhost:" + (process.env.API_PORT || 3000) },
  },
});
