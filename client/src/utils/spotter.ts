import type { FlightRecord, SpotterLogEntry } from "../types/flight";

const EARTH_RADIUS_KM = 6371;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export const RARE_HEAVY_TYPES = new Set([
  "A388", "B744", "B748", "B742", "B743", "A346", "A345", "A343",
  "A124", "B77L", "MD11", "DC10", "IL76", "C17", "C5M", "B78X", "A35K"
]);

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const y = Math.sin((lon2 - lon1) * RAD) * Math.cos(lat2 * RAD);
  const x =
    Math.cos(lat1 * RAD) * Math.sin(lat2 * RAD) -
    Math.sin(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos((lon2 - lon1) * RAD);
  return Math.round(((Math.atan2(y, x) * DEG) + 360) % 360);
}

const COMPASS_ID = [
  "Utara",
  "Timur Laut",
  "Timur",
  "Tenggara",
  "Selatan",
  "Barat Daya",
  "Barat",
  "Barat Laut"
] as const;

export function bearingToCompassId(deg: number): string {
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return COMPASS_ID[idx];
}

/**
 * Sky elevation angle (degrees above horizon) accounting for earth curvature drop.
 */
export function elevationAngleDeg(distKm: number, altitudeFt: number): number {
  const dM = Math.max(100, distKm * 1000);
  const altM = Math.max(0, altitudeFt * 0.3048);
  const curvatureDropM = (dM * dM) / (2 * 6371000);
  const effectiveAlt = altM - curvatureDropM;
  return Math.round(Math.atan2(effectiveAlt, dM) * DEG);
}

/**
 * Estimates closest point of approach (CPA) for an aircraft relative to observer coordinates.
 */
export function estimateClosestApproach(
  obsLat: number,
  obsLon: number,
  flight: FlightRecord
): { minDistanceKm: number; etaSeconds: number; approaching: boolean } {
  const distKm = haversineKm(obsLat, obsLon, flight.lat, flight.lon);
  const speedKms = Math.max(0.01, (flight.groundSpeedKts * 1.852) / 3600);
  // Vector from aircraft to observer in local tangent plane (km)
  const dx = (obsLon - flight.lon) * Math.cos(obsLat * RAD) * 111.32;
  const dy = (obsLat - flight.lat) * 111.32;
  const headingRad = flight.track * RAD;
  const vx = Math.sin(headingRad);
  const vy = Math.cos(headingRad);
  const projKm = dx * vx + dy * vy;
  if (projKm <= 0) {
    return { minDistanceKm: Math.round(distKm), etaSeconds: 0, approaching: false };
  }
  const perpKm = Math.abs(dx * vy - dy * vx);
  return {
    minDistanceKm: Math.round(perpKm),
    etaSeconds: Math.round(projKm / speedKms),
    approaching: true
  };
}

export function formatEtaShort(seconds: number): string {
  if (seconds <= 30) return "sekarang";
  if (seconds < 90) return `~${Math.round(seconds)} dtk`;
  return `~${Math.round(seconds / 60)} mnt`;
}

export function isRareHeavy(flight: FlightRecord): boolean {
  const code = (flight.aircraftIcaoType ?? "").trim().toUpperCase();
  if (RARE_HEAVY_TYPES.has(code)) return true;
  return /\b(A380|747|A340|AN-?124|MD-?11|777-?200LR|777F|787-10|A350-1000)\b/i.test(
    flight.aircraftType
  );
}

export function buildLogbookCsv(entries: SpotterLogEntry[]): string {
  const escape = (val: string | number | null | undefined) => {
    const raw = String(val ?? "");
    // Prevent CSV formula injection in spreadsheet tools (=, +, -, @, tab, CR)
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const header = [
    "Waktu",
    "Callsign",
    "No Penerbangan",
    "Registrasi",
    "ICAO Hex",
    "Maskapai",
    "Tipe Pesawat",
    "Rute",
    "Ketinggian (FT)",
    "Lat",
    "Lon",
    "Catatan"
  ].join(",");
  const rows = entries.map((e) =>
    [
      new Date(e.seenAt).toISOString(),
      e.callsign,
      e.flightNumber ?? "",
      e.registration ?? "",
      e.hex,
      e.airline,
      e.aircraftType,
      e.route ?? "",
      e.altitudeFt,
      e.lat.toFixed(4),
      e.lon.toFixed(4),
      e.note ?? ""
    ]
      .map(escape)
      .join(",")
  );
  return [header, ...rows].join("\n");
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
