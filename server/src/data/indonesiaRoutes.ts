import type { AirportInfo, FlightRouteDetail } from "../types.js";

export const AIRPORTS: Record<string, AirportInfo> = {
  CGK: {
    iata: "CGK",
    icao: "WIII",
    name: "Soekarno-Hatta",
    city: "Jakarta",
    lat: -6.1256,
    lon: 106.6559,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  DPS: {
    iata: "DPS",
    icao: "WADD",
    name: "I Gusti Ngurah Rai",
    city: "Denpasar",
    lat: -8.7482,
    lon: 115.1672,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  SUB: {
    iata: "SUB",
    icao: "WARR",
    name: "Juanda",
    city: "Surabaya",
    lat: -7.3798,
    lon: 112.7868,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  KNO: {
    iata: "KNO",
    icao: "WIMM",
    name: "Kualanamu",
    city: "Medan",
    lat: 3.6422,
    lon: 98.8853,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  UPG: {
    iata: "UPG",
    icao: "WAAA",
    name: "Sultan Hasanuddin",
    city: "Makassar",
    lat: -5.0616,
    lon: 119.554,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  BPN: {
    iata: "BPN",
    icao: "WALL",
    name: "Sultan Aji Muhammad Sulaiman",
    city: "Balikpapan",
    lat: -1.2683,
    lon: 116.8945,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  YIA: {
    iata: "YIA",
    icao: "WAHI",
    name: "Yogyakarta International",
    city: "Yogyakarta",
    lat: -7.9003,
    lon: 110.0544,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  BTH: {
    iata: "BTH",
    icao: "WIDD",
    name: "Hang Nadim",
    city: "Batam",
    lat: 1.121,
    lon: 104.1188,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  PLM: {
    iata: "PLM",
    icao: "WIPP",
    name: "Sultan Mahmud Badaruddin II",
    city: "Palembang",
    lat: -2.8983,
    lon: 104.7003,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  MDC: {
    iata: "MDC",
    icao: "WAMM",
    name: "Sam Ratulangi",
    city: "Manado",
    lat: 1.5493,
    lon: 124.9258,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  PDG: {
    iata: "PDG",
    icao: "WIEE",
    name: "Minangkabau",
    city: "Padang",
    lat: -0.7868,
    lon: 100.2806,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  SRG: {
    iata: "SRG",
    icao: "WAHS",
    name: "Jenderal Ahmad Yani",
    city: "Semarang",
    lat: -6.9714,
    lon: 110.3741,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  LOP: {
    iata: "LOP",
    icao: "WADL",
    name: "Zainuddin Abdul Madjid",
    city: "Lombok",
    lat: -8.7573,
    lon: 116.2767,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  AMQ: {
    iata: "AMQ",
    icao: "WAPP",
    name: "Pattimura",
    city: "Ambon",
    lat: -3.7103,
    lon: 128.0891,
    utcOffset: 9,
    tzLabel: "WIT"
  },
  DJJ: {
    iata: "DJJ",
    icao: "WAJJ",
    name: "Sentani",
    city: "Jayapura",
    lat: -2.5769,
    lon: 140.5164,
    utcOffset: 9,
    tzLabel: "WIT"
  },
  MKQ: {
    iata: "MKQ",
    icao: "WAKK",
    name: "Mopah",
    city: "Merauke",
    lat: -8.5203,
    lon: 140.418,
    utcOffset: 9,
    tzLabel: "WIT"
  },
  PNK: {
    iata: "PNK",
    icao: "WIOO",
    name: "Supadio",
    city: "Pontianak",
    lat: -0.1507,
    lon: 109.4039,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  BDJ: {
    iata: "BDJ",
    icao: "WAOO",
    name: "Syamsudin Noor",
    city: "Banjarmasin",
    lat: -3.4424,
    lon: 114.7626,
    utcOffset: 8,
    tzLabel: "WITA"
  },
  PKU: {
    iata: "PKU",
    icao: "WIBB",
    name: "Sultan Syarif Kasim II",
    city: "Pekanbaru",
    lat: 0.4608,
    lon: 101.4445,
    utcOffset: 7,
    tzLabel: "WIB"
  },
  SIN: {
    iata: "SIN",
    icao: "WSSS",
    name: "Changi",
    city: "Singapura",
    lat: 1.3644,
    lon: 103.9915,
    utcOffset: 8,
    tzLabel: "SGT"
  },
  KUL: {
    iata: "KUL",
    icao: "WMKK",
    name: "Kuala Lumpur International",
    city: "Kuala Lumpur",
    lat: 2.7456,
    lon: 101.7099,
    utcOffset: 8,
    tzLabel: "MYT"
  },
  SYD: {
    iata: "SYD",
    icao: "YSSY",
    name: "Kingsford Smith",
    city: "Sydney",
    lat: -33.9461,
    lon: 151.1772,
    utcOffset: 10,
    tzLabel: "AEST"
  },
  HKG: {
    iata: "HKG",
    icao: "VHHH",
    name: "Hong Kong International",
    city: "Hong Kong",
    lat: 22.308,
    lon: 113.9185,
    utcOffset: 8,
    tzLabel: "HKT"
  },
  DXB: {
    iata: "DXB",
    icao: "OMDB",
    name: "Dubai International",
    city: "Dubai",
    lat: 25.2532,
    lon: 55.3657,
    utcOffset: 4,
    tzLabel: "GST"
  },
  NRT: {
    iata: "NRT",
    icao: "RJAA",
    name: "Narita",
    city: "Tokyo",
    lat: 35.7647,
    lon: 140.3864,
    utcOffset: 9,
    tzLabel: "JST"
  },
  MNL: {
    iata: "MNL",
    icao: "RPLL",
    name: "Ninoy Aquino",
    city: "Manila",
    lat: 14.5086,
    lon: 121.0194,
    utcOffset: 8,
    tzLabel: "PHT"
  },
  BKK: {
    iata: "BKK",
    icao: "VTBS",
    name: "Suvarnabhumi",
    city: "Bangkok",
    lat: 13.69,
    lon: 100.7501,
    utcOffset: 7,
    tzLabel: "ICT"
  },
  DMK: {
    iata: "DMK",
    icao: "VTBD",
    name: "Don Mueang",
    city: "Bangkok",
    lat: 13.9126,
    lon: 100.6068,
    utcOffset: 7,
    tzLabel: "ICT"
  },
  HKT: {
    iata: "HKT",
    icao: "VTSP",
    name: "Phuket International",
    city: "Phuket",
    lat: 8.1132,
    lon: 98.3169,
    utcOffset: 7,
    tzLabel: "ICT"
  },
  SGN: {
    iata: "SGN",
    icao: "VVTS",
    name: "Tan Son Nhat",
    city: "Ho Chi Minh City",
    lat: 10.8188,
    lon: 106.6519,
    utcOffset: 7,
    tzLabel: "ICT"
  },
  HAN: {
    iata: "HAN",
    icao: "VVNB",
    name: "Noi Bai",
    city: "Hanoi",
    lat: 21.2212,
    lon: 105.8072,
    utcOffset: 7,
    tzLabel: "ICT"
  },
  PEN: {
    iata: "PEN",
    icao: "WMKP",
    name: "Penang International",
    city: "Penang",
    lat: 5.2971,
    lon: 100.2769,
    utcOffset: 8,
    tzLabel: "MYT"
  },
  KCH: {
    iata: "KCH",
    icao: "WBGG",
    name: "Kuching International",
    city: "Kuching",
    lat: 1.4847,
    lon: 110.3469,
    utcOffset: 8,
    tzLabel: "MYT"
  },
  BKI: {
    iata: "BKI",
    icao: "WBKK",
    name: "Kota Kinabalu International",
    city: "Kota Kinabalu",
    lat: 5.9372,
    lon: 116.0512,
    utcOffset: 8,
    tzLabel: "MYT"
  },
  BWN: {
    iata: "BWN",
    icao: "WBSB",
    name: "Brunei International",
    city: "Bandar Seri Begawan",
    lat: 4.9442,
    lon: 114.9284,
    utcOffset: 8,
    tzLabel: "BNT"
  },
  CEB: {
    iata: "CEB",
    icao: "RPVM",
    name: "Mactan-Cebu",
    city: "Cebu",
    lat: 10.3075,
    lon: 123.9794,
    utcOffset: 8,
    tzLabel: "PHT"
  }
};

export const CALLSIGN_ROUTE_TABLE: Record<string, [string, string]> = {
  GIA402: ["CGK", "DPS"],
  GIA404: ["CGK", "DPS"],
  GIA410: ["CGK", "DPS"],
  GIA415: ["DPS", "CGK"],
  GIA302: ["CGK", "SUB"],
  GIA308: ["CGK", "SUB"],
  GIA315: ["SUB", "CGK"],
  GIA180: ["CGK", "KNO"],
  GIA187: ["KNO", "CGK"],
  GIA602: ["CGK", "UPG"],
  GIA608: ["UPG", "CGK"],
  GIA654: ["UPG", "DJJ"],
  GIA560: ["CGK", "BPN"],
  GIA204: ["CGK", "YIA"],
  GIA110: ["CGK", "PLM"],
  GIA150: ["CGK", "BTH"],
  GIA600: ["CGK", "MDC"],
  GIA824: ["CGK", "SIN"],
  GIA820: ["CGK", "KUL"],
  GIA712: ["CGK", "SYD"],
  LNI610: ["CGK", "UPG"],
  LNI618: ["CGK", "SUB"],
  LNI642: ["SUB", "DPS"],
  LNI740: ["CGK", "BPN"],
  LNI212: ["CGK", "KNO"],
  LNI390: ["CGK", "PLM"],
  LNI372: ["CGK", "BTH"],
  LNI784: ["UPG", "DJJ"],
  LNI776: ["UPG", "MDC"],
  LNI560: ["CGK", "YIA"],
  BTK6802: ["KNO", "CGK"],
  BTK6504: ["CGK", "DPS"],
  BTK6510: ["CGK", "SUB"],
  BTK6190: ["UPG", "MDC"],
  BTK6270: ["CGK", "BPN"],
  BTK6150: ["CGK", "UPG"],
  BTK6230: ["CGK", "BTH"],
  BTK6312: ["CGK", "YIA"],
  BTK7171: ["CGK", "SIN"],
  CTV714: ["SUB", "BPN"],
  CTV680: ["CGK", "DPS"],
  CTV692: ["CGK", "SUB"],
  CTV810: ["CGK", "KNO"],
  CTV920: ["CGK", "BTH"],
  CTV742: ["CGK", "UPG"],
  CTV612: ["CGK", "YIA"],
  SJY182: ["CGK", "PNK"],
  SJY260: ["SUB", "UPG"],
  SJY588: ["UPG", "DJJ"],
  PAS412: ["DJJ", "MKQ"],
  PAS710: ["CGK", "DPS"],
  PAS720: ["CGK", "SUB"],
  PAS732: ["CGK", "BPN"],
  PAS744: ["CGK", "PLM"],
  AWQ301: ["CGK", "DPS"],
  AWQ320: ["CGK", "SIN"],
  AWQ370: ["CGK", "KUL"],
  AWQ502: ["DPS", "PER" in AIRPORTS ? "PER" : "SYD"],
  TNU520: ["CGK", "DPS"],
  TNU540: ["CGK", "YIA"],
  TNU610: ["CGK", "KUL"],
  WIN1204: ["SUB", "LOP"],
  WIN1410: ["UPG", "AMQ"],
  WIN1820: ["DPS", "LOP"],
  SIA221: ["SIN", "SYD"],
  SIA950: ["SIN", "CGK"],
  SIA938: ["SIN", "DPS"],
  SIA922: ["SIN", "SUB"],
  QFA41: ["SYD", "CGK"],
  QFA43: ["SYD", "DPS"],
  QFA35: ["SYD", "SIN"],
  CPA715: ["HKG", "DPS"],
  CPA777: ["HKG", "CGK"],
  UAE409: ["SYD", "DXB"],
  UAE356: ["DXB", "CGK"],
  UAE398: ["DXB", "DPS"],
  MAS711: ["KUL", "CGK"],
  MAS715: ["KUL", "DPS"],
  MAS871: ["KUL", "SUB"],
  ANA835: ["NRT", "CGK"],
  PAL535: ["MNL", "CGK"]
};

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function initialBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = lat1 * RAD;
  const phi2 = lat2 * RAD;
  const dLam = (lon2 - lon1) * RAD;
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return (Math.atan2(y, x) * DEG + 360) % 360;
}

function angularDiff(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

const DOMESTIC_CORRIDORS: Array<[string, string]> = [
  ["CGK", "DPS"],
  ["DPS", "CGK"],
  ["CGK", "SUB"],
  ["SUB", "CGK"],
  ["CGK", "KNO"],
  ["KNO", "CGK"],
  ["CGK", "UPG"],
  ["UPG", "CGK"],
  ["CGK", "BPN"],
  ["BPN", "CGK"],
  ["CGK", "YIA"],
  ["YIA", "CGK"],
  ["CGK", "BTH"],
  ["BTH", "CGK"],
  ["CGK", "PLM"],
  ["PLM", "CGK"],
  ["CGK", "MDC"],
  ["MDC", "CGK"],
  ["CGK", "PDG"],
  ["CGK", "PNK"],
  ["SUB", "DPS"],
  ["SUB", "BPN"],
  ["SUB", "UPG"],
  ["SUB", "BDJ"],
  ["UPG", "MDC"],
  ["UPG", "DJJ"],
  ["UPG", "AMQ"],
  ["DPS", "UPG"],
  ["DPS", "LOP"],
  ["DJJ", "MKQ"]
];

const INTL_CORRIDORS: Array<[string, string]> = [
  ["SIN", "CGK"],
  ["CGK", "SIN"],
  ["SIN", "DPS"],
  ["DPS", "SIN"],
  ["SIN", "SUB"],
  ["SUB", "SIN"],
  ["SIN", "KUL"],
  ["KUL", "SIN"],
  ["SIN", "KNO"],
  ["KNO", "SIN"],
  ["SIN", "SYD"],
  ["SYD", "SIN"],
  ["KUL", "CGK"],
  ["CGK", "KUL"],
  ["KUL", "DPS"],
  ["DPS", "KUL"],
  ["KUL", "KNO"],
  ["KNO", "KUL"],
  ["SYD", "CGK"],
  ["SYD", "DPS"],
  ["HKG", "CGK"],
  ["CGK", "HKG"],
  ["HKG", "DPS"],
  ["DPS", "HKG"],
  ["DXB", "CGK"],
  ["DXB", "DPS"],
  ["NRT", "CGK"],
  ["CGK", "NRT"],
  ["MNL", "CGK"]
];

export function resolveRoutePair(
  rawCallsign: string,
  category: "domestik" | "internasional",
  lat: number,
  lon: number,
  track: number
): [AirportInfo, AirportInfo] {
  const normalized = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const exact = CALLSIGN_ROUTE_TABLE[normalized];
  if (exact && AIRPORTS[exact[0]] && AIRPORTS[exact[1]]) {
    return [AIRPORTS[exact[0]], AIRPORTS[exact[1]]];
  }

  // Match by absolute detour excess (km) + heading alignment so ultra-long corridors don't swallow regional traffic
  const candidates = category === "domestik" ? DOMESTIC_CORRIDORS : INTL_CORRIDORS;
  let bestPair: [string, string] = category === "domestik" ? ["CGK", "DPS"] : ["SIN", "CGK"];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const [oCode, dCode] of candidates) {
    const o = AIRPORTS[oCode];
    const d = AIRPORTS[dCode];
    const routeDist = haversineKm(o.lat, o.lon, d.lat, d.lon);
    const dToO = haversineKm(lat, lon, o.lat, o.lon);
    const dToD = haversineKm(lat, lon, d.lat, d.lon);
    const excessKm = Math.max(0, dToO + dToD - routeDist);
    const bearingToDest = initialBearingDeg(lat, lon, d.lat, d.lon);
    const headingError = angularDiff(track, bearingToDest);
    const distancePrior = routeDist > 4500 ? 35 : 0;
    const score = excessKm * 0.42 + headingError * 1.45 + distancePrior;
    if (score < bestScore) {
      bestScore = score;
      bestPair = [oCode, dCode];
    }
  }

  return [AIRPORTS[bestPair[0]], AIRPORTS[bestPair[1]]];
}

function formatLocalTime(epochMs: number, utcOffset: number, tzLabel: string): string {
  const shifted = new Date(epochMs + utcOffset * 3600_000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm} ${tzLabel}`;
}

export function buildRouteDetail(
  origin: AirportInfo,
  destination: AirportInfo,
  lat: number,
  lon: number,
  groundSpeedKts: number,
  nowMs: number
): FlightRouteDetail {
  const distanceKm = Math.max(120, Math.round(haversineKm(origin.lat, origin.lon, destination.lat, destination.lon)));
  const remainingKmRaw = haversineKm(lat, lon, destination.lat, destination.lon);
  const remainingKm = Math.max(12, Math.min(distanceKm - 10, Math.round(remainingKmRaw)));
  const coveredKm = Math.max(10, distanceKm - remainingKm);
  const progressPercent = Math.max(5, Math.min(96, Math.round((coveredKm / distanceKm) * 100)));

  const effectiveKmh = Math.max(420, Math.round(groundSpeedKts * 1.852));
  const remainingMinutes = Math.max(4, Math.round((remainingKm / effectiveKmh) * 60));
  const elapsedMinutes = Math.max(6, Math.round((coveredKm / effectiveKmh) * 60));

  const departureMs = nowMs - elapsedMinutes * 60_000;
  const arrivalMs = nowMs + remainingMinutes * 60_000;

  return {
    origin,
    destination,
    distanceKm,
    progressPercent,
    remainingKm,
    remainingMinutes,
    departureLocal: formatLocalTime(departureMs, origin.utcOffset, origin.tzLabel),
    arrivalLocal: formatLocalTime(arrivalMs, destination.utcOffset, destination.tzLabel)
  };
}
