import { AIRPORTS, CALLSIGN_ROUTE_TABLE, haversineKm } from "../data/indonesiaRoutes.js";
import {
  classifyFlight,
  classifyFlightKind,
  deriveFlightNumber,
  deriveStatusText,
  formatCallsign,
  resolveAircraftModel,
  resolveAirlineName
} from "./classifier.js";
import {
  getCachedAircraftMeta,
  getCachedRouteMeta,
  scheduleBackgroundEnrichment
} from "./flightMetadataService.js";
import { buildSimulatedAltitudeHistory, getSimulatedFlights } from "./simulationEngine.js";
import {
  getAircraftTrack,
  getHistoryMeta,
  recordFrame,
  sliceHistory,
  updateHistoryMeta,
  type HistoryFrame
} from "./historyService.js";
import type {
  AirportBoardEntry,
  AirportBoardResponse,
  AirportSummaryItem,
  AirspaceSummary,
  AltitudePoint,
  DataSource,
  FlightRecord,
  FlightsResponse,
  Region,
  TrackPoint
} from "../types.js";

const CACHE_TTL_MS = 10_000;
const USER_AGENT = "SkyNusa/1.0 (+https://skynusa.app/contact)";
const REGION_BOUNDS: Record<Region, { minLat: number; maxLat: number; minLon: number; maxLon: number }> = {
  id: { minLat: -11, maxLat: 6, minLon: 95, maxLon: 141 },
  sea: { minLat: -11, maxLat: 24, minLon: 92, maxLon: 141 }
};

const REGION_HUBS: Record<Region, Array<[number, number]>> = {
  id: [
    [-6.13, 106.66], // Jakarta & West-Central Java
    [1.25, 103.95], // Batam, Singapore & Riau Islands
    [4.55, 114.8], // Kalimantan Utara, Sarawak, Sabah & Brunei
    [-7.4, 112.8], // Surabaya, Central/East Java & Bali
    [2.5, 99.6], // Medan, North Sumatra & Malacca Strait
    [-5.06, 119.55] // Makassar, Sulawesi & Eastern Corridor
  ],
  sea: [
    [-6.13, 106.66], // Jakarta
    [1.25, 103.95], // Singapore & Batam
    [3.1, 101.7], // Kuala Lumpur
    [13.7, 100.75], // Bangkok
    [8.1, 98.3], // Phuket & Andaman Sea
    [10.8, 106.7], // Ho Chi Minh City
    [21.0, 105.8], // Hanoi
    [14.5, 121.0], // Manila
    [10.3, 123.9], // Cebu & Visayas
    [5.9, 116.05], // Kota Kinabalu & Brunei
    [-7.4, 112.8], // Surabaya & Bali
    [-5.06, 119.55], // Makassar & Sulawesi
    [2.5, 99.6] // Medan & Malacca Strait
  ]
};

const HUB_BUFFER_TTL: Record<Region, number> = { id: 75_000, sea: 150_000 };

interface CachedPayload {
  source: DataSource;
  timestamp: number;
  flights: FlightRecord[];
  summary: AirspaceSummary;
}

interface RegionState {
  liveCache: CachedPayload | null;
  inflight: Promise<CachedPayload> | null;
  hubCursor: number;
  hubBuffer: Map<string, { flight: FlightRecord; seenAt: number }>;
}

const regionStates: Record<Region, RegionState> = {
  id: { liveCache: null, inflight: null, hubCursor: 0, hubBuffer: new Map() },
  sea: { liveCache: null, inflight: null, hubCursor: 0, hubBuffer: new Map() }
};

// Rolling 15-minute altitude history keyed by aircraft hex
const liveHistoryMap = new Map<string, Array<{ ts: number; altitudeFt: number; speedKts: number }>>();
const latestFlightByHex = new Map<string, FlightRecord>();

interface AdsbLolAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  ownOp?: string;
  category?: string;
  squawk?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | "ground";
  alt_geom?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  geom_rate?: number;
}

interface AdsbLolResponse {
  ac?: AdsbLolAircraft[];
}

function isInsideRegion(lat: number, lon: number, region: Region): boolean {
  const b = REGION_BOUNDS[region];
  return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
}

/**
 * Applies cached real-time metadata (adsbdb/hexdb) onto a FlightRecord so names,
 * flight numbers, registrations, models, and routes match Flightradar24.
 */
function applyMetadataToFlight(flight: FlightRecord): FlightRecord {
  const acMeta = getCachedAircraftMeta(flight.hex);
  const routeMeta = getCachedRouteMeta(flight.rawCallsign);

  const registration = acMeta?.registration || flight.registration;
  const icaoType = acMeta?.icaoType || flight.aircraftIcaoType;
  const aircraftType =
    acMeta?.aircraftType ||
    (icaoType ? resolveAircraftModel(icaoType, acMeta?.manufacturer) : flight.aircraftType);

  const flightNumber =
    deriveFlightNumber(flight.rawCallsign) ||
    routeMeta?.flightNumber ||
    flight.flightNumber;

  const airline = resolveAirlineName(
    flight.rawCallsign,
    flight.category,
    acMeta?.registeredOwner,
    routeMeta?.airlineName
  );

  let originIata = flight.originIata;
  let destinationIata = flight.destinationIata;
  let originCity = flight.originCity;
  let destinationCity = flight.destinationCity;

  if (routeMeta?.origin && routeMeta?.destination) {
    originIata = routeMeta.origin.iata;
    destinationIata = routeMeta.destination.iata;
    originCity = routeMeta.origin.city;
    destinationCity = routeMeta.destination.city;
  } else if (!originIata || !destinationIata) {
    const exactKnown = CALLSIGN_ROUTE_TABLE[flight.rawCallsign];
    if (exactKnown && AIRPORTS[exactKnown[0]] && AIRPORTS[exactKnown[1]]) {
      originIata = AIRPORTS[exactKnown[0]].iata;
      destinationIata = AIRPORTS[exactKnown[1]].iata;
      originCity = AIRPORTS[exactKnown[0]].city;
      destinationCity = AIRPORTS[exactKnown[1]].city;
    }
  }

  const flightKind = classifyFlightKind(
    flight.rawCallsign,
    icaoType,
    aircraftType,
    airline,
    flight.emitterCategory
  );

  return {
    ...flight,
    flightNumber,
    airline,
    registration,
    aircraftType,
    aircraftIcaoType: icaoType,
    flightKind,
    originIata,
    destinationIata,
    originCity,
    destinationCity
  };
}

function normalizeAdsbLolItem(
  ac: AdsbLolAircraft,
  nowMs: number,
  region: Region
): FlightRecord | null {
  if (!ac.hex || typeof ac.lat !== "number" || typeof ac.lon !== "number") return null;
  if (!isInsideRegion(ac.lat, ac.lon, region)) return null;
  if (ac.alt_baro === "ground") return null;

  const altFt =
    typeof ac.alt_baro === "number"
      ? Math.round(ac.alt_baro)
      : typeof ac.alt_geom === "number"
        ? Math.round(ac.alt_geom)
        : 0;
  if (altFt < 50) return null;

  const hex = ac.hex.trim().toUpperCase();
  const rawCallsign = (ac.flight ?? "").trim().toUpperCase() || hex;
  const category = classifyFlight(rawCallsign, hex);
  const track = typeof ac.track === "number" ? Math.round((ac.track + 360) % 360) : 90;
  const gs = typeof ac.gs === "number" ? Math.round(ac.gs) : 420;
  const vRate =
    typeof ac.baro_rate === "number"
      ? Math.round(ac.baro_rate)
      : typeof ac.geom_rate === "number"
        ? Math.round(ac.geom_rate)
        : 0;

  const icaoType = ac.t ? ac.t.trim().toUpperCase() : null;
  const registration = ac.r ? ac.r.trim().toUpperCase() : null;
  const airline = resolveAirlineName(rawCallsign, category, ac.ownOp);
  const aircraftType = resolveAircraftModel(icaoType, null, ac.desc);
  const emitterCategory = ac.category ? ac.category.trim().toUpperCase() : null;
  const squawk = ac.squawk ? ac.squawk.trim() : null;

  const base: FlightRecord = {
    hex,
    callsign: formatCallsign(rawCallsign),
    rawCallsign,
    flightNumber: deriveFlightNumber(rawCallsign),
    airline,
    registration,
    aircraftType,
    aircraftIcaoType: icaoType,
    category,
    flightKind: classifyFlightKind(rawCallsign, icaoType, aircraftType, airline, emitterCategory),
    emitterCategory,
    squawk,
    lat: Math.round(ac.lat * 10000) / 10000,
    lon: Math.round(ac.lon * 10000) / 10000,
    altitudeFt: altFt,
    verticalRateFpm: vRate,
    groundSpeedKts: gs,
    track,
    originIata: null,
    destinationIata: null,
    originCity: null,
    destinationCity: null,
    statusText: deriveStatusText(vRate, altFt),
    updatedAt: nowMs
  };

  return applyMetadataToFlight(base);
}

interface AdsbFiResponse {
  aircraft?: AdsbLolAircraft[];
  ac?: AdsbLolAircraft[];
}

async function fetchAdsbLolPoint(
  lat: number,
  lon: number,
  distNm: number,
  timeoutMs: number
): Promise<AdsbLolAircraft[]> {
  const url = `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${distNm}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`adsb.lol HTTP ${res.status}`);
  const text = await res.text();
  if (!text.trim().startsWith("{")) throw new Error("adsb.lol non-JSON response");
  const data = JSON.parse(text) as AdsbLolResponse;
  return Array.isArray(data.ac) ? data.ac : [];
}

async function fetchAdsbFiPoint(
  lat: number,
  lon: number,
  distNm: number,
  timeoutMs: number
): Promise<AdsbLolAircraft[]> {
  const url = `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${distNm}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`adsb.fi HTTP ${res.status}`);
  const text = await res.text();
  if (!text.trim().startsWith("{")) throw new Error("adsb.fi non-JSON response");
  const data = JSON.parse(text) as AdsbFiResponse;
  const list = Array.isArray(data.aircraft)
    ? data.aircraft
    : Array.isArray(data.ac)
      ? data.ac
      : [];
  return list;
}

const AIRPLANES_LIVE_KEY = process.env.AIRPLANES_LIVE_API_KEY?.trim() || "";

async function fetchAirplanesLivePoint(
  lat: number,
  lon: number,
  distNm: number,
  timeoutMs: number
): Promise<AdsbLolAircraft[]> {
  const res = await fetch(`https://api.airplanes.live/v2/point/${lat}/${lon}/${distNm}`, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT, "X-API-Key": AIRPLANES_LIVE_KEY },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`airplanes.live HTTP ${res.status}`);
  const data = (await res.json()) as AdsbLolResponse;
  return Array.isArray(data.ac) ? data.ac : [];
}

async function fetchFromAdsbLol(nowMs: number, region: Region): Promise<FlightRecord[]> {
  // Staggered rotation: 2 adsb.lol hubs + 1 adsb.fi hub per cycle to stay safely under rate limits
  const state = regionStates[region];
  const hubs = REGION_HUBS[region];
  const h1 = hubs[state.hubCursor % hubs.length];
  const h2 = hubs[(state.hubCursor + 1) % hubs.length];
  const h3 = hubs[(state.hubCursor + 2) % hubs.length];
  state.hubCursor = (state.hubCursor + 3) % hubs.length;
  const hubFlightBuffer = state.hubBuffer;

  const results = await Promise.allSettled([
    fetchAdsbLolPoint(h1[0], h1[1], 250, 3800),
    fetchAdsbLolPoint(h2[0], h2[1], 250, 3800),
    fetchAdsbFiPoint(h3[0], h3[1], 250, 3800),
    ...(AIRPLANES_LIVE_KEY
      ? [fetchAirplanesLivePoint(h1[0], h1[1], 250, 3800)]
      : [])
  ]);

  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const item of r.value) {
        const normalized = normalizeAdsbLolItem(item, nowMs, region);
        if (normalized) {
          hubFlightBuffer.set(normalized.hex, { flight: normalized, seenAt: nowMs });
        }
      }
    }
  }

  // Prune stale hub entries older than 75 seconds
  for (const [hex, entry] of hubFlightBuffer) {
    if (nowMs - entry.seenAt > HUB_BUFFER_TTL[region]) {
      hubFlightBuffer.delete(hex);
    }
  }

  return [...hubFlightBuffer.values()].map((e) => applyMetadataToFlight(e.flight));
}

interface OpenSkyResponse {
  states?: Array<Array<string | number | boolean | null>> | null;
}

async function fetchFromOpenSky(nowMs: number, region: Region): Promise<FlightRecord[]> {
  const bounds = REGION_BOUNDS[region];
  const url = `https://opensky-network.org/api/states/all?lamin=${bounds.minLat}&lomin=${bounds.minLon}&lamax=${bounds.maxLat}&lomax=${bounds.maxLon}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(4500)
  });
  if (!res.ok) throw new Error(`OpenSky HTTP ${res.status}`);
  const data = (await res.json()) as OpenSkyResponse;
  if (!Array.isArray(data.states)) return [];

  const flights: FlightRecord[] = [];
  for (const st of data.states) {
    const icao24 = typeof st[0] === "string" ? st[0].trim().toUpperCase() : null;
    const rawCs = typeof st[1] === "string" ? st[1].trim().toUpperCase() : "";
    const lon = typeof st[5] === "number" ? st[5] : null;
    const lat = typeof st[6] === "number" ? st[6] : null;
    const baroAltM = typeof st[7] === "number" ? st[7] : null;
    const onGround = Boolean(st[8]);
    const velocityMs = typeof st[9] === "number" ? st[9] : null;
    const trueTrack = typeof st[10] === "number" ? st[10] : 90;
    const verticalRateMs = typeof st[11] === "number" ? st[11] : 0;
    const squawk = typeof st[14] === "string" && st[14].trim().length > 0 ? st[14].trim() : null;

    if (!icao24 || lat === null || lon === null || onGround) continue;
    if (!isInsideRegion(lat, lon, region)) continue;

    const altFt = baroAltM !== null ? Math.round(baroAltM * 3.28084) : 0;
    if (altFt < 50) continue;

    const rawCallsign = rawCs || icao24;
    const category = classifyFlight(rawCallsign, icao24);
    const gsKts = velocityMs !== null ? Math.round(velocityMs * 1.94384) : 420;
    const vRateFpm = Math.round(verticalRateMs * 196.85);
    const track = Math.round((trueTrack + 360) % 360);
    const airline = resolveAirlineName(rawCallsign, category);
    const aircraftType = resolveAircraftModel(null);

    const base: FlightRecord = {
      hex: icao24,
      callsign: formatCallsign(rawCallsign),
      rawCallsign,
      flightNumber: deriveFlightNumber(rawCallsign),
      airline,
      registration: /^(PK|9M|VH|9H|VP)[A-Z]{3}$/.test(rawCallsign)
        ? `${rawCallsign.slice(0, 2)}-${rawCallsign.slice(2)}`
        : null,
      aircraftType,
      aircraftIcaoType: null,
      category,
      flightKind: classifyFlightKind(rawCallsign, null, aircraftType, airline, null),
      emitterCategory: null,
      squawk,
      lat: Math.round(lat * 10000) / 10000,
      lon: Math.round(lon * 10000) / 10000,
      altitudeFt: altFt,
      verticalRateFpm: vRateFpm,
      groundSpeedKts: gsKts,
      track,
      originIata: null,
      destinationIata: null,
      originCity: null,
      destinationCity: null,
      statusText: deriveStatusText(vRateFpm, altFt),
      updatedAt: nowMs
    };

    flights.push(applyMetadataToFlight(base));
  }

  return flights;
}

export function computeAirspaceSummary(flights: FlightRecord[]): AirspaceSummary {
  const total = flights.length;
  let domesticCount = 0;
  let cargoCount = 0;
  let privateCount = 0;
  let altSum = 0;
  const corridorCounts = new Map<string, number>();

  for (const f of flights) {
    if (f.category === "domestik") domesticCount++;
    if (f.flightKind === "kargo") cargoCount++;
    if (f.flightKind === "privat") privateCount++;
    altSum += f.altitudeFt;
    if (f.originIata && f.destinationIata) {
      const pair = [f.originIata, f.destinationIata].sort().join(" → ");
      corridorCounts.set(pair, (corridorCounts.get(pair) ?? 0) + 1);
    }
  }

  const internationalCount = total - domesticCount;
  const domesticPercent = total > 0 ? Math.round((domesticCount / total) * 100) : 0;
  const internationalPercent = total > 0 ? 100 - domesticPercent : 0;
  const averageAltitudeFt = total > 0 ? Math.round(altSum / total / 100) * 100 : 0;

  let busiestRoute = "CGK → DPS";
  let busiestCount = 0;
  for (const [route, count] of corridorCounts) {
    if (count > busiestCount) {
      busiestRoute = route;
      busiestCount = count;
    }
  }

  return {
    total,
    domesticCount,
    internationalCount,
    cargoCount,
    privateCount,
    domesticPercent,
    internationalPercent,
    averageAltitudeFt,
    busiestCorridor: {
      route: busiestRoute,
      count: busiestCount
    }
  };
}

let lastPruneAt = 0;

function recordHistory(flights: FlightRecord[], nowMs: number): void {
  const cutoff = nowMs - 16 * 60_000;
  for (const f of flights) {
    latestFlightByHex.set(f.hex, f);
    let arr = liveHistoryMap.get(f.hex);
    if (!arr) {
      arr = [];
      liveHistoryMap.set(f.hex, arr);
    }
    const last = arr[arr.length - 1];
    if (!last || nowMs - last.ts >= 45_000) {
      arr.push({ ts: nowMs, altitudeFt: f.altitudeFt, speedKts: f.groundSpeedKts });
    }
    while (arr.length > 0 && arr[0].ts < cutoff) {
      arr.shift();
    }
  }

  // Periodically prune stale aircraft maps so long-running processes keep bounded memory
  if (nowMs - lastPruneAt >= 5 * 60_000) {
    lastPruneAt = nowMs;
    const staleCutoff = nowMs - 3 * 60 * 60_000;
    for (const [hex, record] of latestFlightByHex) {
      if (record.updatedAt < staleCutoff) latestFlightByHex.delete(hex);
    }
    for (const [hex, samples] of liveHistoryMap) {
      if (samples.length === 0 || samples[samples.length - 1].ts < cutoff) {
        liveHistoryMap.delete(hex);
      }
    }
  }
}

async function refreshLiveFlights(region: Region): Promise<CachedPayload> {
  const nowMs = Date.now();

  // Query adsb.lol (accurate aircraft type + registration) and OpenSky (wide coverage) in parallel and merge!
  const [adsbResult, openSkyResult] = await Promise.allSettled([
    fetchFromAdsbLol(nowMs, region),
    fetchFromOpenSky(nowMs, region)
  ]);

  const adsbFlights = adsbResult.status === "fulfilled" ? adsbResult.value : [];
  const openSkyFlights = openSkyResult.status === "fulfilled" ? openSkyResult.value : [];

  const merged = new Map<string, FlightRecord>();
  // Put OpenSky base first, then overlay adsb.lol (which has richer real registration & aircraft type!)
  for (const f of openSkyFlights) {
    merged.set(f.hex, f);
  }
  for (const f of adsbFlights) {
    const existing = merged.get(f.hex);
    if (existing) {
      merged.set(f.hex, {
        ...existing,
        ...f,
        callsign: f.rawCallsign !== f.hex ? f.callsign : existing.callsign,
        rawCallsign: f.rawCallsign !== f.hex ? f.rawCallsign : existing.rawCallsign,
        flightNumber: f.flightNumber ?? existing.flightNumber,
        registration: f.registration ?? existing.registration,
        aircraftIcaoType: f.aircraftIcaoType ?? existing.aircraftIcaoType,
        aircraftType:
          f.aircraftType !== "Tipe pesawat belum tercatat"
            ? f.aircraftType
            : existing.aircraftType
      });
    } else {
      merged.set(f.hex, f);
    }
  }

  let source: DataSource;
  let flights: FlightRecord[] = [...merged.values()];

  if (adsbFlights.length > 0) {
    source = "adsb.lol";
  } else if (openSkyFlights.length > 0) {
    source = "opensky";
  } else {
    source = "simulation";
    flights = getSimulatedFlights(nowMs, false).filter((f) => isInsideRegion(f.lat, f.lon, region));
  }

  recordHistory(flights, nowMs);

  // Keep a compact real-traffic recording (Southeast Asia stream covers Indonesia too) for the Riwayat player
  if (region === "sea" && source !== "simulation") {
    recordFrame(flights, nowMs);
  }

  // Gently enrich uncached real aircraft & routes in the background
  if (source !== "simulation") {
    scheduleBackgroundEnrichment(flights);
  }

  const payload: CachedPayload = {
    source,
    timestamp: nowMs,
    flights,
    summary: computeAirspaceSummary(flights)
  };
  regionStates[region].liveCache = payload;
  return payload;
}

export async function getFlightsSnapshot(
  mode: "live" | "riwayat",
  region: Region = "id"
): Promise<FlightsResponse> {
  const nowMs = Date.now();
  const state = regionStates[region];
  const liveCache = state.liveCache;

  if (mode === "riwayat") {
    const flights = getSimulatedFlights(nowMs, true);
    recordHistory(flights, nowMs);
    return {
      source: "simulation",
      mode: "riwayat",
      timestamp: nowMs,
      cacheAgeMs: 0,
      summary: computeAirspaceSummary(flights),
      flights
    };
  }

  if (liveCache && nowMs - liveCache.timestamp < CACHE_TTL_MS) {
    // Re-apply freshly enriched metadata from background/detail lookups even during the 10s cache window
    const refreshedFlights =
      liveCache.source === "simulation"
        ? liveCache.flights
        : liveCache.flights.map(applyMetadataToFlight);
    return {
      source: liveCache.source,
      mode: "live",
      timestamp: liveCache.timestamp,
      cacheAgeMs: nowMs - liveCache.timestamp,
      summary: computeAirspaceSummary(refreshedFlights),
      flights: refreshedFlights
    };
  }

  if (!state.inflight) {
    state.inflight = refreshLiveFlights(region).finally(() => {
      state.inflight = null;
    });
  }

  const fresh = await state.inflight;
  return {
    source: fresh.source,
    mode: "live",
    timestamp: fresh.timestamp,
    cacheAgeMs: Math.max(0, Date.now() - fresh.timestamp),
    summary: fresh.summary,
    flights: fresh.flights
  };
}

export interface HistoryPayload {
  region: Region;
  from: number;
  to: number;
  intervalMs: number;
  frames: HistoryFrame[];
  meta: Record<string, FlightRecord>;
}

export function getHistoryPayload(region: Region, minutes: number): HistoryPayload {
  const slice = sliceHistory(minutes, (lat, lon) => isInsideRegion(lat, lon, region));
  const meta: Record<string, FlightRecord> = {};
  for (const hex of slice.hexes) {
    const m = getHistoryMeta(hex);
    if (m) meta[hex] = applyMetadataToFlight(m);
  }
  return {
    region,
    from: slice.from,
    to: slice.to,
    intervalMs: 20_000,
    frames: slice.frames,
    meta
  };
}

export function isCurrentSourceSimulation(): boolean {
  return regionStates.id.liveCache?.source === "simulation";
}

export function findCachedFlightByHex(hex: string): FlightRecord | null {
  const key = hex.trim().toUpperCase();
  const found = latestFlightByHex.get(key) ?? getHistoryMeta(key);
  return found ? applyMetadataToFlight(found) : null;
}

export function updateCachedFlightMetadata(hex: string, partial: Partial<FlightRecord>): void {
  const key = hex.trim().toUpperCase();
  const existing = latestFlightByHex.get(key);
  if (existing) {
    latestFlightByHex.set(key, { ...existing, ...partial });
  }
  updateHistoryMeta(key, partial);
}

export function getTrackHistoryForFlight(flight: FlightRecord): TrackPoint[] {
  return getAircraftTrack(flight.hex, 180);
}

export function getAltitudeHistoryForFlight(flight: FlightRecord): AltitudePoint[] {
  const recorded = getAircraftTrack(flight.hex, 180);
  if (recorded.length >= 2) {
    const nowMs = Date.now();
    // Keep up to the most recent 30 recorded real points so the chart stays readable
    const slice = recorded.slice(-30);
    return slice.map((s, idx) => {
      const minsAgo = Math.max(0, Math.round((nowMs - s.ts) / 60_000));
      return {
        minutesAgo: minsAgo,
        label: idx === slice.length - 1 ? "Sekarang" : minsAgo === 0 ? "Baru" : `-${minsAgo}m`,
        altitudeFt: s.altitudeFt,
        speedKts: s.speedKts
      };
    });
  }

  const samples = liveHistoryMap.get(flight.hex);
  if (samples && samples.length >= 2) {
    const nowMs = Date.now();
    return samples.map((s, idx) => {
      const minsAgo = Math.max(0, Math.round((nowMs - s.ts) / 60_000));
      return {
        minutesAgo: minsAgo,
        label: idx === samples.length - 1 ? "Sekarang" : minsAgo === 0 ? "Baru" : `-${minsAgo}m`,
        altitudeFt: s.altitudeFt,
        speedKts: s.speedKts
      };
    });
  }

  if (isCurrentSourceSimulation()) {
    return buildSimulatedAltitudeHistory(flight);
  }
  return [];
}

function getActiveFlightsForRegion(region: Region): FlightRecord[] {
  const cached = regionStates[region].liveCache;
  if (cached && cached.flights.length > 0) {
    return cached.flights.map(applyMetadataToFlight);
  }
  const fallback = regionStates.sea.liveCache?.flights ?? [...latestFlightByHex.values()];
  return fallback
    .filter((f) => isInsideRegion(f.lat, f.lon, region))
    .map(applyMetadataToFlight);
}

export function getAirportsSummary(region: Region): AirportSummaryItem[] {
  const flights = getActiveFlightsForRegion(region);
  const items: AirportSummaryItem[] = [];
  for (const airport of Object.values(AIRPORTS)) {
    if (!isInsideRegion(airport.lat, airport.lon, region)) continue;
    let arrivalsCount = 0;
    let departuresCount = 0;
    let nearbyCount = 0;
    for (const f of flights) {
      if (f.destinationIata === airport.iata) arrivalsCount += 1;
      if (f.originIata === airport.iata) departuresCount += 1;
      if (haversineKm(airport.lat, airport.lon, f.lat, f.lon) <= 80) nearbyCount += 1;
    }
    items.push({ airport, arrivalsCount, departuresCount, nearbyCount });
  }
  return items.sort((a, b) => b.nearbyCount - a.nearbyCount || a.airport.iata.localeCompare(b.airport.iata));
}

function formatLocalClock(utcOffsetHours: number): string {
  const d = new Date(Date.now() + utcOffsetHours * 3600_000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function getAirportBoard(iataRaw: string, region: Region): AirportBoardResponse | null {
  const code = iataRaw.trim().toUpperCase();
  const airport = AIRPORTS[code];
  if (!airport) return null;

  const flights = getActiveFlightsForRegion(region);
  const arrivals: AirportBoardEntry[] = [];
  const departures: AirportBoardEntry[] = [];
  const nearby: AirportBoardEntry[] = [];

  for (const flight of flights) {
    const distanceKm = Math.round(haversineKm(airport.lat, airport.lon, flight.lat, flight.lon));
    if (flight.destinationIata === code) {
      arrivals.push({ flight, distanceKm });
    }
    if (flight.originIata === code) {
      departures.push({ flight, distanceKm });
    }
    if (distanceKm <= 80) {
      nearby.push({ flight, distanceKm });
    }
  }

  arrivals.sort((a, b) => a.distanceKm - b.distanceKm);
  departures.sort((a, b) => a.distanceKm - b.distanceKm);
  nearby.sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    airport,
    localTime: `${formatLocalClock(airport.utcOffset)} ${airport.tzLabel}`,
    arrivals,
    departures,
    nearby
  };
}
