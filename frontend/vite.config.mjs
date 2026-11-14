
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = "http://localhost:3000";

// Browser page loads/refreshes get the React app;
// API calls are forwarded to the Express backend.
const apiProxy = {
  target: backend,
  changeOrigin: true,
  bypass(req) {
    if (req.headers.accept?.includes("text/html")) {
      return "/index.html";
    }
  }
};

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
      "/login": apiProxy,
      "/register": apiProxy,
      "/refresh": apiProxy,
      "/logout": apiProxy,
      "/check-admin": apiProxy,

      "/files": apiProxy,
      "/upload": apiProxy,
      "/delete": apiProxy,
      "/chat": apiProxy,
      "/image": apiProxy,
      "/contact": apiProxy,
      "/uploads": apiProxy,

      // Academic management
      "/semesters": apiProxy,
      "/subjects": apiProxy,
      "/teachers": apiProxy,
      "/teacher": apiProxy,
      "/admin": apiProxy,

      // Branch management
      "/branches": apiProxy
    }
  }
});
