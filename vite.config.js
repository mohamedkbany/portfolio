import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (!norm.includes("node_modules")) return undefined;
          if (norm.includes("react-router")) return "router";
          if (norm.includes("react-dom") || norm.includes("/react/")) return "react-vendor";
          return undefined;
        },
      },
    },
  },
});
