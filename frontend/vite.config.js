import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// react, react-dom and vite come from the root node_modules (one folder up), so nothing is installed here.
export default defineConfig({
  plugins: [react()],
  // The hero photo (/img/hero.jpg) lives in the root public/ folder; serve it from there, unchanged.
  publicDir: "../public",
  server: {
    port: 5173,
    // Requests starting with /api go on to the Node server (npm start in the root).
    proxy: { "/api": "http://localhost:3000" },
  },
});
