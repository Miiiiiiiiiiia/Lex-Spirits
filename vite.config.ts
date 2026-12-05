import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  base: process.env.LEX_BASE_PATH || "./",
  server: { host: "0.0.0.0" },
  build: { target: "es2020" },
});
