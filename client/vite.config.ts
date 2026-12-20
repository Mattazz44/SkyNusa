import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "icons/favicon.svg",
        "icons/icon-192.png",
        "icons/icon-512.png",
        "icons/icon-maskable.png",
        "data/indonesia-stealth.geojson"
      ],
      manifest: {
        name: "SkyNusa: Indonesian Airspace Telemetry",
        short_name: "SkyNusa",
        description: "Pemantauan radar penerbangan dan telemetri wilayah udara Indonesia secara langsung.",
        theme_color: "#06080C",
        background_color: "#06080C",
        display: "standalone",
        orientation: "any",
        start_url: "/",
        scope: "/",
        lang: "id",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png"
          },
          {
            src: "/icons/icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,geojson,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "skynusa-fonts-cache",
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 365
              }
            }
          },
          {
            urlPattern: /\/data\/.*\.geojson$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "skynusa-map-data",
              expiration: {
                maxEntries: 8,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          },
          {
            urlPattern: /\/api\/aircraft\/.*/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "skynusa-aircraft-detail",
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 5
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: true,
        type: "module"
      }
    })
  ],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true
      }
    }
  },
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          "maplibre-vendor": ["maplibre-gl"],
          "react-vendor": ["react", "react-dom"]
        }
      }
    }
  }
});
