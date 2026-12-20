import { memo, useEffect, useRef } from "react";
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type Marker } from "maplibre-gl";
import type {
  AircraftDetailResponse,
  AirportSummaryItem,
  FlightRecord,
  RadarMode,
  Region,
  SpotterLocation,
  ThemeMode
} from "../types/flight";
import { buildGreatCircleArc, projectDeadReckoning } from "../utils/geo";

interface RadarMapProps {
  flights: FlightRecord[];
  snapshotReceivedAt: number;
  selectedHex: string | null;
  selectedDetail: AircraftDetailResponse | null;
  followMode: boolean;
  mode: RadarMode;
  theme: ThemeMode;
  region: Region;
  timeScale: number;
  focusRequestId: number;
  weatherTileUrl: string | null;
  airports: AirportSummaryItem[];
  showAirports: boolean;
  userLocation: SpotterLocation | null;
  onSelectFlight: (hex: string) => void;
  onSelectAirport: (iata: string) => void;
  onClearSelection: () => void;
  onDisableFollow: () => void;
}

const SOURCE_AIRCRAFT = "skynusa-aircraft";
const SOURCE_TRAILS = "skynusa-trails";
const SOURCE_FLOWN_TRACK = "skynusa-flown-track";
const SOURCE_ARC_COMPLETED = "skynusa-arc-completed";
const SOURCE_ARC_REMAINING = "skynusa-arc-remaining";
const SOURCE_ENDPOINTS = "skynusa-endpoints";
const SOURCE_WEATHER = "skynusa-weather";
const LAYER_WEATHER = "weather-radar-layer";

const MAP_PALETTES = {
  dark: {
    ocean: "#06080C",
    landmass: "#151e31",
    neighbor: "#0b101a",
    coastline: "rgba(148, 163, 184, 0.24)",
    domestic: "#F59E0B",
    intl: "#38BDF8",
    cargo: "#10B981",
    private: "#A78BFA",
    endpointCore: "#06080C",
    badgeBg: "rgba(11, 15, 23, 0.90)",
    badgeBorder: "rgba(255, 255, 255, 0.14)",
    badgeShadow: "0 10px 28px rgba(0, 0, 0, 0.55)",
    badgeInk: "#F8FAFC",
    badgeRouteInk: "#CBD5E1",
    badgeDot: "#64748B",
    epBg: "rgba(6, 8, 12, 0.86)",
    epInk: "#CBD5E1",
    trailOpacity: 0.16,
    trailSelectedOpacity: 0.38
  },
  light: {
    ocean: "#E4ECF5",
    landmass: "#FAFBFD",
    neighbor: "#EEF3F9",
    coastline: "rgba(100, 116, 139, 0.32)",
    domestic: "#D97706",
    intl: "#0284C7",
    cargo: "#059669",
    private: "#7C3AED",
    endpointCore: "#FFFFFF",
    badgeBg: "rgba(255, 255, 255, 0.95)",
    badgeBorder: "rgba(15, 23, 42, 0.12)",
    badgeShadow: "0 6px 20px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.08)",
    badgeInk: "#0F172A",
    badgeRouteInk: "#334155",
    badgeDot: "#94A3B8",
    epBg: "rgba(255, 255, 255, 0.92)",
    epInk: "#334155",
    trailOpacity: 0.24,
    trailSelectedOpacity: 0.5
  }
} as const;

type VisualKind = "domestik" | "internasional" | "kargo" | "privat";

function getVisualKind(flight: FlightRecord): VisualKind {
  if (flight.flightKind === "kargo") return "kargo";
  if (flight.flightKind === "privat") return "privat";
  return flight.category === "domestik" ? "domestik" : "internasional";
}

function getVisualAccent(kind: VisualKind, theme: ThemeMode): string {
  const pal = MAP_PALETTES[theme];
  if (kind === "kargo") return pal.cargo;
  if (kind === "privat") return pal.private;
  return kind === "domestik" ? pal.domestic : pal.intl;
}

function createAircraftSprite(
  color: string,
  active: boolean,
  outlineColor: string,
  shape: "commercial" | "cargo" | "private" = "commercial"
): ImageData {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new ImageData(size, size);
  }

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);

  if (active) {
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, `${color}58`);
    grad.addColorStop(0.55, `${color}20`);
    grad.addColorStop(1, `${color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  const s = active ? 1.18 : 0.88;
  ctx.scale(s, s);

  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === "cargo") {
    // Broad widebody freighter silhouette (distinct wider nose & heavy wings)
    ctx.moveTo(0, -17.5);
    ctx.lineTo(3.4, -12.5);
    ctx.lineTo(3.4, -6.5);
    ctx.lineTo(17.2, 1.5);
    ctx.lineTo(17.2, 5.2);
    ctx.lineTo(3.4, 2.2);
    ctx.lineTo(2.9, 10.6);
    ctx.lineTo(8.0, 14.6);
    ctx.lineTo(8.0, 17.0);
    ctx.lineTo(0, 14.6);
    ctx.lineTo(-8.0, 17.0);
    ctx.lineTo(-8.0, 14.6);
    ctx.lineTo(-2.9, 10.6);
    ctx.lineTo(-3.4, 2.2);
    ctx.lineTo(-17.2, 5.2);
    ctx.lineTo(-17.2, 1.5);
    ctx.lineTo(-3.4, -6.5);
    ctx.lineTo(-3.4, -12.5);
  } else if (shape === "private") {
    // Sleek swept-wing business jet with sharp needle nose & compact T-tail
    ctx.moveTo(0, -18.5);
    ctx.lineTo(1.8, -5.5);
    ctx.lineTo(13.5, 4.2);
    ctx.lineTo(12.2, 6.2);
    ctx.lineTo(1.9, 2.2);
    ctx.lineTo(1.6, 12.2);
    ctx.lineTo(6.2, 15.2);
    ctx.lineTo(6.2, 17.0);
    ctx.lineTo(0, 15.2);
    ctx.lineTo(-6.2, 17.0);
    ctx.lineTo(-6.2, 15.2);
    ctx.lineTo(-1.6, 12.2);
    ctx.lineTo(-1.9, 2.2);
    ctx.lineTo(-12.2, 6.2);
    ctx.lineTo(-13.5, 4.2);
    ctx.lineTo(-1.8, -5.5);
  } else {
    ctx.moveTo(0, -17);
    ctx.lineTo(2.4, -7);
    ctx.lineTo(15.5, 2.2);
    ctx.lineTo(15.5, 5.2);
    ctx.lineTo(2.5, 1.5);
    ctx.lineTo(2.0, 10.5);
    ctx.lineTo(6.8, 14.5);
    ctx.lineTo(6.8, 16.5);
    ctx.lineTo(0, 14.2);
    ctx.lineTo(-6.8, 16.5);
    ctx.lineTo(-6.8, 14.5);
    ctx.lineTo(-2.0, 10.5);
    ctx.lineTo(-2.5, 1.5);
    ctx.lineTo(-15.5, 5.2);
    ctx.lineTo(-15.5, 2.2);
    ctx.lineTo(-2.4, -7);
  }
  ctx.closePath();
  ctx.fill();

  if (active) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.restore();
  return ctx.getImageData(0, 0, size, size);
}

function buildActiveBadgeElement(
  flight: FlightRecord,
  primaryCode: string,
  routeLabel: string | null,
  theme: ThemeMode
): HTMLDivElement {
  const pal = MAP_PALETTES[theme];
  const visualKind = getVisualKind(flight);
  const accent = getVisualAccent(visualKind, theme);

  const root = document.createElement("div");
  root.style.position = "relative";
  root.style.pointerEvents = "none";

  const pulse = document.createElement("div");
  pulse.className = "sn-pulse-ring";
  pulse.style.border = `1.5px solid ${accent}`;
  pulse.style.opacity = "0.55";
  root.appendChild(pulse);

  const pill = document.createElement("div");
  pill.style.position = "absolute";
  pill.style.left = "50%";
  pill.style.bottom = "24px";
  pill.style.transform = "translateX(-50%)";
  pill.style.display = "inline-flex";
  pill.style.alignItems = "center";
  pill.style.gap = "7px";
  pill.style.padding = "5px 10px";
  pill.style.borderRadius = "8px";
  pill.style.background = pal.badgeBg;
  pill.style.backdropFilter = "blur(12px)";
  pill.style.border = `1px solid ${pal.badgeBorder}`;
  pill.style.boxShadow = pal.badgeShadow;
  pill.style.whiteSpace = "nowrap";
  pill.style.fontFamily = '"JetBrains Mono", monospace';
  pill.style.fontSize = "11px";
  pill.style.fontWeight = "600";
  pill.style.letterSpacing = "0.02em";
  pill.style.color = pal.badgeInk;

  const dot = document.createElement("span");
  dot.style.width = "6px";
  dot.style.height = "6px";
  dot.style.borderRadius = "9999px";
  dot.style.background = accent;
  dot.style.display = "inline-block";
  dot.style.flexShrink = "0";
  pill.appendChild(dot);

  const codeEl = document.createElement("span");
  codeEl.textContent = primaryCode;
  pill.appendChild(codeEl);

  if (routeLabel) {
    const sep = document.createElement("span");
    sep.style.color = pal.badgeDot;
    sep.textContent = "•";
    pill.appendChild(sep);

    const routeEl = document.createElement("span");
    routeEl.style.color = pal.badgeRouteInk;
    routeEl.style.fontWeight = "500";
    routeEl.textContent = routeLabel;
    pill.appendChild(routeEl);
  }
  root.appendChild(pill);

  return root;
}

function buildEndpointLabelElement(
  iata: string,
  accent: string,
  theme: ThemeMode
): HTMLDivElement {
  const pal = MAP_PALETTES[theme];
  const el = document.createElement("div");
  el.style.pointerEvents = "none";
  el.style.marginTop = "16px";
  el.style.padding = "2px 6px";
  el.style.borderRadius = "5px";
  el.style.background = pal.epBg;
  el.style.border = `1px solid ${accent}55`;
  el.style.boxShadow = theme === "light" ? "0 2px 6px rgba(15,23,42,0.08)" : "none";
  el.style.fontFamily = '"JetBrains Mono", monospace';
  el.style.fontSize = "10px";
  el.style.fontWeight = "600";
  el.style.letterSpacing = "0.06em";
  el.style.color = pal.epInk;
  el.textContent = iata;
  return el;
}

export const RadarMap = memo(function RadarMap({
  flights,
  snapshotReceivedAt,
  selectedHex,
  selectedDetail,
  followMode,
  mode,
  theme,
  region,
  timeScale,
  focusRequestId,
  weatherTileUrl,
  airports,
  showAirports,
  userLocation,
  onSelectFlight,
  onSelectAirport,
  onClearSelection,
  onDisableFollow
}: RadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapLoadedRef = useRef(false);
  const activeMarkerRef = useRef<Marker | null>(null);
  const activeBadgeKeyRef = useRef<string>("");
  const endpointMarkersRef = useRef<Marker[]>([]);
  const endpointKeyRef = useRef<string>("");
  const airportMarkersRef = useRef<Marker[]>([]);
  const userMarkerRef = useRef<Marker | null>(null);
  const lastTrackKeyRef = useRef<string>("");
  const lastArcKeyRef = useRef<string>("");

  const flightsRef = useRef<FlightRecord[]>(flights);
  const snapshotAtRef = useRef<number>(snapshotReceivedAt);
  const selectedHexRef = useRef<string | null>(selectedHex);
  const selectedDetailRef = useRef<AircraftDetailResponse | null>(selectedDetail);
  const followModeRef = useRef<boolean>(followMode);
  const modeRef = useRef<RadarMode>(mode);
  const timeScaleRef = useRef<number>(timeScale);
  const themeRef = useRef<ThemeMode>(theme);
  const callbacksRef = useRef({
    onSelectFlight,
    onSelectAirport,
    onClearSelection,
    onDisableFollow
  });

  flightsRef.current = flights;
  snapshotAtRef.current = snapshotReceivedAt;
  selectedHexRef.current = selectedHex;
  selectedDetailRef.current = selectedDetail;
  followModeRef.current = followMode;
  modeRef.current = mode;
  timeScaleRef.current = timeScale;
  themeRef.current = theme;
  callbacksRef.current = { onSelectFlight, onSelectAirport, onClearSelection, onDisableFollow };

  const syncMapSources = (allowFollowPan: boolean) => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    const currentTheme = themeRef.current;
    const currentFlights = flightsRef.current;
    const elapsedSec = Math.max(0, (Date.now() - snapshotAtRef.current) / 1000);
    const speedFactor = timeScaleRef.current;
    const effectiveSec = elapsedSec * speedFactor;
    const activeHex = selectedHexRef.current?.toUpperCase() ?? null;

    const aircraftFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];
    const trailFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];
    let activeFlightPos: { flight: FlightRecord; lat: number; lon: number } | null = null;

    for (const flight of currentFlights) {
      const [lat, lon] = projectDeadReckoning(
        flight.lat,
        flight.lon,
        flight.groundSpeedKts,
        flight.track,
        effectiveSec
      );
      const isSelected = activeHex !== null && flight.hex.toUpperCase() === activeHex;
      const visualKind = getVisualKind(flight);
      const iconId = `plane-${visualKind}-${currentTheme}${isSelected ? "-active" : ""}`;

      aircraftFeatures.push({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [lon, lat]
        },
        properties: {
          hex: flight.hex,
          category: flight.category,
          visualKind,
          track: flight.track,
          icon: iconId,
          isSelected: isSelected ? 1 : 0
        }
      });

      const backHeading = (flight.track + 180) % 360;
      const trailDurationSec = isSelected ? 210 : 120;
      const [tailLat, tailLon] = projectDeadReckoning(
        lat,
        lon,
        Math.min(flight.groundSpeedKts, 520),
        backHeading,
        trailDurationSec
      );

      trailFeatures.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [
            [tailLon, tailLat],
            [lon, lat]
          ]
        },
        properties: {
          category: flight.category,
          visualKind,
          isSelected: isSelected ? 1 : 0
        }
      });

      if (isSelected) {
        activeFlightPos = { flight, lat, lon };
      }
    }

    (map.getSource(SOURCE_AIRCRAFT) as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: aircraftFeatures
    });
    (map.getSource(SOURCE_TRAILS) as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: trailFeatures
    });

    const completedSrc = map.getSource(SOURCE_ARC_COMPLETED) as GeoJSONSource | undefined;
    const remainingSrc = map.getSource(SOURCE_ARC_REMAINING) as GeoJSONSource | undefined;
    const flownTrackSrc = map.getSource(SOURCE_FLOWN_TRACK) as GeoJSONSource | undefined;
    const endpointsSrc = map.getSource(SOURCE_ENDPOINTS) as GeoJSONSource | undefined;
    const emptyFc: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

    if (activeFlightPos) {
      const { flight, lat, lon } = activeFlightPos;
      const detail =
        selectedDetailRef.current &&
        selectedDetailRef.current.hex.toUpperCase() === flight.hex.toUpperCase()
          ? selectedDetailRef.current
          : null;

      // Render real recorded ADS-B breadcrumb trail for the selected aircraft (skip redundant worker updates)
      const trackPts = detail?.trackHistory;
      if (trackPts && trackPts.length >= 2) {
        const accent = getVisualAccent(getVisualKind(flight), currentTheme);
        const trackKey = `${flight.hex}|${trackPts.length}|${lat.toFixed(3)}|${lon.toFixed(3)}|${accent}`;
        if (lastTrackKeyRef.current !== trackKey) {
          const coords: [number, number][] = trackPts.map((pt) => [pt.lon, pt.lat]);
          coords.push([lon, lat]);
          flownTrackSrc?.setData({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "LineString", coordinates: coords },
                properties: { accent }
              }
            ]
          });
          lastTrackKeyRef.current = trackKey;
        }
      } else if (lastTrackKeyRef.current !== "") {
        flownTrackSrc?.setData(emptyFc);
        lastTrackKeyRef.current = "";
      }

      const primaryCode =
        detail?.flightNumber || flight.flightNumber || flight.callsign;
      const routeLabel = detail?.route
        ? `${detail.route.origin.iata} → ${detail.route.destination.iata}`
        : flight.originIata && flight.destinationIata
          ? `${flight.originIata} → ${flight.destinationIata}`
          : null;

      const badgeKey = `${flight.hex}|${primaryCode}|${routeLabel ?? ""}|${flight.flightKind}|${currentTheme}`;
      if (!activeMarkerRef.current || activeBadgeKeyRef.current !== badgeKey) {
        activeMarkerRef.current?.remove();
        const el = buildActiveBadgeElement(flight, primaryCode, routeLabel, currentTheme);
        activeMarkerRef.current = new maplibregl.Marker({
          element: el,
          anchor: "center"
        })
          .setLngLat([lon, lat])
          .addTo(map);
        activeBadgeKeyRef.current = badgeKey;
      } else {
        activeMarkerRef.current.setLngLat([lon, lat]);
      }

      if (detail?.route) {
        const accent = getVisualAccent(getVisualKind(flight), currentTheme);
        const { origin, destination } = detail.route;
        const arcKey = `${flight.hex}|${origin.iata}|${destination.iata}|${lat.toFixed(3)}|${lon.toFixed(3)}|${accent}`;

        if (lastArcKeyRef.current !== arcKey) {
          const completedCoords = buildGreatCircleArc(origin.lat, origin.lon, lat, lon, 40);
          const remainingCoords = buildGreatCircleArc(lat, lon, destination.lat, destination.lon, 40);

          completedSrc?.setData({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "LineString", coordinates: completedCoords },
                properties: { accent }
              }
            ]
          });

          remainingSrc?.setData({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "LineString", coordinates: remainingCoords },
                properties: { accent }
              }
            ]
          });

          endpointsSrc?.setData({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [origin.lon, origin.lat] },
                properties: { iata: origin.iata, role: "origin", accent }
              },
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [destination.lon, destination.lat] },
                properties: { iata: destination.iata, role: "destination", accent }
              }
            ]
          });
          lastArcKeyRef.current = arcKey;
        }

        const epKey = `${origin.iata}-${destination.iata}-${accent}-${currentTheme}`;
        if (endpointKeyRef.current !== epKey) {
          for (const m of endpointMarkersRef.current) m.remove();
          endpointMarkersRef.current = [
            new maplibregl.Marker({
              element: buildEndpointLabelElement(origin.iata, accent, currentTheme),
              anchor: "top"
            })
              .setLngLat([origin.lon, origin.lat])
              .addTo(map),
            new maplibregl.Marker({
              element: buildEndpointLabelElement(destination.iata, accent, currentTheme),
              anchor: "top"
            })
              .setLngLat([destination.lon, destination.lat])
              .addTo(map)
          ];
          endpointKeyRef.current = epKey;
        }
      } else if (lastArcKeyRef.current !== "") {
        completedSrc?.setData(emptyFc);
        remainingSrc?.setData(emptyFc);
        endpointsSrc?.setData(emptyFc);
        lastArcKeyRef.current = "";
        if (endpointMarkersRef.current.length > 0) {
          for (const m of endpointMarkersRef.current) m.remove();
          endpointMarkersRef.current = [];
          endpointKeyRef.current = "";
        }
      }

      if (allowFollowPan && followModeRef.current) {
        map.easeTo({
          center: [lon, lat],
          duration: 850,
          easing: (t) => t
        });
      }
    } else {
      activeMarkerRef.current?.remove();
      activeMarkerRef.current = null;
      activeBadgeKeyRef.current = "";
      if (endpointMarkersRef.current.length > 0) {
        for (const m of endpointMarkersRef.current) m.remove();
        endpointMarkersRef.current = [];
        endpointKeyRef.current = "";
      }
      if (lastArcKeyRef.current !== "") {
        completedSrc?.setData(emptyFc);
        remainingSrc?.setData(emptyFc);
        endpointsSrc?.setData(emptyFc);
        lastArcKeyRef.current = "";
      }
      if (lastTrackKeyRef.current !== "") {
        flownTrackSrc?.setData(emptyFc);
        lastTrackKeyRef.current = "";
      }
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isMobileViewport = window.innerWidth < 1024;
    const initPal = MAP_PALETTES[themeRef.current];

    const map = new maplibregl.Map({
      container,
      style: {
        version: 8,
        sources: {
          "indonesia-stealth": {
            type: "geojson",
            data: "/data/indonesia-stealth.geojson"
          }
        },
        layers: [
          {
            id: "ocean-background",
            type: "background",
            paint: {
              "background-color": initPal.ocean
            }
          },
          {
            id: "region-landmass",
            type: "fill",
            source: "indonesia-stealth",
            filter: ["==", ["get", "isIndonesia"], false],
            paint: {
              "fill-color": initPal.neighbor,
              "fill-antialias": true
            }
          },
          {
            id: "indonesia-landmass",
            type: "fill",
            source: "indonesia-stealth",
            filter: ["==", ["get", "isIndonesia"], true],
            paint: {
              "fill-color": initPal.landmass,
              "fill-antialias": true
            }
          },
          {
            id: "indonesia-coastline",
            type: "line",
            source: "indonesia-stealth",
            filter: ["==", ["get", "isIndonesia"], true],
            paint: {
              "line-color": initPal.coastline,
              "line-width": 0.9
            }
          }
        ]
      },
      center:
        region === "sea"
          ? isMobileViewport ? [110, 5] : [112, 5.5]
          : isMobileViewport ? [111.5, -5.8] : [115.6, -2.9],
      zoom:
        region === "sea"
          ? isMobileViewport ? 2.9 : 3.55
          : isMobileViewport ? 4.05 : 4.55,
      minZoom: 2.6,
      maxZoom: 11,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: false
    });

    mapRef.current = map;

    map.on("load", () => {
      // Register both Dark and Daylight HiDPI aircraft icons (Commercial, Cargo Freighter, Private Jet)
      map.addImage("plane-domestik-dark", createAircraftSprite("#F59E0B", false, "#F8FAFC", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-internasional-dark", createAircraftSprite("#38BDF8", false, "#F8FAFC", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-kargo-dark", createAircraftSprite("#10B981", false, "#F8FAFC", "cargo"), { pixelRatio: 2 });
      map.addImage("plane-privat-dark", createAircraftSprite("#A78BFA", false, "#F8FAFC", "private"), { pixelRatio: 2 });
      map.addImage("plane-domestik-dark-active", createAircraftSprite("#F59E0B", true, "#F8FAFC", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-internasional-dark-active", createAircraftSprite("#38BDF8", true, "#F8FAFC", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-kargo-dark-active", createAircraftSprite("#10B981", true, "#F8FAFC", "cargo"), { pixelRatio: 2 });
      map.addImage("plane-privat-dark-active", createAircraftSprite("#A78BFA", true, "#F8FAFC", "private"), { pixelRatio: 2 });

      map.addImage("plane-domestik-light", createAircraftSprite("#D97706", false, "#0F172A", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-internasional-light", createAircraftSprite("#0284C7", false, "#0F172A", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-kargo-light", createAircraftSprite("#059669", false, "#0F172A", "cargo"), { pixelRatio: 2 });
      map.addImage("plane-privat-light", createAircraftSprite("#7C3AED", false, "#0F172A", "private"), { pixelRatio: 2 });
      map.addImage("plane-domestik-light-active", createAircraftSprite("#D97706", true, "#FFFFFF", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-internasional-light-active", createAircraftSprite("#0284C7", true, "#FFFFFF", "commercial"), { pixelRatio: 2 });
      map.addImage("plane-kargo-light-active", createAircraftSprite("#059669", true, "#FFFFFF", "cargo"), { pixelRatio: 2 });
      map.addImage("plane-privat-light-active", createAircraftSprite("#7C3AED", true, "#FFFFFF", "private"), { pixelRatio: 2 });

      const emptyFc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: []
      };

      map.addSource(SOURCE_TRAILS, { type: "geojson", data: emptyFc });
      map.addSource(SOURCE_FLOWN_TRACK, { type: "geojson", data: emptyFc });
      map.addSource(SOURCE_ARC_REMAINING, { type: "geojson", data: emptyFc });
      map.addSource(SOURCE_ARC_COMPLETED, { type: "geojson", data: emptyFc });
      map.addSource(SOURCE_ENDPOINTS, { type: "geojson", data: emptyFc });
      map.addSource(SOURCE_AIRCRAFT, { type: "geojson", data: emptyFc });

      const pal = MAP_PALETTES[themeRef.current];

      map.addLayer({
        id: "trails-layer",
        type: "line",
        source: SOURCE_TRAILS,
        paint: {
          "line-color": [
            "match",
            ["get", "visualKind"],
            "kargo",
            pal.cargo,
            "privat",
            pal.private,
            "domestik",
            pal.domestic,
            pal.intl
          ],
          "line-width": ["case", ["==", ["get", "isSelected"], 1], 1.6, 1.0],
          "line-opacity": [
            "case",
            ["==", ["get", "isSelected"], 1],
            pal.trailSelectedOpacity,
            pal.trailOpacity
          ]
        },
        layout: { "line-cap": "round" }
      });

      map.addLayer({
        id: "flown-track-layer",
        type: "line",
        source: SOURCE_FLOWN_TRACK,
        paint: {
          "line-color": ["get", "accent"],
          "line-width": 2.4,
          "line-opacity": 0.85
        },
        layout: { "line-cap": "round", "line-join": "round" }
      });

      map.addLayer({
        id: "arc-remaining-layer",
        type: "line",
        source: SOURCE_ARC_REMAINING,
        paint: {
          "line-color": ["get", "accent"],
          "line-width": 1.6,
          "line-opacity": 0.38,
          "line-dasharray": [2.5, 3]
        },
        layout: { "line-cap": "round" }
      });

      map.addLayer({
        id: "arc-completed-layer",
        type: "line",
        source: SOURCE_ARC_COMPLETED,
        paint: {
          "line-color": ["get", "accent"],
          "line-width": 2.3,
          "line-opacity": 0.94
        },
        layout: { "line-cap": "round" }
      });

      map.addLayer({
        id: "endpoints-halo",
        type: "circle",
        source: SOURCE_ENDPOINTS,
        paint: {
          "circle-radius": 7,
          "circle-color": ["get", "accent"],
          "circle-opacity": 0.22
        }
      });

      map.addLayer({
        id: "endpoints-dot",
        type: "circle",
        source: SOURCE_ENDPOINTS,
        paint: {
          "circle-radius": 3.5,
          "circle-color": pal.endpointCore,
          "circle-stroke-width": 2,
          "circle-stroke-color": ["get", "accent"]
        }
      });

      map.addLayer({
        id: "aircraft-layer",
        type: "symbol",
        source: SOURCE_AIRCRAFT,
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3.5,
            0.55,
            5.5,
            0.78,
            8.5,
            1.02
          ],
          "icon-rotate": ["get", "track"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "symbol-sort-key": ["get", "isSelected"]
        }
      });

      mapLoadedRef.current = true;
      syncMapSources(false);
    });

    map.on("mouseenter", "aircraft-layer", () => {
      map.getCanvas().style.cursor = "pointer";
    });

    map.on("mouseleave", "aircraft-layer", () => {
      map.getCanvas().style.cursor = "";
    });

    map.on("click", (event) => {
      const hitFeatures = map.queryRenderedFeatures(event.point, {
        layers: ["aircraft-layer"]
      });

      if (hitFeatures.length > 0) {
        const hex = hitFeatures[0].properties?.hex;
        if (typeof hex === "string" && hex.length > 0) {
          callbacksRef.current.onSelectFlight(hex);
          return;
        }
      }

      callbacksRef.current.onClearSelection();
    });

    map.on("dragstart", () => {
      if (followModeRef.current) {
        callbacksRef.current.onDisableFollow();
      }
    });

    const tickInterval = window.setInterval(() => {
      if (document.hidden || timeScaleRef.current === 0) return;
      syncMapSources(true);
    }, 1000);

    return () => {
      window.clearInterval(tickInterval);
      activeMarkerRef.current?.remove();
      activeMarkerRef.current = null;
      for (const m of endpointMarkersRef.current) m.remove();
      endpointMarkersRef.current = [];
      endpointKeyRef.current = "";
      for (const m of airportMarkersRef.current) m.remove();
      airportMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Repaint MapLibre layers instantaneously when toggling Dark <-> Daylight theme
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const pal = MAP_PALETTES[theme];

    map.setPaintProperty("ocean-background", "background-color", pal.ocean);
    map.setPaintProperty("region-landmass", "fill-color", pal.neighbor);
    map.setPaintProperty("indonesia-landmass", "fill-color", pal.landmass);
    map.setPaintProperty("indonesia-coastline", "line-color", pal.coastline);
    map.setPaintProperty("trails-layer", "line-color", [
      "match",
      ["get", "visualKind"],
      "kargo",
      pal.cargo,
      "privat",
      pal.private,
      "domestik",
      pal.domestic,
      pal.intl
    ]);
    map.setPaintProperty("trails-layer", "line-opacity", [
      "case",
      ["==", ["get", "isSelected"], 1],
      pal.trailSelectedOpacity,
      pal.trailOpacity
    ]);
    map.setPaintProperty("endpoints-dot", "circle-color", pal.endpointCore);

    syncMapSources(false);
  }, [theme]);

  // RainViewer live precipitation radar overlay (placed cleanly below aircraft trails)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    if (map.getLayer(LAYER_WEATHER)) map.removeLayer(LAYER_WEATHER);
    if (map.getSource(SOURCE_WEATHER)) map.removeSource(SOURCE_WEATHER);

    if (weatherTileUrl) {
      map.addSource(SOURCE_WEATHER, {
        type: "raster",
        tiles: [weatherTileUrl],
        tileSize: 256,
        maxzoom: 7
      });
      map.addLayer(
        {
          id: LAYER_WEATHER,
          type: "raster",
          source: SOURCE_WEATHER,
          paint: {
            "raster-opacity": theme === "dark" ? 0.5 : 0.36,
            "raster-fade-duration": 250
          }
        },
        "trails-layer"
      );
    }
  }, [weatherTileUrl, theme]);

  // Clickable airport markers (HTML monospace pills, zero MapLibre glyph dependency)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    for (const m of airportMarkersRef.current) m.remove();
    airportMarkersRef.current = [];

    if (!showAirports || airports.length === 0) return;

    const pal = MAP_PALETTES[theme];
    const markers: Marker[] = [];
    for (const item of airports) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sn-airport-pill";
      btn.title = `${item.airport.name}, ${item.airport.city} (${item.nearbyCount} pesawat sekitar)`;
      btn.style.display = "inline-flex";
      btn.style.alignItems = "center";
      btn.style.gap = "4px";
      btn.style.padding = "2px 6px";
      btn.style.borderRadius = "6px";
      btn.style.background = pal.epBg;
      btn.style.border = `1px solid ${pal.badgeBorder}`;
      btn.style.fontFamily = '"JetBrains Mono", monospace';
      btn.style.fontSize = "10px";
      btn.style.fontWeight = "600";
      btn.style.color = pal.badgeInk;
      btn.style.cursor = "pointer";
      btn.style.boxShadow = pal.badgeShadow;
      const dot = document.createElement("span");
      dot.style.width = "5px";
      dot.style.height = "5px";
      dot.style.borderRadius = "9999px";
      dot.style.background = item.nearbyCount > 0 ? "#10B981" : pal.badgeDot;
      dot.style.display = "inline-block";
      btn.appendChild(dot);

      const code = document.createElement("span");
      code.textContent = item.airport.iata;
      btn.appendChild(code);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        callbacksRef.current.onSelectAirport(item.airport.iata);
      });
      markers.push(
        new maplibregl.Marker({ element: btn, anchor: "center" })
          .setLngLat([item.airport.lon, item.airport.lat])
          .addTo(map)
      );
    }
    airportMarkersRef.current = markers;
  }, [showAirports, airports, theme]);

  // Observer GPS beacon dot when Spotter "Di Sekitar" location is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (!userLocation) return;

    const root = document.createElement("div");
    root.style.position = "relative";
    root.style.width = "14px";
    root.style.height = "14px";
    root.style.pointerEvents = "none";
    const ring = document.createElement("div");
    ring.className = "sn-pulse-ring";
    ring.style.border = "1.5px solid #10B981";
    ring.style.width = "30px";
    ring.style.height = "30px";
    ring.style.opacity = "0.55";
    root.appendChild(ring);

    const core = document.createElement("div");
    core.style.width = "12px";
    core.style.height = "12px";
    core.style.borderRadius = "9999px";
    core.style.background = "#10B981";
    core.style.border = "2px solid #F8FAFC";
    core.style.boxShadow = "0 0 12px rgba(16,185,129,0.7)";
    core.style.margin = "1px";
    root.appendChild(core);

    userMarkerRef.current = new maplibregl.Marker({ element: root, anchor: "center" })
      .setLngLat([userLocation.lon, userLocation.lat])
      .addTo(map);
  }, [userLocation]);

  useEffect(() => {
    syncMapSources(false);
  }, [flights, snapshotReceivedAt, selectedHex, selectedDetail, mode]);

  // Re-frame the camera whenever the radar region changes (Indonesia <-> Asia Tenggara)
  const lastRegionRef = useRef<Region>(region);
  useEffect(() => {
    if (lastRegionRef.current === region) return;
    lastRegionRef.current = region;
    const map = mapRef.current;
    if (!map) return;
    const isMobileViewport = window.innerWidth < 1024;
    if (region === "sea") {
      map.easeTo({
        center: isMobileViewport ? [110, 5] : [112, 5.5],
        zoom: isMobileViewport ? 2.9 : 3.55,
        duration: 1100
      });
    } else {
      map.easeTo({
        center: isMobileViewport ? [111.5, -5.8] : [115.6, -2.9],
        zoom: isMobileViewport ? 4.05 : 4.55,
        duration: 1100
      });
    }
  }, [region]);

  useEffect(() => {
    if (focusRequestId === 0) return;
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !selectedHex) return;

    const match = flights.find(
      (f) => f.hex.toUpperCase() === selectedHex.toUpperCase()
    );
    if (!match) return;

    const elapsedSec = Math.max(0, (Date.now() - snapshotReceivedAt) / 1000);
    const [lat, lon] = projectDeadReckoning(
      match.lat,
      match.lon,
      match.groundSpeedKts,
      match.track,
      elapsedSec * timeScale
    );

    const isMobileViewport = window.innerWidth < 1024;
    map.easeTo({
      center: [lon, lat],
      zoom: Math.max(map.getZoom(), isMobileViewport ? 5.2 : 5.6),
      duration: 900,
      padding: isMobileViewport
        ? { top: 80, bottom: 260, left: 20, right: 20 }
        : { top: 80, bottom: 40, left: 40, right: 380 }
    });
  }, [focusRequestId]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-full w-full bg-[var(--sn-canvas-ocean)]"
      aria-label="Peta Radar Wilayah Udara Indonesia"
      role="application"
    />
  );
});
