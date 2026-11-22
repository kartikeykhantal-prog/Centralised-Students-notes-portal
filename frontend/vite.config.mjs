
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = "http://localhost:3000";

export default defineConfig({
  root: "frontend",

  plugins: [react(), tailwindcss()],

  build: {
    outDir: "dist",
    emptyOutDir: true
  },

  server: {
    port: 5173,

    proxy: {
      "/api": {
        target: backend,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, "")
      }
    }
  }
});
