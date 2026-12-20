---
version: 2.0.0
name: SkyNusa-Nusantara-Flight-Instrument
themes:
  - dark (Night Radar)
  - light (Daylight Aeronautical Chart)
description: >-
  Refined dual-theme flight tracking design system for SkyNusa (Indonesian Airspace Telemetry),
  tailored for everyday Indonesian passengers and families tracking live flights and arrival ETAs
  with unmistakable Nusantara instrument craft, concentric radii, single-declaration elevation,
  and responsive micro-interactions.

colors:
  dark:
    canvas-ocean: "#06080C"
    canvas-landmass: "#101624"
    canvas-neighbor: "#090D15"
    canvas-coastline: "rgba(148, 163, 184, 0.10)"
    surface-hud: "rgba(11, 15, 23, 0.88)"
    surface-hud-solid: "#0B0F17"
    surface-subtle: "rgba(255, 255, 255, 0.045)"
    surface-hover: "rgba(255, 255, 255, 0.08)"
    ring-hairline: "rgba(255, 255, 255, 0.08)"
    divider-hairline: "rgba(255, 255, 255, 0.07)"
    ink-primary: "#F8FAFC"
    ink-secondary: "#CBD5E1"
    ink-muted: "#94A3B8"
    ink-unit: "#64748B"
    accent-domestic: "#F59E0B"
    accent-domestic-soft: "rgba(245, 158, 11, 0.16)"
    accent-intl: "#38BDF8"
    accent-intl-soft: "rgba(56, 189, 248, 0.16)"
    status-ontime: "#10B981"
    status-alert: "#F43F5E"
  light:
    canvas-ocean: "#E4ECF5"
    canvas-landmass: "#FAFBFD"
    canvas-neighbor: "#EEF3F9"
    canvas-coastline: "rgba(15, 23, 42, 0.10)"
    surface-hud: "rgba(255, 255, 255, 0.92)"
    surface-hud-solid: "#FFFFFF"
    surface-subtle: "rgba(15, 23, 42, 0.04)"
    surface-hover: "rgba(15, 23, 42, 0.075)"
    ring-hairline: "rgba(15, 23, 42, 0.08)"
    divider-hairline: "rgba(15, 23, 42, 0.08)"
    ink-primary: "#0F172A"
    ink-secondary: "#334155"
    ink-muted: "#52627A"
    ink-unit: "#64748B"
    accent-domestic: "#B45309"
    accent-domestic-map: "#D97706"
    accent-domestic-soft: "rgba(217, 119, 6, 0.13)"
    accent-intl: "#0369A1"
    accent-intl-map: "#0284C7"
    accent-intl-soft: "rgba(2, 132, 199, 0.12)"
    status-ontime: "#047857"
    status-alert: "#BE123C"

radii:
  # Concentric radius scale: outerRadius = innerRadius + padding
  shell-outer: 16px
  control-inner: 10px # inside 6px (p-1.5) container
  segment-item: 8px   # inside 4px (p-1) segmented group
  badge: 6px
  pill: 9999px

motion:
  ease-out: "cubic-bezier(0.23, 1, 0.32, 1)"
  ease-drawer: "cubic-bezier(0.32, 0.72, 0, 1)"
  press-scale: 0.97
  press-duration: 120ms
  ui-transition-max: 240ms
  command-palette-open: 0ms # Instant keyboard-initiated response

typography:
  ui-sans: "Plus Jakarta Sans"
  telemetry-mono: "JetBrains Mono"
  tabular-nums: true
  heading-wrap: balance
---

# SkyNusa Design System v2.0 (Dual-Theme Nusantara Flight Instrument)

## 1. Visual Signature & Passenger-First Hierarchy

SkyNusa preserves its calm, map-first Indonesian airspace layout while elevating two core dimensions:

1. **Passenger & Family Arrival Clarity First:** Inside the Inspector Drawer and Mobile Bottom Sheet, the journey header (`CGK` -> `DPS`) and **Hero ETA Strip** (`Tiba 14:45 WITA` • `Sisa 42 menit` • `Tepat Waktu`) lead the reading hierarchy above technical telemetry. Speed leads in familiar `km/j` with aviation `KTS` beside it; altitude shows `FT` alongside `km` so everyday travelers understand height immediately. A 1-tap `Salin Info` button lets families paste live flight status straight into chat.
2. **Unmistakable Dual-Theme Nusantara Craft:**
   - **Night Radar (Dark):** Deep obsidian sea (`#06080C`), dark indigo-slate archipelago (`#101624`) with an ultra-subtle coastal edge (`rgba(148,163,184,0.10)`), crisp single-layer matte glass panels (`rgba(11,15,23,0.88)`) anchored by a single `1px` top/outer specular hairline ring (zero nested cards), warm Nusantara Amber (`#F59E0B`) for Domestic Indonesia, and Radar Cyan (`#38BDF8`) for International.
   - **Daylight Chart (Light):** Inspired by Swiss/Japanese daylight aeronautical maps — cool mineral slate-blue ocean (`#E4ECF5`), warm alabaster archipelago landmass (`#FAFBFD`) with quiet coastal contours (`rgba(15,23,42,0.10)`), elevated daylight paper shells (`rgba(255,255,255,0.92)`) using layered shadow-as-border (`0 0 0 1px rgba(15,23,42,0.08)` + soft ambient lift), high-contrast Ochre Amber (`#B45309`/`#D97706`) for Domestic and Deep Cerulean (`#0369A1`/`#0284C7`) for International.

## 2. Surface & Micro-Interaction Craft

- **Zero Nested Cards:** All sections inside the Inspector Drawer and Analytics Pill sit on one unified surface separated strictly by `1px` hairlines and generous vertical rhythm (`16px-20px`).
- **Concentric Corner Radii:** Floating bars/panels use `16px` radius; controls nested inside `6px` padding use `10px`; buttons nested inside `4px` segmented controls use `8px`.
- **Single-Declaration Elevation:** Dark surfaces rely on a crisp `1px` luminous ring (`0 0 0 1px rgba(255,255,255,0.08)`) + deep ground separation; light surfaces use a 3-layer crisp shadow-as-border with zero muddy outlines.
- **Responsive Tactile Motion:** Buttons press subtly (`scale(0.97)`, `120ms`, `cubic-bezier(0.23, 1, 0.32, 1)`); explicit CSS transition properties only (never `transition: all`); keyboard-triggered `⌘K` Command Search opens instantaneously (`0ms`); icon swaps (`Salin Info` -> `Tersalin`) crossfade cleanly in a fixed grid slot; `@media (prefers-reduced-motion: reduce)` preserves static cues with zero motion.
- **Map Label Discipline:** Only the single selected flight renders a map badge (`GA 402 • CGK → DPS`), pulse halo, Great Circle Arc, and origin/destination IATA pills.
