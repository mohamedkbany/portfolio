import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev-only middleware to stream selected new local cv17/18/19 videos & poster frames
// inside the local interactive preview without touching production builds.
function localPreviewPlugin() {
  const mapPath = "D:/Antigravity/scratch/portfolio-audit/preview_local_map.json";
  let cachedMap = null;
  let cachedMtime = 0;
  function loadMap() {
    try {
      if (fs.existsSync(mapPath)) {
        const mtime = fs.statSync(mapPath).mtimeMs;
        if (!cachedMap || mtime !== cachedMtime) {
          cachedMap = JSON.parse(fs.readFileSync(mapPath, "utf8"));
          cachedMtime = mtime;
        }
      }
    } catch {
      cachedMap = {};
    }
    return cachedMap || {};
  }

  return {
    name: "local-cv-preview-stream",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || "").split("?")[0];
        if (urlPath.startsWith("/__local_thumb/")) {
          const slug = path.basename(urlPath, ".jpg");
          const entry = loadMap()[slug];
          if (!entry || !entry.poster || !fs.existsSync(entry.poster)) {
            res.statusCode = 404;
            res.end("Not found");
            return;
          }
          res.setHeader("Content-Type", "image/jpeg");
          res.setHeader("Cache-Control", "public, max-age=3600");
          fs.createReadStream(entry.poster).pipe(res);
          return;
        }

        if (urlPath.startsWith("/__local_video/")) {
          const slug = path.basename(urlPath, ".mp4");
          const entry = loadMap()[slug];
          if (!entry || !entry.file || !fs.existsSync(entry.file)) {
            res.statusCode = 404;
            res.end("Not found");
            return;
          }
          const stat = fs.statSync(entry.file);
          const total = stat.size;
          const range = req.headers.range;
          res.setHeader("Accept-Ranges", "bytes");
          res.setHeader("Content-Type", "video/mp4");
          if (range) {
            const m = /bytes=(\d*)-(\d*)/.exec(range);
            const start = m && m[1] ? parseInt(m[1], 10) : 0;
            const end = m && m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
            if (start >= total || end < start) {
              res.statusCode = 416;
              res.setHeader("Content-Range", `bytes */${total}`);
              res.end();
              return;
            }
            res.statusCode = 206;
            res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
            res.setHeader("Content-Length", String(end - start + 1));
            fs.createReadStream(entry.file, { start, end }).pipe(res);
          } else {
            res.statusCode = 200;
            res.setHeader("Content-Length", String(total));
            fs.createReadStream(entry.file).pipe(res);
          }
          return;
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localPreviewPlugin()],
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
