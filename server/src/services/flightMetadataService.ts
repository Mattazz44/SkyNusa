import { AIRPORTS } from "../data/indonesiaRoutes.js";
import type { AirportInfo, FlightRecord } from "../types.js";
import { deriveFlightNumber, resolveAircraftModel } from "./classifier.js";

const USER_AGENT = "SkyNusa/1.0 (+https://skynusa.app/contact)";
const AIRCRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ROUTE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MISS_TTL_MS = 20 * 60 * 1000; // 20 minutes for genuine not-found
const ERROR_TTL_MS = 60 * 1000; // 1 minute for network/rate errors

export interface EnrichedAircraftMeta {
  hex: string;
  registration: string | null;
  manufacturer: string | null;
  icaoType: string | null;
  aircraftType: string | null;
  registeredOwner: string | null;
  operatorIcao: string | null;
}

export interface EnrichedRouteMeta {
  rawCallsign: string;
  flightNumber: string | null;
  airlineName: string | null;
  origin: AirportInfo | null;
  destination: AirportInfo | null;
}

interface CacheBox<T> {
  value: T | null;
  fetchedAt: number;
  ttlMs: number;
}

const MAX_META_CACHE = 2_500;
const MAX_AIRPORT_CACHE = 1_000;
const aircraftMetaCache = new Map<string, CacheBox<EnrichedAircraftMeta>>();
const routeMetaCache = new Map<string, CacheBox<EnrichedRouteMeta>>();
const inflightLookups = new Map<string, Promise<void>>();

function setBounded<T>(map: Map<string, T>, key: string, value: T, maxSize: number): void {
  if (map.size >= maxSize && !map.has(key)) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

let backgroundBatchRunning = false;

interface AdsbDbAirport {
  country_iso_name?: string;
  iata_code?: string;
  icao_code?: string;
  latitude?: number;
  longitude?: number;
  municipality?: string;
  name?: string;
}

interface AdsbDbResponse {
  response?: {
    aircraft?: {
      type?: string | null;
      icao_type?: string | null;
      manufacturer?: string | null;
      mode_s?: string | null;
      registration?: string | null;
      registered_owner?: string | null;
      registered_owner_operator_flag_code?: string | null;
    } | string;
    flightroute?: {
      callsign?: string | null;
      callsign_icao?: string | null;
      callsign_iata?: string | null;
      airline?: {
        name?: string | null;
        icao?: string | null;
        iata?: string | null;
      } | null;
      origin?: AdsbDbAirport | null;
      destination?: AdsbDbAirport | null;
    } | string;
  };
}

interface HexDbAircraft {
  Registration?: string;
  Manufacturer?: string;
  ICAOTypeCode?: string;
  Type?: string;
  RegisteredOwners?: string;
  OperatorFlagCode?: string;
}

interface HexDbRoute {
  flight?: string;
  route?: string;
}

interface HexDbAirport {
  country?: string;
  region_name?: string;
  iata?: string;
  icao?: string;
  airport?: string;
  latitude?: number;
  longitude?: number;
}

const airportByIcaoCache = new Map<string, AirportInfo | null>();

async function resolveAirportByIcao(icaoCode: string): Promise<AirportInfo | null> {
  const clean = icaoCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(clean)) return null;

  for (const ap of Object.values(AIRPORTS)) {
    if (ap.icao === clean || ap.iata === clean) return ap;
  }

  if (airportByIcaoCache.has(clean)) {
    return airportByIcaoCache.get(clean) ?? null;
  }

  try {
    const res = await fetch(`https://hexdb.io/api/v1/airport/icao/${clean}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) {
      setBounded(airportByIcaoCache, clean, null, MAX_AIRPORT_CACHE);
      return null;
    }
    const data = (await res.json()) as HexDbAirport;
    if (typeof data.latitude !== "number" || typeof data.longitude !== "number") {
      setBounded(airportByIcaoCache, clean, null, MAX_AIRPORT_CACHE);
      return null;
    }
    const iata = (data.iata || clean).trim().toUpperCase();
    const tz = deriveAirportTimezone(data.country, data.longitude);
    const name = (data.airport || iata)
      .replace(/\s+International Airport$/i, "")
      .replace(/\s+Airport$/i, "")
      .trim();
    const info: AirportInfo = {
      iata,
      icao: (data.icao || clean).trim().toUpperCase(),
      name: name || iata,
      city: (data.region_name || name || iata).trim(),
      lat: data.latitude,
      lon: data.longitude,
      utcOffset: tz.utcOffset,
      tzLabel: tz.tzLabel
    };
    setBounded(airportByIcaoCache, clean, info, MAX_AIRPORT_CACHE);
    return info;
  } catch {
    return null;
  }
}

async function queryHexDbRoute(rawCallsign: string): Promise<EnrichedRouteMeta | null> {
  try {
    const res = await fetch(`https://hexdb.io/api/v1/route/icao/${encodeURIComponent(rawCallsign)}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(3200)
    });
    if (!res.ok) return null;
    const data = (await res.json()) as HexDbRoute;
    if (!data?.route || !data.route.includes("-")) return null;
    const parts = data.route.split("-").map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (parts.length < 2) return null;
    const [origin, destination] = await Promise.all([
      resolveAirportByIcao(parts[0]),
      resolveAirportByIcao(parts[parts.length - 1])
    ]);
    if (!origin || !destination) return null;
    return {
      rawCallsign,
      flightNumber: deriveFlightNumber(rawCallsign),
      airlineName: null,
      origin,
      destination
    };
  } catch {
    return null;
  }
}

function deriveAirportTimezone(
  countryIso: string | undefined,
  lon: number
): { utcOffset: number; tzLabel: string } {
  if (countryIso === "ID") {
    if (lon < 114.5) return { utcOffset: 7, tzLabel: "WIB" };
    if (lon < 126.5) return { utcOffset: 8, tzLabel: "WITA" };
    return { utcOffset: 9, tzLabel: "WIT" };
  }
  if (countryIso === "SG") return { utcOffset: 8, tzLabel: "SGT" };
  if (countryIso === "MY") return { utcOffset: 8, tzLabel: "MYT" };
  if (countryIso === "IN") return { utcOffset: 5.5, tzLabel: "IST" };
  if (countryIso === "TH" || countryIso === "VN") return { utcOffset: 7, tzLabel: "ICT" };
  if (countryIso === "JP") return { utcOffset: 9, tzLabel: "JST" };
  if (countryIso === "KR") return { utcOffset: 9, tzLabel: "KST" };
  if (countryIso === "HK" || countryIso === "TW" || countryIso === "CN" || countryIso === "PH") {
    return { utcOffset: 8, tzLabel: "UTC+8" };
  }
  if (countryIso === "AE") return { utcOffset: 4, tzLabel: "GST" };
  if (countryIso === "QA") return { utcOffset: 3, tzLabel: "AST" };
  if (countryIso === "AU") {
    if (lon < 129) return { utcOffset: 8, tzLabel: "AWST" };
    if (lon < 141) return { utcOffset: 9.5, tzLabel: "ACST" };
    return { utcOffset: 10, tzLabel: "AEST" };
  }

  const approx = Math.round(lon / 15);
  return {
    utcOffset: approx,
    tzLabel: approx >= 0 ? `UTC+${approx}` : `UTC${approx}`
  };
}

function mapAdsbDbAirport(raw: AdsbDbAirport | null | undefined): AirportInfo | null {
  if (!raw || typeof raw.latitude !== "number" || typeof raw.longitude !== "number") {
    return null;
  }
  const iata = (raw.iata_code || "").trim().toUpperCase();
  const icao = (raw.icao_code || "").trim().toUpperCase();
  const code = iata || icao;
  if (!code) return null;

  // Prefer our curated Indonesian/regional city names & exact timezones when matched
  if (iata && AIRPORTS[iata]) {
    return AIRPORTS[iata];
  }

  const tz = deriveAirportTimezone(raw.country_iso_name, raw.longitude);
  const cleanName = (raw.name || code)
    .replace(/\s+International Airport$/i, "")
    .replace(/\s+Airport$/i, "")
    .trim();

  return {
    iata: code,
    icao: icao || code,
    name: cleanName || code,
    city: (raw.municipality || cleanName || code).trim(),
    lat: raw.latitude,
    lon: raw.longitude,
    utcOffset: tz.utcOffset,
    tzLabel: tz.tzLabel
  };
}

export function getCachedAircraftMeta(hex: string): EnrichedAircraftMeta | null {
  const key = hex.trim().toUpperCase();
  const entry = aircraftMetaCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > entry.ttlMs) return null;
  return entry.value;
}

export function getCachedRouteMeta(rawCallsign: string): EnrichedRouteMeta | null {
  const key = rawCallsign.replace(/\s+/g, "").toUpperCase();
  if (!key) return null;
  const entry = routeMetaCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > entry.ttlMs) return null;
  return entry.value;
}

function isCacheFresh<T>(cache: Map<string, CacheBox<T>>, key: string): boolean {
  const entry = cache.get(key);
  return Boolean(entry && Date.now() - entry.fetchedAt < entry.ttlMs);
}

async function queryHexDbAircraft(hex: string): Promise<EnrichedAircraftMeta | null> {
  try {
    const res = await fetch(`https://hexdb.io/api/v1/aircraft/${hex.toUpperCase()}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(3500)
    });
    if (!res.ok) return null;
    const data = (await res.json()) as HexDbAircraft;
    if (!data || (!data.Type && !data.ICAOTypeCode && !data.Registration)) return null;

    const formattedModel = resolveAircraftModel(
      data.ICAOTypeCode ?? null,
      data.Manufacturer ?? null,
      data.Type ?? null
    );

    return {
      hex: hex.toUpperCase(),
      registration: data.Registration?.trim().toUpperCase() || null,
      manufacturer: data.Manufacturer?.trim() || null,
      icaoType: data.ICAOTypeCode?.trim().toUpperCase() || null,
      aircraftType:
        formattedModel === "Tipe pesawat belum tercatat" ? null : formattedModel,
      registeredOwner: data.RegisteredOwners?.trim() || null,
      operatorIcao: data.OperatorFlagCode?.trim().toUpperCase() || null
    };
  } catch {
    return null;
  }
}

function looksLikeCommercialCallsign(rawCallsign: string): boolean {
  const clean = rawCallsign.replace(/\s+/g, "").toUpperCase();
  return /^[A-Z]{2,3}\d+[A-Z]?$/.test(clean);
}

async function fetchAndCacheCombined(hex: string, rawCallsign: string): Promise<void> {
  const normHex = hex.trim().toUpperCase();
  const normCs = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const needAc = !isCacheFresh(aircraftMetaCache, normHex);
  const canQueryRoute = looksLikeCommercialCallsign(normCs);
  const needRoute = canQueryRoute && !isCacheFresh(routeMetaCache, normCs);

  if (!needAc && !needRoute) return;

  const now = Date.now();
  const url =
    canQueryRoute && needRoute
      ? `https://api.adsbdb.com/v0/aircraft/${normHex}?callsign=${encodeURIComponent(normCs)}`
      : `https://api.adsbdb.com/v0/aircraft/${normHex}`;

  let acResolved = !needAc;
  let routeResolved = !needRoute;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(4000)
    });

    if (res.ok) {
      const json = (await res.json()) as AdsbDbResponse;
      const acRaw = json.response?.aircraft;
      const frRaw = json.response?.flightroute;

      if (needAc) {
        if (acRaw && typeof acRaw === "object") {
          const formattedModel = resolveAircraftModel(
            acRaw.icao_type ?? null,
            acRaw.manufacturer ?? null,
            acRaw.type ?? null
          );
          const meta: EnrichedAircraftMeta = {
            hex: normHex,
            registration: acRaw.registration?.trim().toUpperCase() || null,
            manufacturer: acRaw.manufacturer?.trim() || null,
            icaoType: acRaw.icao_type?.trim().toUpperCase() || null,
            aircraftType:
              formattedModel === "Tipe pesawat belum tercatat" ? null : formattedModel,
            registeredOwner: acRaw.registered_owner?.trim() || null,
            operatorIcao: acRaw.registered_owner_operator_flag_code?.trim().toUpperCase() || null
          };
          setBounded(
            aircraftMetaCache,
            normHex,
            {
              value: meta,
              fetchedAt: now,
              ttlMs: AIRCRAFT_TTL_MS
            },
            MAX_META_CACHE
          );
          acResolved = true;
        }
      }

      if (needRoute) {
        if (frRaw && typeof frRaw === "object") {
          const origin = mapAdsbDbAirport(frRaw.origin);
          const destination = mapAdsbDbAirport(frRaw.destination);
          const flightNumber = deriveFlightNumber(normCs, frRaw.callsign_iata);
          const routeMeta: EnrichedRouteMeta = {
            rawCallsign: normCs,
            flightNumber,
            airlineName: frRaw.airline?.name?.trim() || null,
            origin,
            destination
          };
          setBounded(
            routeMetaCache,
            normCs,
            {
              value: routeMeta,
              fetchedAt: now,
              ttlMs: origin && destination ? ROUTE_TTL_MS : MISS_TTL_MS
            },
            MAX_META_CACHE
          );
          routeResolved = true;
        } else if (typeof frRaw === "string") {
          setBounded(
            routeMetaCache,
            normCs,
            {
              value: null,
              fetchedAt: now,
              ttlMs: MISS_TTL_MS
            },
            MAX_META_CACHE
          );
          routeResolved = true;
        }
      }
    }
  } catch {
    // Fall through to hexdb fallback below
  }

  // Fallback to hexdb.io if adsbdb did not return aircraft metadata
  if (!acResolved) {
    const hexDbAc = await queryHexDbAircraft(normHex);
    setBounded(
      aircraftMetaCache,
      normHex,
      {
        value: hexDbAc,
        fetchedAt: Date.now(),
        ttlMs: hexDbAc ? AIRCRAFT_TTL_MS : ERROR_TTL_MS
      },
      MAX_META_CACHE
    );
  }

  if (!routeResolved && canQueryRoute) {
    const hexRoute = await queryHexDbRoute(normCs);
    setBounded(
      routeMetaCache,
      normCs,
      {
        value: hexRoute,
        fetchedAt: Date.now(),
        ttlMs: hexRoute ? ROUTE_TTL_MS : ERROR_TTL_MS
      },
      MAX_META_CACHE
    );
  }
}

export async function enrichFlightDetail(
  hex: string,
  rawCallsign: string
): Promise<{
  aircraft: EnrichedAircraftMeta | null;
  route: EnrichedRouteMeta | null;
}> {
  const normHex = hex.trim().toUpperCase();
  const normCs = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const dedupeKey = `${normHex}|${normCs}`;

  let pending = inflightLookups.get(dedupeKey);
  if (!pending) {
    pending = fetchAndCacheCombined(normHex, normCs).finally(() => {
      inflightLookups.delete(dedupeKey);
    });
    inflightLookups.set(dedupeKey, pending);
  }
  await pending;

  return {
    aircraft: getCachedAircraftMeta(normHex),
    route: getCachedRouteMeta(normCs)
  };
}

/**
 * Gently enriches uncached live aircraft in the background (8 per cycle, concurrency 2)
 * so the radar map, search modal, and analytics summary quickly gain real FR24-grade models & routes.
 */
export function scheduleBackgroundEnrichment(flights: FlightRecord[]): void {
  if (backgroundBatchRunning || flights.length === 0) return;

  // Prioritize domestic commercial flights first, then international flights
  const uncached = flights
    .filter((f) => {
      const needAc = !isCacheFresh(aircraftMetaCache, f.hex.toUpperCase());
      const needRoute =
        looksLikeCommercialCallsign(f.rawCallsign) &&
        !isCacheFresh(routeMetaCache, f.rawCallsign.toUpperCase());
      return needAc || needRoute;
    })
    .sort((a, b) => {
      if (a.category !== b.category) return a.category === "domestik" ? -1 : 1;
      return b.altitudeFt - a.altitudeFt;
    })
    .slice(0, 10);

  if (uncached.length === 0) return;

  backgroundBatchRunning = true;
  void (async () => {
    try {
      let cursor = 0;
      const worker = async () => {
        while (cursor < uncached.length) {
          const item = uncached[cursor++];
          if (!item) break;
          await enrichFlightDetail(item.hex, item.rawCallsign);
        }
      };
      await Promise.all([worker(), worker()]);
    } finally {
      backgroundBatchRunning = false;
    }
  })();
}
