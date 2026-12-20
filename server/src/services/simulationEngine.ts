import { AIRPORTS, haversineKm, initialBearingDeg } from "../data/indonesiaRoutes.js";
import {
  classifyFlight,
  classifyFlightKind,
  deriveFlightNumber,
  deriveStatusText,
  formatCallsign,
  resolveAircraftModel,
  resolveAirlineName
} from "./classifier.js";
import type { AltitudePoint, FlightRecord } from "../types.js";

interface SimulatedSeed {
  hex: string;
  rawCallsign: string;
  registration: string;
  icaoType: string;
  origin: string;
  destination: string;
  cruiseAltFt: number;
  cruiseSpeedKts: number;
  initialProgress: number;
}

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/**
 * Spherical linear interpolation (SLERP) along Great Circle between two lat/lon coordinates.
 */
function slerpGreatCircle(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  fraction: number
): { lat: number; lon: number; track: number } {
  const f = Math.max(0.01, Math.min(0.99, fraction));
  const phi1 = lat1 * RAD;
  const lam1 = lon1 * RAD;
  const phi2 = lat2 * RAD;
  const lam2 = lon2 * RAD;

  const dPhi = phi2 - phi1;
  const dLam = lam2 - lam1;
  const a = Math.sin(dPhi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLam / 2) ** 2;
  const delta = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  if (delta < 1e-6) {
    return { lat: lat1, lon: lon1, track: 90 };
  }

  const sinDelta = Math.sin(delta);
  const A = Math.sin((1 - f) * delta) / sinDelta;
  const B = Math.sin(f * delta) / sinDelta;

  const x = A * Math.cos(phi1) * Math.cos(lam1) + B * Math.cos(phi2) * Math.cos(lam2);
  const y = A * Math.cos(phi1) * Math.sin(lam1) + B * Math.cos(phi2) * Math.sin(lam2);
  const z = A * Math.sin(phi1) + B * Math.sin(phi2);

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * DEG;
  const lon = Math.atan2(y, x) * DEG;
  const track = Math.round(initialBearingDeg(lat, lon, lat2, lon2));

  return { lat, lon, track };
}

function buildSeeds(): SimulatedSeed[] {
  // Flagship Garuda Indonesia GIA 402 (matching our Figma hero target!)
  const seeds: SimulatedSeed[] = [
    {
      hex: "8A04F2",
      rawCallsign: "GIA402",
      registration: "PK-GNR",
      icaoType: "B738",
      origin: "CGK",
      destination: "DPS",
      cruiseAltFt: 35000,
      cruiseSpeedKts: 468,
      initialProgress: 0.62
    }
  ];

  const domesticTemplates: Array<[string, string, string, string, string, number, number]> = [
    ["GIA", "PK-GM", "B738", "CGK", "SUB", 33000, 456],
    ["GIA", "PK-GN", "B738", "SUB", "CGK", 34000, 462],
    ["GIA", "PK-GP", "A333", "CGK", "DPS", 37000, 482],
    ["GIA", "PK-GH", "A333", "DPS", "CGK", 36000, 474],
    ["GIA", "PK-GF", "B738", "CGK", "KNO", 35000, 460],
    ["GIA", "PK-GG", "B738", "KNO", "CGK", 36000, 465],
    ["GIA", "PK-GA", "B738", "CGK", "UPG", 35000, 464],
    ["GIA", "PK-GB", "B738", "UPG", "CGK", 36000, 458],
    ["GIA", "PK-GC", "B738", "UPG", "DJJ", 35000, 466],
    ["GIA", "PK-GD", "B738", "CGK", "BPN", 34000, 455],
    ["GIA", "PK-GE", "B738", "CGK", "YIA", 29000, 430],
    ["GIA", "PK-GI", "B738", "CGK", "MDC", 37000, 470],
    ["GIA", "PK-GJ", "B738", "CGK", "BTH", 33000, 452],
    ["GIA", "PK-GK", "B738", "CGK", "PLM", 28000, 424],
    ["LNI", "PK-LH", "B739", "CGK", "SUB", 33000, 454],
    ["LNI", "PK-LI", "B739", "SUB", "CGK", 34000, 458],
    ["LNI", "PK-LJ", "B738", "CGK", "UPG", 35000, 462],
    ["LNI", "PK-LK", "B739", "CGK", "KNO", 35000, 464],
    ["LNI", "PK-LL", "B738", "KNO", "CGK", 36000, 460],
    ["LNI", "PK-LM", "B739", "CGK", "DPS", 35000, 465],
    ["LNI", "PK-LN", "B738", "SUB", "DPS", 27000, 420],
    ["LNI", "PK-LO", "B739", "SUB", "BPN", 33000, 452],
    ["LNI", "PK-LP", "B738", "SUB", "UPG", 35000, 458],
    ["LNI", "PK-LQ", "B739", "UPG", "DJJ", 35000, 464],
    ["LNI", "PK-LR", "B738", "UPG", "MDC", 33000, 450],
    ["LNI", "PK-LS", "B738", "CGK", "BTH", 34000, 454],
    ["LNI", "PK-LT", "B738", "CGK", "PLM", 29000, 432],
    ["LNI", "PK-LU", "B738", "CGK", "PDG", 34000, 456],
    ["LNI", "PK-LV", "B738", "CGK", "PNK", 33000, 448],
    ["LNI", "PK-LW", "B738", "CGK", "BDJ", 34000, 455],
    ["LNI", "PK-LX", "B738", "CGK", "PKU", 34000, 452],
    ["BTK", "PK-LA", "A320", "KNO", "CGK", 36000, 462],
    ["BTK", "PK-LB", "A320", "CGK", "DPS", 35000, 460],
    ["BTK", "PK-LC", "A320", "CGK", "SUB", 33000, 450],
    ["BTK", "PK-LD", "B738", "SUB", "CGK", 34000, 456],
    ["BTK", "PK-LE", "A320", "CGK", "UPG", 36000, 464],
    ["BTK", "PK-LF", "A320", "UPG", "MDC", 33000, 452],
    ["BTK", "PK-LG", "A320", "CGK", "BPN", 35000, 458],
    ["BTK", "PK-LU", "A320", "CGK", "YIA", 29000, 428],
    ["BTK", "PK-LV", "A320", "CGK", "BTH", 34000, 454],
    ["BTK", "PK-LW", "A320", "UPG", "AMQ", 33000, 448],
    ["BTK", "PK-LX", "A320", "DPS", "UPG", 33000, 452],
    ["CTV", "PK-GL", "A20N", "SUB", "BPN", 34000, 458],
    ["CTV", "PK-GQ", "A20N", "CGK", "SUB", 33000, 454],
    ["CTV", "PK-GR", "A20N", "SUB", "CGK", 34000, 456],
    ["CTV", "PK-GS", "A320", "CGK", "DPS", 35000, 460],
    ["CTV", "PK-GT", "A20N", "DPS", "CGK", 36000, 464],
    ["CTV", "PK-GU", "A20N", "CGK", "KNO", 35000, 462],
    ["CTV", "PK-GV", "A320", "CGK", "BTH", 33000, 452],
    ["CTV", "PK-GW", "A320", "CGK", "UPG", 35000, 458],
    ["CTV", "PK-GX", "A20N", "CGK", "YIA", 28000, 425],
    ["CTV", "PK-GY", "A320", "CGK", "PLM", 29000, 430],
    ["SJY", "PK-CL", "B738", "CGK", "PNK", 33000, 448],
    ["SJY", "PK-CM", "B738", "SUB", "UPG", 35000, 455],
    ["SJY", "PK-CN", "B738", "UPG", "DJJ", 35000, 460],
    ["PAS", "PK-IP", "A320", "CGK", "DPS", 35000, 460],
    ["PAS", "PK-IQ", "A320", "CGK", "SUB", 33000, 452],
    ["PAS", "PK-IR", "A320", "CGK", "BPN", 34000, 454],
    ["PAS", "PK-IS", "A320", "DJJ", "MKQ", 31000, 442],
    ["AWQ", "PK-AZ", "A320", "CGK", "DPS", 35000, 458],
    ["AWQ", "PK-AX", "A320", "DPS", "CGK", 36000, 462],
    ["TNU", "PK-TL", "A320", "CGK", "DPS", 35000, 456],
    ["TNU", "PK-TM", "A320", "CGK", "YIA", 28000, 424],
    ["WIN", "PK-WF", "AT76", "SUB", "LOP", 18000, 265],
    ["WIN", "PK-WG", "AT76", "DPS", "LOP", 14000, 255],
    ["WIN", "PK-WH", "AT76", "UPG", "AMQ", 21000, 272],
    ["GIA", "PK-GO", "B738", "DPS", "UPG", 35000, 458],
    ["GIA", "PK-GQ", "B738", "BPN", "CGK", 36000, 462],
    ["GIA", "PK-GR", "B738", "MDC", "CGK", 36000, 468],
    ["GIA", "PK-GS", "B738", "DJJ", "UPG", 35000, 464],
    ["LNI", "PK-LY", "B739", "BPN", "SUB", 34000, 456],
    ["LNI", "PK-LZ", "B738", "PDG", "CGK", 35000, 454],
    ["LNI", "PK-LA", "B738", "PKU", "CGK", 35000, 452],
    ["BTK", "PK-LY", "A320", "MDC", "UPG", 34000, 450],
    ["BTK", "PK-LZ", "A320", "AMQ", "UPG", 34000, 448],
    ["CTV", "PK-GZ", "A20N", "BPN", "SUB", 34000, 456],
    ["PAS", "PK-IT", "A320", "KNO", "BTH", 31000, 444],
    ["SJY", "PK-CO", "B738", "PNK", "CGK", 34000, 450],
    // Indonesian Cargo Freighters
    ["MYU", "PK-MY", "B734", "CGK", "SIN", 32000, 438],
    ["MYU", "PK-MZ", "B733", "CGK", "BPN", 31000, 432],
    ["TMG", "PK-YG", "B733", "CGK", "BTH", 31000, 430],
    ["CAD", "PK-BB", "B733", "CGK", "SUB", 29000, 424],
    ["RIM", "PK-OT", "B733", "UPG", "DJJ", 33000, 436]
  ];

  // Indonesian Private Jets & Business Aviation (civil registration callsigns PK-XXX)
  const privateSeeds: SimulatedSeed[] = [
    {
      hex: "8A09C1",
      rawCallsign: "PKTWY",
      registration: "PK-TWY",
      icaoType: "GL6T",
      origin: "CGK",
      destination: "DPS",
      cruiseAltFt: 41000,
      cruiseSpeedKts: 488,
      initialProgress: 0.44
    },
    {
      hex: "8A09C2",
      rawCallsign: "PKJSA",
      registration: "PK-JSA",
      icaoType: "GLF6",
      origin: "CGK",
      destination: "SIN",
      cruiseAltFt: 43000,
      cruiseSpeedKts: 495,
      initialProgress: 0.56
    },
    {
      hex: "8A09C3",
      rawCallsign: "PKUSA",
      registration: "PK-USA",
      icaoType: "C680",
      origin: "SUB",
      destination: "BPN",
      cruiseAltFt: 39000,
      cruiseSpeedKts: 455,
      initialProgress: 0.38
    },
    {
      hex: "8A09C4",
      rawCallsign: "PKVVH",
      registration: "PK-VVH",
      icaoType: "C208",
      origin: "DPS",
      destination: "LOP",
      cruiseAltFt: 9500,
      cruiseSpeedKts: 175,
      initialProgress: 0.51
    }
  ];
  seeds.push(...privateSeeds);

  const intlTemplates: Array<[string, string, string, string, string, number, number]> = [
    ["SIA", "9V-SM", "A359", "SIN", "SYD", 39000, 496],
    ["SIA", "9V-SN", "B78X", "SIN", "CGK", 36000, 476],
    ["SIA", "9V-SO", "B78X", "CGK", "SIN", 37000, 480],
    ["SIA", "9V-SP", "B78X", "SIN", "DPS", 38000, 485],
    ["SIA", "9V-SQ", "A359", "DPS", "SIN", 38000, 482],
    ["SIA", "9V-SR", "B38M", "SIN", "SUB", 37000, 470],
    ["QFA", "VH-QP", "A333", "SYD", "CGK", 40000, 492],
    ["QFA", "VH-QQ", "A332", "SYD", "DPS", 39000, 488],
    ["QFA", "VH-QR", "A388", "SYD", "SIN", 40000, 504],
    ["QFA", "VH-QS", "A333", "SIN", "SYD", 39000, 498],
    ["CPA", "B-LX",  "A359", "HKG", "DPS", 39000, 494],
    ["CPA", "B-LY",  "A359", "HKG", "CGK", 38000, 490],
    ["CPA", "B-LZ",  "A333", "DPS", "HKG", 39000, 488],
    ["UAE", "A6-EO", "A388", "SYD", "DXB", 38000, 502],
    ["UAE", "A6-EP", "B77W", "DXB", "CGK", 37000, 494],
    ["UAE", "A6-EQ", "A388", "DXB", "DPS", 39000, 500],
    ["MAS", "9M-MX", "B738", "KUL", "CGK", 36000, 466],
    ["MAS", "9M-MY", "B738", "KUL", "DPS", 37000, 470],
    ["MAS", "9M-MZ", "B738", "CGK", "KUL", 36000, 464],
    ["JST", "VH-VK", "B788", "SYD", "DPS", 39000, 486],
    ["ANA", "JA89",  "B789", "NRT", "CGK", 39000, 492],
    ["PAL", "RP-C",  "A321", "MNL", "CGK", 36000, 468],
    // Borneo, Cargo & Private Business Jets
    ["BNE", "9M-LC", "B738", "KUL", "PNK", 35000, 456],
    ["MWG", "9M-MW", "AT76", "KUL", "BPN", 21000, 268],
    ["KXP", "9M-WW", "B738", "KUL", "CGK", 35000, 452],
    ["RMY", "9M-BZ", "A321", "KUL", "SIN", 26000, 418],
    ["FDX", "N889",  "B77L", "SIN", "SYD", 37000, 494],
    ["SQC", "9V-SF", "B744", "SIN", "CGK", 34000, 480],
    ["VJT", "9H-VI", "GL7T", "SIN", "DPS", 43000, 502]
  ];

  // Deterministic pseudo-random progression so every corridor is nicely populated
  let idx = 1;
  for (const [prefix, regBase, icaoType, o, d, alt, spd] of domesticTemplates) {
    const flightNum = 104 + ((idx * 37) % 880);
    const hexNum = 0x8a0500 + idx * 17;
    seeds.push({
      hex: hexNum.toString(16).toUpperCase().padStart(6, "0"),
      rawCallsign: `${prefix}${flightNum}`,
      registration: `${regBase}${String.fromCharCode(65 + (idx % 26))}`,
      icaoType,
      origin: o,
      destination: d,
      cruiseAltFt: alt,
      cruiseSpeedKts: spd,
      initialProgress: ((idx * 0.137) % 0.84) + 0.08
    });
    idx++;
  }

  let intlIdx = 1;
  for (const [prefix, regBase, icaoType, o, d, alt, spd] of intlTemplates) {
    const flightNum = 210 + ((intlIdx * 29) % 740);
    const hexNum = 0x76c100 + intlIdx * 23;
    seeds.push({
      hex: hexNum.toString(16).toUpperCase().padStart(6, "0"),
      rawCallsign: `${prefix}${flightNum}`,
      registration: `${regBase}${String.fromCharCode(65 + (intlIdx % 26))}`,
      icaoType,
      origin: o,
      destination: d,
      cruiseAltFt: alt,
      cruiseSpeedKts: spd,
      initialProgress: ((intlIdx * 0.173) % 0.72) + 0.16
    });
    intlIdx++;
  }

  return seeds;
}

const SEEDS = buildSeeds();
const SEED_MAP = new Map(SEEDS.map(s => [s.hex, s]));
const SIM_EPOCH_START = Date.now();

function computeProgressAtTime(seed: SimulatedSeed, nowMs: number, speedMultiplier: number): number {
  const o = AIRPORTS[seed.origin];
  const d = AIRPORTS[seed.destination];
  const distKm = Math.max(250, haversineKm(o.lat, o.lon, d.lat, d.lon));
  const kmPerSec = (seed.cruiseSpeedKts * 1.852) / 3600;
  const elapsedSec = ((nowMs - SIM_EPOCH_START) / 1000) * speedMultiplier;
  const deltaFrac = (elapsedSec * kmPerSec) / distKm;
  const looped = (seed.initialProgress + deltaFrac) % 0.92;
  return looped < 0.04 ? looped + 0.04 : looped;
}

function computeAltitudeAndVRate(seed: SimulatedSeed, progress: number): { altFt: number; vRateFpm: number } {
  // Keep flagship GIA 402 climbing nicely into cruise when mid-flight
  if (seed.hex === "8A04F2") {
    return { altFt: 35000, vRateFpm: 1200 };
  }
  if (progress < 0.16) {
    const t = progress / 0.16;
    return {
      altFt: Math.round((4500 + (seed.cruiseAltFt - 4500) * Math.sin((t * Math.PI) / 2)) / 100) * 100,
      vRateFpm: Math.round(1400 + (1 - t) * 700)
    };
  }
  if (progress > 0.82) {
    const t = (progress - 0.82) / 0.18;
    return {
      altFt: Math.round((seed.cruiseAltFt - (seed.cruiseAltFt - 3800) * t) / 100) * 100,
      vRateFpm: -Math.round(1100 + t * 500)
    };
  }
  return { altFt: seed.cruiseAltFt, vRateFpm: 0 };
}

export function getSimulatedFlights(nowMs: number, riwayatMode = false): FlightRecord[] {
  // In Riwayat mode, play back traffic smoothly at 8x aerospace time-lapse speed so movement is vivid
  const multiplier = riwayatMode ? 8 : 1;
  const flights: FlightRecord[] = [];

  for (const seed of SEEDS) {
    const o = AIRPORTS[seed.origin];
    const d = AIRPORTS[seed.destination];
    if (!o || !d) continue;

    const progress = computeProgressAtTime(seed, nowMs, multiplier);
    const { lat, lon, track } = slerpGreatCircle(o.lat, o.lon, d.lat, d.lon, progress);

    // Filter strictly to Indonesian airspace bounding box (lat -11..6, lon 95..141)
    if (lat < -11 || lat > 6 || lon < 95 || lon > 141) {
      continue;
    }

    const { altFt, vRateFpm } = computeAltitudeAndVRate(seed, progress);
    const category = classifyFlight(seed.rawCallsign, seed.hex);
    const groundSpeedKts =
      progress < 0.12
        ? Math.round(seed.cruiseSpeedKts * 0.84)
        : progress > 0.86
          ? Math.round(seed.cruiseSpeedKts * 0.78)
          : seed.cruiseSpeedKts;

    const airline = resolveAirlineName(seed.rawCallsign, category);
    const aircraftType = resolveAircraftModel(seed.icaoType);

    flights.push({
      hex: seed.hex,
      callsign: formatCallsign(seed.rawCallsign),
      rawCallsign: seed.rawCallsign,
      flightNumber: deriveFlightNumber(seed.rawCallsign),
      airline,
      registration: seed.registration,
      aircraftType,
      aircraftIcaoType: seed.icaoType,
      category,
      flightKind: classifyFlightKind(seed.rawCallsign, seed.icaoType, aircraftType, airline, null),
      lat: Math.round(lat * 10000) / 10000,
      lon: Math.round(lon * 10000) / 10000,
      altitudeFt: altFt,
      verticalRateFpm: vRateFpm,
      groundSpeedKts,
      track,
      originIata: o.iata,
      destinationIata: d.iata,
      originCity: o.city,
      destinationCity: d.city,
      statusText: deriveStatusText(vRateFpm, altFt),
      updatedAt: nowMs
    });
  }

  return flights;
}

export function buildSimulatedAltitudeHistory(flight: FlightRecord): AltitudePoint[] {
  const seed = SEED_MAP.get(flight.hex);
  const currentAlt = Math.max(2500, flight.altitudeFt);
  const currentSpd = Math.max(180, flight.groundSpeedKts);
  const points: AltitudePoint[] = [];

  for (let i = 15; i >= 0; i -= 1) {
    let alt: number;
    if (flight.hex === "8A04F2") {
      // Smooth climb from 24,200 FT (-15m) to 35,000 FT (Now) matching Figma sparkline
      const frac = (15 - i) / 15;
      alt = Math.round((24200 + (35000 - 24200) * Math.pow(frac, 0.78)) / 50) * 50;
    } else if (flight.verticalRateFpm > 300) {
      alt = Math.max(3000, Math.round((currentAlt - i * Math.min(900, flight.verticalRateFpm * 0.55)) / 50) * 50);
    } else if (flight.verticalRateFpm < -300) {
      const cap = seed ? seed.cruiseAltFt : currentAlt + 12000;
      alt = Math.min(cap, Math.round((currentAlt + i * Math.min(850, Math.abs(flight.verticalRateFpm) * 0.5)) / 50) * 50);
    } else {
      // Realistic subtle step-climb / cruise level-off over the past 15 minutes
      const wave = i > 9 ? -Math.round((i - 9) * 350) : Math.round(Math.sin(i * 0.7) * 120);
      alt = Math.max(3000, Math.round((currentAlt + wave) / 50) * 50);
    }

    const spd = Math.max(180, Math.round(currentSpd - (i > 10 ? (i - 10) * 4 : Math.sin(i) * 3)));
    points.push({
      minutesAgo: i,
      label: i === 0 ? "Sekarang" : `-${i}m`,
      altitudeFt: alt,
      speedKts: spd
    });
  }

  return points;
}
