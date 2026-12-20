# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Everyday Indonesian passengers, travelers, and families checking where a domestic or international flight is over Indonesia, how far along the journey it is, and when it will arrive in local Indonesian time (`WIB`, `WITA`, `WIT`).

## Product Purpose

SkyNusa is a real-time Indonesian airspace flight tracker and telemetry PWA. It turns live ADS-B signals into calm, immediately scannable flight progress, arrival ETAs, aircraft identity (photo, airline, exact model, registration), and live route geometry across the Indonesian archipelago. Success means a family member or passenger can find a flight in seconds (by flight number like `GA 402`, route like `CGK-DPS`, or map tap), read arrival time and remaining duration at a glance, and share live flight info cleanly without wading through noisy aviation jargon or cluttered map chrome.

## Positioning

Purpose-built for Indonesian airspace and Indonesian passengers: warm Nusantara domestic hierarchy paired with calm international overflight separation, dual Dark Night-Radar and Daylight Aeronautical-Chart themes, natural Bahasa Indonesia copy, local `WIB`/`WITA`/`WIT` ETAs, and instant 1-tap flight summary sharing.

## Operating Context

Used on both desktop monitors and mobile phones (frequently in bright daytime waiting rooms, airports, or outdoors as well as dim evening rooms), installed optionally as a standalone PWA. Backed by a local Node.js/Fastify aggregator proxying live `adsb.lol`, `adsb.fi`, and `OpenSky Network` feeds, real-time `adsbdb`/`hexdb` airframe and route enrichment, `Planespotters.net` photos, and a `Riwayat` 8x simulation playback mode.

## Capabilities and Constraints

- Live Indonesian airspace map (`MapLibre GL JS` + offline Natural Earth 50m GeoJSON) with 1-second dead-reckoning interpolation between 10-second backend polls.
- Dual-theme support: Dark Night Radar and crisp Daylight Aeronautical Chart with instant map + HUD synchronization and persistent preference.
- Instant `⌘K` / `Ctrl+K` flight search across IATA flight numbers (`GA 402`, `ID 6566`, `QG 640`), ICAO callsigns, registrations, airlines, and airport IATA codes.
- Category filtering (`Semua`, `Domestik`, `Internasional`), Follow Mode (`Ikuti`), 1-tap shareable flight status copy (`Salin Info`), interactive 15-minute altitude profile, and draggable mobile bottom sheet.
- Must remain truthful about live ADS-B limitations: never fabricate routes or aircraft models when upstream feeds omit them; preserve clear loading, empty, and disconnected recovery states.

## Brand Commitments

- Brand name: **SkyNusa** (*Indonesian Airspace Telemetry*), geometric delta-wing over equatorial arc emblem.
- Preserve the incumbent frameless spatial map-first layout and dark obsidian-amber/cyan foundation while giving SkyNusa a sharper, unmistakable Nusantara instrument identity and crisp daylight counterpart.
- Natural, clear Bahasa Indonesia UI copy throughout.

## Evidence on Hand

- Connected Figma design file: `https://www.figma.com/design/bCgWuOoONbLJud6rVWz94R` (Desktop `1440x900`, Mobile `390x844`, Operational States).
- Live full-stack monorepo in `d:\SkyNusa` (`client/` React 19 + Vite 6 + Tailwind v4 + MapLibre GL + PWA; `server/` Fastify + TypeScript).
- Offline Natural Earth stealth cartography at `client/public/data/indonesia-stealth.geojson`.

## Product Principles

1. **Arrival and progress first:** Passengers and families scan flight code, route, progress, and local ETA before technical telemetry.
2. **Map stays quiet and readable:** Only the active selected flight displays a map badge and Great Circle route; background traffic stays clean and scannable in both light and dark themes.
3. **Calm precision over decorative chrome:** Single-layer elevation, concentric corner radii, tabular numbers, and purposeful motion under 300ms with zero nested-box clutter.
4. **Honest live telemetry:** Never invent unverified routes or models; degrade gracefully with clear Indonesian recovery actions.

## Accessibility & Inclusion

- WCAG AA contrast (`>= 4.5:1` body text, `>= 3:1` large text and interactive boundaries) across both Dark and Daylight themes.
- Full keyboard navigation, visible `:focus-visible` indicators, `>= 44x44px` mobile touch targets, `prefers-reduced-motion` compliance, and pinch-zoom enabled.
