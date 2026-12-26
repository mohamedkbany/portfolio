import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("firebase/auth") || id.includes("@firebase/auth")) return "firebase-auth";
          if (id.includes("firebase/firestore") || id.includes("@firebase/firestore")) return "firebase-db";
          if (id.includes("firebase") || id.includes("@firebase")) return "firebase-core";
          if (id.includes("react-router")) return "router";
          if (id.includes("react-dom") || id.includes("/react/")) return "react-vendor";
          return undefined;
        },
      },
    },
  },
});
