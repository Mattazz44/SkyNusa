# Product Requirements Document (PRD) — SkyNusa

| Field | Detail |
| --- | --- |
| **Product Name** | SkyNusa (Indonesian & Southeast Asian Airspace Telemetry) |
| **Document Version** | 2.0 |
| **Last Updated** | 2026-12-20 |
| **Status** | Implemented (v1.0.0) |
| **License** | MIT (`LICENSE`) |
| **Platform** | Full-Stack Progressive Web App (Desktop, Tablet, Mobile) |

---

## 1. Problem Statement

Existing flight-tracking interfaces often optimize for dense commercial menus, aggressive advertising, and uncontextualized aviation jargon. In Indonesia specifically, two problems hurt everyday users and local plane spotters:

1. **Cluttered experience for passengers & families** who simply want to check where a flight is, when it lands in local time (`WIB`/`WITA`/`WIT`), and share a clean link.
2. **Misleading data & limited tooling for plane spotters**, such as wrong representative photos shown as exact airframes, missing regional operators (e.g., **AirBorneo** `BNE`/`MWG`), unseparated cargo/private jet traffic, and simulated playback masquerading as real history.

SkyNusa addresses these with a calm, high-contrast aeronautical HUD backed by honest live ADS-B aggregation and persisted real-data replay.

---

## 2. Target Users & Personas

| Persona | Primary Goal | Key Tasks |
| --- | --- | --- |
| **Passengers & Families** | Quickly track a flight's progress and arrival time | Search flight number (`GA 402`, `ID 6566`) or route (`CGK-DPS`), view local ETA, copy shareable deep-link (`?hex=&region=`) |
| **Plane Spotters** | Identify exact airframes, registrations, cargo/bizjets, and nearby overhead passes | Filter `Kargo` / `Jet Pribadi`, view `HEX` / `SQK` / exact Planespotters photo, track `Di Sekitar` (compass bearing + sky elevation angle), log sightings to offline `Logbook`, set proximity `Pantau` alerts |
| **Enthusiasts & Explorers** | Observe live airspace density and weather across the region | Switch between `Indonesia` and `Asia Tenggara`, toggle `Cuaca` (RainViewer), inspect clickable `Bandara` boards, scrub real recorded `Riwayat` frames |

---

## 3. Product Principles & Non-Goals

### Principles
- **Truthful Telemetry:** Never fabricate routes, aircraft models, or historical tracks in live/replay modes. Clearly label fallback representative photos (`Foto contoh maskapai`) and missing data (`Foto belum tersedia`).
- **Editorial Calm (Anti-Slop):** Single-surface translucent glass panels with hairline dividers, zero nested bordered boxes, tabular monospace numerics, and minimal map labels (only the selected aircraft badge).
- **Dual-Theme Legibility:** Full support for both **Dark Night Radar** (`#06080C`) and **Daylight Aeronautical Chart** (`#E4ECF5`), maintaining WCAG AA contrast.
- **Mobile-First Ergonomics:** Compact single-row header and scrollable chips below `1024px`, draggable full-screen mobile bottom sheet, `>= 40px` touch targets.

### Non-Goals
- Replacing certified air traffic control (ATC) or flight-planning systems.
- Guaranteeing 100% satellite ADS-B coverage over areas without volunteer ground receivers (e.g., Eastern Indonesia oceans/remote regions) without paid upstream APIs or user-operated receivers.
- User accounts, cloud databases, or paid subscription billing in v1.0.

---

## 4. Functional Requirements

| ID | Feature | Priority | Status |
| --- | --- | --- | --- |
| **FR-1** | **Live Multi-Source ADS-B Proxy:** Aggregate `adsb.lol`, `adsb.fi`, and `OpenSky Network` (plus optional `AIRPLANES_LIVE_API_KEY`) with staggered hub rotation to avoid rate limits. | P0 | Implemented |
| **FR-2** | **Dual Region Switcher:** Support `Indonesia` (`lat -11..6, lon 95..141`) and `Asia Tenggara` (`lat -11..24, lon 92..141`) with isolated caches and automatic camera framing. | P0 | Implemented |
| **FR-3** | **Aircraft Classification & Regional Accuracy:** Classify `komersial`, `kargo`, and `privat` (plus `domestik`/`internasional`); accurately map **AirBorneo** (`BNE`/`MWG`), regional cargo (`MYU`, `TMG`, `CAD`, `RIM`, `KXP`, `RMY`), and business jets (`VJT`, civil registrations `PK-xxx`, `9M-xxx`, `Nxxxx`). | P0 | Implemented |
| **FR-4** | **Real Metadata & Honest Photo Lookup:** Enrich airframes and routes via `adsbdb.com` and `hexdb.io`; fetch `Planespotters.net` photos with strict `https://` validation and explicit `isRepresentative` flagging. | P0 | Implemented |
| **FR-5** | **Real Recorded Replay (`Riwayat`):** Background recorder saves genuine live ADS-B frames every `20s` (3-hour rolling retention, atomic persistence to `server/.data/history.json`). Frontend provides smooth frame interpolation, play/pause, speed (`10×`/`30×`/`60×`), and window (`30m`/`1j`/`3j`) controls. | P0 | Implemented |
| **FR-6** | **Inspector & Deep-Linking:** Show ETA hero (`WIB`/`WITA`/`WIT`/`SGT`/etc.), Great Circle progress, actual flown track (`trackHistory`), speed (`km/j` + `KTS`), altitude (`FT` + `km`), vertical rate, `HEX`/`SQK`, direct **Planespotters** / **JetPhotos** links, and shareable `?hex=&region=` deep-links. | P0 | Implemented |
| **FR-7** | **Spotter Toolkit:** `Di Sekitar` (on-demand GPS distance, Indonesian compass bearing, curvature-adjusted sky elevation angle, CPA ETA), offline `Logbook` (`localStorage` + CSV/JSON export with formula-injection protection), and `Pantau` watchlist with 30-minute deduplicated browser/toast alerts. | P1 | Implemented |
| **FR-8** | **Live Weather Radar (`Cuaca`):** Toggle RainViewer precipitation raster tiles (`maxzoom: 7`, auto-refresh every 5 min) cleanly beneath aircraft trails. | P1 | Implemented |
| **FR-9** | **Interactive Airports (`Bandara`):** Toggle clickable airport markers across Indonesia and Southeast Asia (`33` curated hubs) opening a mini `Tiba` / `Berangkat` / `Sekitar 80km` board. | P1 | Implemented |
| **FR-10** | **Installable PWA:** Web manifest, icons, maskable icon, Workbox precaching, and safe `autoUpdate` service worker. | P1 | Implemented |

---

## 5. Non-Functional Requirements

### Security
- **CORS Allowlist:** Explicit `CORS_ORIGINS` env configuration (defaults to `localhost` / `127.0.0.1` in dev; no wildcard reflection).
- **HTTP Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Resource-Policy: same-site`.
- **Rate Limiting:** Bounded per-IP sliding window (`120 req/min`, `429` + `Retry-After`) to prevent upstream quota exhaustion.
- **Input & Output Hardening:** Strict regex validation on `hex`, `callsign`, and `iata`; `https://`-only photo URL validation; zero `innerHTML` DOM sinks; CSV formula-injection neutralization; validated `localStorage` parsing; generic 500 error responses hiding stack traces.

### Performance & Reliability
- **Code-Splitting:** Lazy-loaded `SpotterPanel`, `AirportBoardPanel`, `PlaybackBar`, and `CommandSearchModal` chunks.
- **Map Efficiency:** Skip 1s animation ticks when `document.hidden` or paused (`timeScale === 0`); cache GeoJSON arc and track keys to avoid redundant worker updates; GPU-only animations respecting `prefers-reduced-motion`.
- **Memory Bounds:** Bounded caches (`photoCache <= 2,000`, `rateBuckets <= 1,000`, periodic 3-hour pruning of `latestFlightByHex` and `liveHistoryMap`).
- **Crash Resilience:** Atomic JSON persistence (`write tmp -> rename`), graceful `SIGINT`/`SIGTERM` flush, and global React `ErrorBoundary`.

### Responsive Breakpoints
- **`< 640px` (Mobile):** Single compact header (`SkyNusa` + icon buttons), scrollable chip bar, `MobileBottomSheet` (`peek` / `half 52dvh` / full-screen `expanded h-dvh`).
- **`640px – 1023px` (Tablet Portrait / iPad Mini):** Compact header + scrollable chip bar + bottom sheet so the map stays unobstructed.
- **`>= 1024px` (Laptop / Desktop):** Dual-row calm floating bar (`Indonesia | Asia Tenggara` + filters on left, `Cuaca | Bandara | Sekitar | Logbook | Pantau` on right), right `InspectorDrawer`, bottom-left `AnalyticsPill`.
- **`>= 1280px` (`xl`):** Expanded status metadata, playback window selectors (`30m | 1j | 3j`), and simultaneous `AnalyticsPill` + `PlaybackBar`.

---

## 6. Architecture Overview

```mermaid
flowchart LR
  User["Browser / PWA (React 19 + MapLibre GL)"] --> Proxy["Fastify Proxy & Recorder (:3001)"]
  User -->|"Client-side tiles"| RV["RainViewer Radar API"]
  Proxy --> ADSB["adsb.lol / adsb.fi / OpenSky"]
  Proxy --> Meta["adsbdb.com / hexdb.io"]
  Proxy --> Photos["Planespotters.net Public API"]
  Proxy --> Store[("Atomic JSON History (.data/history.json)")]
```

---

## 7. Known Data Limitations

- Free volunteer ADS-B receivers are dense across Singapore, Malaysia, Thailand, Manila, Northern Borneo, Sumatra/Malacca, and West-Central Java, while **Bali, Sulawesi, Maluku, and Papua** frequently show sparse or zero live traffic on free feeds.
- Switching to **Asia Tenggara** or connecting a paid key (`AIRPLANES_LIVE_API_KEY`) / personal RTL-SDR feeder increases coverage without altering the app architecture.
- Public route databases (`adsbdb`/`hexdb`) do not publish schedules for all private jets, military flights, or charter callsigns.

---

## 8. Acceptance & QA Checklist

- [x] `npm run typecheck` passes on both `server/` and `client/`.
- [x] `npm run build` succeeds with Workbox SW (`dist/sw.js`) and `manifest.webmanifest`.
- [x] Zero `transition-all` declarations and zero `innerHTML` DOM sinks.
- [x] Security headers, CORS allowlist, invalid param rejection (`400`), and rate limiter verified live.
- [x] Real ADS-B recording persists to `server/.data/history.json` and replays cleanly with accurate photos and metadata.
- [x] Responsive layouts checked across mobile (`390px`), iPad Mini (`768px`), and desktop (`1024px+`); full-screen expanded mobile sheet prevents clipping.

---

## 9. Future Roadmap

- Optional direct **local RTL-SDR (`aircraft.json`)** feeder input for hobbyists operating home receivers.
- Historical flight-track export (GPX / GeoJSON) from `Riwayat` recordings.
- Automated Playwright responsive visual regression suite in CI (`390px`, `768px`, `1024px`, `1440px`, dark & light themes).
- Optional authenticated OpenSky credentials support for higher polling headroom.
