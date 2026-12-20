import { AIRPORTS, CALLSIGN_ROUTE_TABLE, buildRouteDetail } from "../data/indonesiaRoutes.js";
import {
  findCachedFlightByHex,
  getAltitudeHistoryForFlight,
  getTrackHistoryForFlight,
  updateCachedFlightMetadata
} from "./adsbAggregator.js";
import {
  classifyFlight,
  classifyFlightKind,
  deriveFlightNumber,
  deriveStatusText,
  formatCallsign,
  resolveAircraftModel,
  resolveAirlineName
} from "./classifier.js";
import { enrichFlightDetail } from "./flightMetadataService.js";
import type { AircraftDetailResponse, AircraftPhoto, AirportInfo, FlightRecord } from "../types.js";

const PHOTO_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours for valid photos
const PHOTO_MISS_TTL_MS = 10 * 60 * 1000; // 10 minutes for genuine empty results
const PHOTO_ERROR_TTL_MS = 30 * 1000; // 30 seconds for transient HTTP/network failures
const USER_AGENT = "SkyNusa/1.0 (+https://skynusa.app/contact)";

// Verified real active registrations per airline prefix for fallback only if an airframe has no Planespotters photo
const AIRLINE_SAMPLE_REG: Record<string, string> = {
  GIA: "PK-GNR",
  GA: "PK-GNR",
  LNI: "PK-LKP",
  JT: "PK-LKP",
  BTK: "PK-LAI",
  ID: "PK-LAI",
  CTV: "PK-GLL",
  QG: "PK-GLL",
  AWQ: "PK-AXU",
  QZ: "PK-AXU",
  SJV: "PK-SJA",
  IU: "PK-SJA",
  PAS: "PK-IPA",
  IP: "PK-IPA",
  SJY: "PK-CLF",
  SJ: "PK-CLF",
  TNU: "PK-TLA",
  WIN: "PK-WGF",
  WON: "PK-WGF",
  IW: "PK-WGF",
  SIA: "9V-SMA",
  SQ: "9V-SMA",
  QFA: "VH-QPA",
  QF: "VH-QPA",
  MAS: "9M-MXA",
  MH: "9M-MXA",
  UAE: "A6-EUA",
  EK: "A6-EUA",
  CPA: "B-LRA",
  CX: "B-LRA",
  IGO: "VT-IQH",
  JST: "VH-VKA",
  ANA: "JA899A",
  PAL: "RP-C9930",
  BNE: "9M-MWN",
  MWG: "9M-MWN",
  MY: "9M-MWN",
  RMY: "9M-BZB",
  KXP: "9M-WWB",
  MYU: "PK-MYG",
  VJT: "9H-VIO"
};

interface PhotoCacheEntry {
  photo: AircraftPhoto | null;
  fetchedAt: number;
  ttlMs: number;
}

const MAX_PHOTO_CACHE_ENTRIES = 2_000;
const photoCache = new Map<string, PhotoCacheEntry>();

function isSafeHttpsUrl(raw: string | null | undefined): raw is string {
  if (!raw || typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function setPhotoCache(key: string, entry: PhotoCacheEntry): void {
  if (photoCache.size >= MAX_PHOTO_CACHE_ENTRIES && !photoCache.has(key)) {
    const oldestKey = photoCache.keys().next().value;
    if (oldestKey) photoCache.delete(oldestKey);
  }
  photoCache.set(key, entry);
}

interface PlanespottersApiResponse {
  photos?: Array<{
    thumbnail_large?: { src?: string };
    thumbnail?: { src?: string };
    photographer?: string;
    link?: string;
  }>;
}

interface PhotoLookupResult {
  ok: boolean;
  photo: AircraftPhoto | null;
}

async function queryPlanespotters(url: string): Promise<PhotoLookupResult> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) {
      return { ok: false, photo: null };
    }
    const data = (await res.json()) as PlanespottersApiResponse;
    const first = Array.isArray(data.photos) ? data.photos[0] : undefined;
    const src = first?.thumbnail_large?.src ?? first?.thumbnail?.src ?? null;
    if (!isSafeHttpsUrl(src)) {
      return { ok: true, photo: null };
    }
    const safeLink = isSafeHttpsUrl(first?.link) ? first.link : "https://www.planespotters.net";
    return {
      ok: true,
      photo: {
        url: src,
        photographer: first?.photographer || "Planespotters",
        link: safeLink
      }
    };
  } catch {
    return { ok: false, photo: null };
  }
}

function getAirlineFallbackReg(
  rawCallsign: string,
  category: "domestik" | "internasional",
  flightKind: FlightRecord["flightKind"]
): string | null {
  const cleaned = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const p3 = cleaned.slice(0, 3);
  if (AIRLINE_SAMPLE_REG[p3]) return AIRLINE_SAMPLE_REG[p3];
  const iata = /^([A-Z]{2})\d/.exec(cleaned);
  if (iata && AIRLINE_SAMPLE_REG[iata[1]]) return AIRLINE_SAMPLE_REG[iata[1]];
  if (flightKind !== "komersial") return null;
  return category === "domestik" ? "PK-GNR" : null;
}

async function fetchAircraftPhoto(
  hex: string,
  registration: string | null | undefined,
  rawCallsign: string,
  category: "domestik" | "internasional",
  flightKind: FlightRecord["flightKind"]
): Promise<AircraftPhoto | null> {
  const key = hex.trim().toUpperCase();
  const cached = photoCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
    return cached.photo;
  }

  // Tier 1: Exact airframe by ICAO24 hex
  const byHex = await queryPlanespotters(
    `https://api.planespotters.net/pub/photos/hex/${key.toLowerCase()}`
  );
  if (byHex.photo) {
    setPhotoCache(key, { photo: byHex.photo, fetchedAt: Date.now(), ttlMs: PHOTO_CACHE_TTL_MS });
    return byHex.photo;
  }

  // Tier 2: Exact airframe registration (resolved from adsb.lol / adsbdb / hexdb)
  if (registration) {
    const cleanReg = registration.trim().toUpperCase();
    const byReg = await queryPlanespotters(
      `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(cleanReg)}`
    );
    if (byReg.photo) {
      setPhotoCache(key, { photo: byReg.photo, fetchedAt: Date.now(), ttlMs: PHOTO_CACHE_TTL_MS });
      return byReg.photo;
    }
  }

  // Tier 3: Representative real fleet airframe of the same airline (for unphotographed/simulated airframes)
  const fallbackReg = getAirlineFallbackReg(rawCallsign, category, flightKind);
  if (fallbackReg) {
    const repCacheKey = `REG:${fallbackReg}`;
    const repCached = photoCache.get(repCacheKey);
    if (repCached && Date.now() - repCached.fetchedAt < repCached.ttlMs) {
      if (repCached.photo) {
        setPhotoCache(key, { photo: repCached.photo, fetchedAt: Date.now(), ttlMs: PHOTO_CACHE_TTL_MS });
        return repCached.photo;
      }
    } else {
      const byRep = await queryPlanespotters(
        `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(fallbackReg)}`
      );
      if (byRep.photo) {
        const repPhoto: AircraftPhoto = { ...byRep.photo, isRepresentative: true };
        setPhotoCache(repCacheKey, {
          photo: repPhoto,
          fetchedAt: Date.now(),
          ttlMs: PHOTO_CACHE_TTL_MS
        });
        setPhotoCache(key, { photo: repPhoto, fetchedAt: Date.now(), ttlMs: PHOTO_CACHE_TTL_MS });
        return repPhoto;
      }
      setPhotoCache(repCacheKey, {
        photo: null,
        fetchedAt: Date.now(),
        ttlMs: byRep.ok ? PHOTO_MISS_TTL_MS : PHOTO_ERROR_TTL_MS
      });
    }
  }

  setPhotoCache(key, {
    photo: null,
    fetchedAt: Date.now(),
    ttlMs: byHex.ok ? PHOTO_MISS_TTL_MS : PHOTO_ERROR_TTL_MS
  });
  return null;
}

export async function getAircraftDetail(
  hex: string,
  queryCallsign?: string
): Promise<AircraftDetailResponse> {
  const normalizedHex = hex.trim().toUpperCase();
  const nowMs = Date.now();
  const cachedFlight = findCachedFlightByHex(normalizedHex);
  const rawCs = (cachedFlight?.rawCallsign || queryCallsign || normalizedHex)
    .replace(/\s+/g, "")
    .toUpperCase();
  const category = cachedFlight?.category ?? classifyFlight(rawCs, normalizedHex);

  const baseFlight: FlightRecord = cachedFlight ?? {
    hex: normalizedHex,
    callsign: formatCallsign(rawCs),
    rawCallsign: rawCs,
    flightNumber: deriveFlightNumber(rawCs),
    airline: resolveAirlineName(rawCs, category),
    registration: /^PK[A-Z]{3}$/.test(rawCs) ? `PK-${rawCs.slice(2)}` : null,
    aircraftType: resolveAircraftModel(null),
    aircraftIcaoType: null,
    category,
    flightKind: classifyFlightKind(rawCs, null, null, null, null),
    lat: -6.9,
    lon: 111.2,
    altitudeFt: 35000,
    verticalRateFpm: 0,
    groundSpeedKts: 460,
    track: 114,
    originIata: null,
    destinationIata: null,
    originCity: null,
    destinationCity: null,
    statusText: deriveStatusText(0, 35000),
    updatedAt: nowMs
  };

  // Enrich real-time airframe model, registration, IATA flight code, airline & exact route from adsbdb/hexdb
  const enriched = await enrichFlightDetail(normalizedHex, baseFlight.rawCallsign);

  const registration = enriched.aircraft?.registration || baseFlight.registration;
  const icaoType = enriched.aircraft?.icaoType || baseFlight.aircraftIcaoType;
  const aircraftType =
    enriched.aircraft?.aircraftType ||
    (baseFlight.aircraftType !== "Tipe pesawat belum tercatat"
      ? baseFlight.aircraftType
      : resolveAircraftModel(icaoType, enriched.aircraft?.manufacturer));

  const flightNumber =
    deriveFlightNumber(baseFlight.rawCallsign) ||
    enriched.route?.flightNumber ||
    baseFlight.flightNumber;

  const airline = resolveAirlineName(
    baseFlight.rawCallsign,
    baseFlight.category,
    enriched.aircraft?.registeredOwner,
    enriched.route?.airlineName
  );

  // Resolve exact origin & destination (real adsbdb route > flight's simulated route > verified callsign table; never fake!)
  let originAirport: AirportInfo | null = enriched.route?.origin ?? null;
  let destAirport: AirportInfo | null = enriched.route?.destination ?? null;

  if (!originAirport || !destAirport) {
    if (
      baseFlight.originIata &&
      baseFlight.destinationIata &&
      AIRPORTS[baseFlight.originIata] &&
      AIRPORTS[baseFlight.destinationIata]
    ) {
      originAirport = AIRPORTS[baseFlight.originIata];
      destAirport = AIRPORTS[baseFlight.destinationIata];
    } else {
      const exactKnown = CALLSIGN_ROUTE_TABLE[baseFlight.rawCallsign];
      if (exactKnown && AIRPORTS[exactKnown[0]] && AIRPORTS[exactKnown[1]]) {
        originAirport = AIRPORTS[exactKnown[0]];
        destAirport = AIRPORTS[exactKnown[1]];
      }
    }
  }

  const flightKind = classifyFlightKind(
    baseFlight.rawCallsign,
    icaoType,
    aircraftType,
    airline,
    baseFlight.emitterCategory
  );

  // Persist enriched fields back into the cached flight snapshot immediately
  updateCachedFlightMetadata(normalizedHex, {
    flightNumber,
    airline,
    registration,
    aircraftType,
    aircraftIcaoType: icaoType,
    flightKind,
    originIata: originAirport?.iata ?? baseFlight.originIata,
    destinationIata: destAirport?.iata ?? baseFlight.destinationIata,
    originCity: originAirport?.city ?? baseFlight.originCity,
    destinationCity: destAirport?.city ?? baseFlight.destinationCity
  });

  const photo = await fetchAircraftPhoto(
    normalizedHex,
    registration,
    baseFlight.rawCallsign,
    baseFlight.category,
    flightKind
  );

  const route =
    originAirport && destAirport
      ? buildRouteDetail(
          originAirport,
          destAirport,
          baseFlight.lat,
          baseFlight.lon,
          baseFlight.groundSpeedKts,
          nowMs
        )
      : null;

  const altitudeHistory = getAltitudeHistoryForFlight(baseFlight);
  const trackHistory = getTrackHistoryForFlight(baseFlight);

  return {
    hex: baseFlight.hex,
    callsign: baseFlight.callsign,
    flightNumber,
    airline,
    registration,
    aircraftType,
    category: baseFlight.category,
    flightKind,
    squawk: baseFlight.squawk ?? null,
    statusText: baseFlight.statusText,
    photo,
    route,
    altitudeHistory,
    trackHistory
  };
}
