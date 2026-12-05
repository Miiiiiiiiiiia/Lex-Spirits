import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const allowedHosts = process.env.LEX_PREVIEW_HOST
  ? [process.env.LEX_PREVIEW_HOST]
  : [];
export default defineConfig({
  plugins: [react()],
  base: process.env.LEX_BASE_PATH || "./",
  server: { host: "0.0.0.0", allowedHosts },
  preview: { host: "0.0.0.0", allowedHosts },
  build: { target: "es2020" },
});
