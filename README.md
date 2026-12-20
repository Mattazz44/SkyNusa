# SkyNusa

**Real-time Indonesian & Southeast Asian airspace telemetry PWA** — built for everyday travelers tracking arrival times and plane spotters hunting exact airframes, cargo freighters, and business jets.

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)
![React](https://img.shields.io/badge/React-19-61DAFB)
![Fastify](https://img.shields.io/badge/Fastify-5-000000)

> **Important Note on Live Coverage:** SkyNusa uses free, community-run ADS-B networks (`adsb.lol`, `adsb.fi`, `OpenSky Network`). Coverage is dense across Java, Sumatra/Malacca, Singapore, Malaysia, Thailand, Manila, and Northern Borneo, while Eastern Indonesia (Bali, Sulawesi, Maluku, Papua) may show sparse traffic because fewer volunteer receivers operate there. Live mode **never** injects fake aircraft.

---

## Features

- **Dual Region Radar (`Indonesia` & `Asia Tenggara`)** — Switch seamlessly between Indonesian airspace and Southeast Asia with separate caches and smooth camera framing.
- **Traffic Categories & Accurate Regional Operators** — Dedicated filters, silhouettes, and colors for **Semua**, **Domestik / Maskapai ID** (Amber), **Internasional** (Cyan), **Kargo** (Emerald), and **Jet Pribadi** (Violet), including **AirBorneo** (`BNE`/`MWG`), regional freighters (`MYU`, `TMG`, `CAD`, `RIM`, `KXP`, `RMY`), and business jets (`VJT`, `PK-xxx`, `9M-xxx`, `Nxxxx`).
- **Honest Real-Time Enrichment & Photos** — Metadata from `adsbdb.com` and `hexdb.io`, paired with `Planespotters.net` photography. Representative fallback photos are explicitly labeled **`Foto contoh maskapai`** so plane spotters are never misled.
- **Real Recorded Replay (`Riwayat`)** — Backend continuously records genuine ADS-B snapshots every 20 seconds (3-hour retention, atomic JSON persistence). Scrub, play/pause, switch speed (`10×`/`30×`/`60×`), and pick windows (`30m`/`1j`/`3j`) with smooth frame interpolation.
- **Plane Spotter Toolkit**
  - **Di Sekitar:** On-demand GPS radar showing distance, Indonesian compass bearing, curvature-adjusted sky elevation angle, and closest-approach ETA.
  - **Logbook:** Offline sighting tracker stored in `localStorage` with unique-registration counts and CSV/JSON export (formula-injection safe).
  - **Pantau:** Watch custom registrations, callsigns, or aircraft types (`A388`, `B744`, `B77L`) plus proximity presets with deduplicated in-app and browser notifications.
  - **Direct Links:** One-click links to **Planespotters** and **JetPhotos**, plus `HEX` and `SQK` display.
- **Weather Overlay (`Cuaca`)** — Toggle free **RainViewer** precipitation radar tiles underneath aircraft trails (auto-refresh every 5 min).
- **Interactive Airport Boards (`Bandara`)** — Click 33 curated airport hubs across Indonesia & Southeast Asia to inspect `Tiba`, `Berangkat`, and `Sekitar 80km` traffic.
- **Shareable Deep-Links** — Open directly to an aircraft with `?hex=8A04F2&region=sea` or `?flight=GA402`.
- **Dual Theme & Installable PWA** — **Dark Night Radar** and **Daylight Aeronautical Chart** themes, full-screen expandable mobile bottom sheet, keyboard shortcut (`Ctrl+K` / `Cmd+K`), and Workbox offline shell caching.

---

## Architecture

```mermaid
flowchart LR
  Client["client/ — React 19 + Vite 6 + Tailwind v4 + MapLibre GL"]
  Server["server/ — Node.js + Fastify 5 Proxy & Recorder"]
  Store[("server/.data/history.json")]

  Client -->|"/api/*"| Server
  Client -->|"Tiles"| RV["RainViewer API"]
  Server --> ADSB["adsb.lol / adsb.fi / OpenSky"]
  Server --> Meta["adsbdb.com / hexdb.io"]
  Server --> Photo["Planespotters.net"]
  Server --> Store
```

```text
SkyNusa/
├── client/                  # React 19 + Vite 6 PWA + MapLibre GL
│   ├── public/data/         # Offline Natural Earth stealth GeoJSON
│   └── src/
│       ├── components/      # RadarMap, TopTelemetryBar, Inspector, SpotterPanel, etc.
│       ├── hooks/           # useHistoryPlayback, useWeatherRadar, useSpotterStore, useWatchlistAlerts
│       ├── types/           # Shared TypeScript interfaces
│       └── utils/           # API client, geo math, spotter helpers, CSV export
├── server/                  # Fastify 5 TypeScript backend proxy & recorder
│   └── src/
│       ├── data/            # Curated airports & verified route definitions
│       └── services/        # adsbAggregator, classifier, flightMetadata, aircraftDetail, historyService
├── PRD.md                   # Product Requirements Document
├── DESIGN.md                # Visual & interaction design specification
└── LICENSE                  # MIT License
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20` (tested on Node `24.15.0`)
- **npm** `>= 10`

### Installation & Development

```bash
npm install
npm --prefix server install
npm --prefix client install
npm run dev
```

- Frontend PWA: `http://127.0.0.1:5173`
- Backend API Proxy: `http://127.0.0.1:3001`

### Build & Typecheck

```bash
npm run typecheck
npm run build
```

Production assets are output to `server/dist/` and `client/dist/` (including `sw.js` and `manifest.webmanifest`). Run the compiled backend with `npm run start`.

---

## Environment Variables (`server/`)

All variables are optional:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Backend HTTP port (`1–65535`). |
| `HOST` | `127.0.0.1` | Bind interface. |
| `CORS_ORIGINS` | *localhost/127.0.0.1* | Comma-separated allowed origins for production deployment. |
| `LOG_LEVEL` | `info` | Fastify Pino log level. |
| `RECORD_HISTORY` | `on` | Set to `off` to disable background 20-second ADS-B recording. |
| `AIRPLANES_LIVE_API_KEY` | *(unset)* | Optional API key to supplement live ADS-B with `api.airplanes.live`. |

---

## API Reference

| Method & Endpoint | Description |
| --- | --- |
| `GET /api/health` | Service health check (exempt from rate limiting). |
| `GET /api/flights?mode=live\|riwayat&region=id\|sea` | Current aggregated flight snapshot and airspace summary. |
| `GET /api/aircraft/:hex?callsign=...` | Enriched airframe metadata, exact/representative photo flag, route, real altitude & track history. |
| `GET /api/history/meta` | Recorded replay frame count and timestamp range. |
| `GET /api/history?region=id\|sea&minutes=30\|60\|180` | Compact real ADS-B recording frames and metadata for replay. |
| `GET /api/airports?region=id\|sea` | Curated airports in region with live arrival/departure/nearby counts. |
| `GET /api/airport/:iata?region=id\|sea` | Mini airport board (`arrivals`, `departures`, `nearby` within 80 km). |

---

## Security & Privacy

- **CORS Allowlist:** Rejects arbitrary cross-origin requests outside `CORS_ORIGINS` (defaults to local dev origins).
- **HTTP Hardening:** Emits `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Resource-Policy: same-site`.
- **Rate Limiting:** Bounded per-IP sliding window (`120 req/min`, returning `429` with `Retry-After`).
- **Input & Output Safety:** Strict regex checks on `hex`, `callsign`, and `iata`; `https://`-only image/link validation; zero `innerHTML` DOM sinks; CSV formula-injection neutralization; runtime validation for `localStorage`; generic error handler suppressing stack traces.
- **Privacy:** GPS location (used only when clicking **Di Sekitar**), logbook entries, and watchlists stay strictly inside the user's browser and are never transmitted to the SkyNusa backend.

---

## Data Attributions & Disclaimer

Live telemetry, metadata, imagery, weather, and map data are sourced from:
- [adsb.lol](https://adsb.lol) & [adsb.fi](https://adsb.fi) (community ADS-B feeds)
- [OpenSky Network](https://opensky-network.org) (secondary fallback)
- [adsbdb.com](https://www.adsbdb.com) & [hexdb.io](https://hexdb.io) (airframe & route enrichment)
- [Planespotters.net](https://www.planespotters.net) (aircraft photography; copyright remains with respective photographers)
- [RainViewer](https://www.rainviewer.com) (precipitation radar overlay)
- [Natural Earth](https://www.naturalearthdata.com) (offline basemap coastlines)

SkyNusa is an informational hobby and visualization tool. **Do not use it for navigation, flight safety, or operational ATC decisions.**

---

## License

Released under the [MIT License](./LICENSE).
