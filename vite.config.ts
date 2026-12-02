import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const USER_AGENT = "MY-MUSIC-PWA/1.0 (+https://github.com/my-music)";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/api/itunes": {
        target: "https://itunes.apple.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/itunes/, ""),
      },
      "/api/apple-rss": {
        target: "https://rss.applemarketingtools.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/apple-rss/, ""),
      },
      "/api/deezer": {
        target: "https://api.deezer.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/deezer/, ""),
      },
      "/api/audius": {
        target: "https://api.audius.co/v1",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/audius/, ""),
      },
      "/api/musicbrainz": {
        target: "https://musicbrainz.org/ws/2",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/musicbrainz/, ""),
        headers: {
          "User-Agent": USER_AGENT,
        },
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      "/api/itunes": {
        target: "https://itunes.apple.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/itunes/, ""),
      },
      "/api/apple-rss": {
        target: "https://rss.applemarketingtools.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/apple-rss/, ""),
      },
      "/api/deezer": {
        target: "https://api.deezer.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/deezer/, ""),
      },
      "/api/audius": {
        target: "https://api.audius.co/v1",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/audius/, ""),
      },
      "/api/musicbrainz": {
        target: "https://musicbrainz.org/ws/2",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/musicbrainz/, ""),
        headers: {
          "User-Agent": USER_AGENT,
        },
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
