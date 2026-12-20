const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371.0088;
const KTS_TO_KMH = 1.852;

/**
 * Projects a future aircraft coordinate via spherical dead reckoning.
 * Runs cleanly every 1 second between 10-second backend polls.
 */
export function projectDeadReckoning(
  lat: number,
  lon: number,
  groundSpeedKts: number,
  trackDeg: number,
  elapsedSec: number
): [number, number] {
  if (elapsedSec <= 0 || groundSpeedKts <= 5) {
    return [lat, lon];
  }

  // Clamp extrapolation so aircraft never drift unrealistically if tab was hidden
  const safeSec = Math.min(elapsedSec, 15);
  const distanceKm = (groundSpeedKts * KTS_TO_KMH * safeSec) / 3600;
  const angularDist = distanceKm / EARTH_RADIUS_KM;

  const lat1 = lat * DEG2RAD;
  const lon1 = lon * DEG2RAD;
  const brng = trackDeg * DEG2RAD;

  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinD = Math.sin(angularDist);
  const cosD = Math.cos(angularDist);

  const lat2 = Math.asin(sinLat1 * cosD + cosLat1 * sinD * Math.cos(brng));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * sinD * cosLat1,
      cosD - sinLat1 * Math.sin(lat2)
    );

  return [lat2 * RAD2DEG, ((lon2 * RAD2DEG + 540) % 360) - 180];
}

/**
 * Generates Great Circle Arc coordinates [lon, lat][] between two airports.
 */
export function buildGreatCircleArc(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number,
  segments = 64
): [number, number][] {
  const lat1 = lat1Deg * DEG2RAD;
  const lon1 = lon1Deg * DEG2RAD;
  const lat2 = lat2Deg * DEG2RAD;
  const lon2 = lon2Deg * DEG2RAD;

  const x1 = Math.cos(lat1) * Math.cos(lon1);
  const y1 = Math.cos(lat1) * Math.sin(lon1);
  const z1 = Math.sin(lat1);

  const x2 = Math.cos(lat2) * Math.cos(lon2);
  const y2 = Math.cos(lat2) * Math.sin(lon2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  if (omega < 1e-6) {
    return [
      [lon1Deg, lat1Deg],
      [lon2Deg, lat2Deg]
    ];
  }

  const sinOmega = Math.sin(omega);
  const points: [number, number][] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = Math.sin((1 - t) * omega) / sinOmega;
    const b = Math.sin(t * omega) / sinOmega;

    const x = a * x1 + b * x2;
    const y = a * y1 + b * y2;
    const z = a * z1 + b * z2;

    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD2DEG;
    const lon = Math.atan2(y, x) * RAD2DEG;
    points.push([lon, lat]);
  }

  return points;
}

export function headingToCompass(deg: number): string {
  const dirs = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW"
  ];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16];
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function ktsToKmh(kts: number): number {
  return Math.round(kts * KTS_TO_KMH);
}

export function feetToKm(feet: number): string {
  const km = (feet * 0.3048) / 1000;
  return km >= 10 ? km.toFixed(1) : km.toFixed(1);
}

export function formatRemainingDuration(minutes: number): string {
  if (minutes <= 0) return "Mendarat";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `Sisa ${m} menit`;
  return `Sisa ${h}j ${m}m`;
}

export function deriveFlightPhase(
  verticalRateFpm: number,
  altitudeFt: number
): { title: string; detail: string } {
  if (altitudeFt < 2500) {
    return { title: "Pendekatan", detail: "Menuju pendaratan" };
  }
  if (verticalRateFpm >= 400) {
    return { title: "Menanjak", detail: "Naik ke ketinggian jelajah" };
  }
  if (verticalRateFpm <= -400) {
    return { title: "Menurun", detail: "Persiapan turun" };
  }
  return { title: "Jelajah", detail: "Jelajah stabil" };
}

export function formatVerticalRate(fpm: number): {
  label: string;
  direction: "climb" | "descent" | "level";
} {
  if (fpm >= 150) {
    return { label: `+${formatNumber(fpm)} ft/mnt`, direction: "climb" };
  }
  if (fpm <= -150) {
    return { label: `${formatNumber(fpm)} ft/mnt`, direction: "descent" };
  }
  return { label: "Jelajah stabil", direction: "level" };
}
