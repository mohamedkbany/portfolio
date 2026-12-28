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
          if (norm.includes("firestore/dist/lite") || norm.includes("firestore/lite") || norm.includes("firestore-lite")) {
            return "firebase-lite";
          }
          if (norm.includes("firebase/auth") || norm.includes("@firebase/auth")) return "firebase-auth";
          if (norm.includes("firebase/firestore") || norm.includes("@firebase/firestore")) return "firebase-db";
          if (norm.includes("firebase") || norm.includes("@firebase")) return "firebase-core";
          if (norm.includes("react-router")) return "router";
          if (norm.includes("react-dom") || norm.includes("/react/")) return "react-vendor";
          return undefined;
        },
      },
    },
  },
});
