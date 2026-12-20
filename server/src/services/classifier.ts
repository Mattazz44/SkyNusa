import type { FlightCategory, FlightKind } from "../types.js";

const DOMESTIC_PREFIXES = [
  "GIA",
  "LNI",
  "BTK",
  "CTV",
  "SJY",
  "PAS",
  "AWQ",
  "TNU",
  "WIN",
  "SJV",
  "LKN",
  "WON",
  "TGN",
  "SQS",
  "MYU",
  "TMG",
  "CAD",
  "JWD",
  "BBN",
  "RIM",
  "PK"
];

const CARGO_PREFIXES = new Set([
  "MYU", // My Indo Airlines
  "TMG", // Tri-MG Intra Asia Airlines
  "CAD", // Cardig Air
  "JWD", // Jayawijaya Dirgantara
  "RIM", // Rimbun Air
  "KXP", // MJets Air (Kargo Xpress)
  "RMY", // Raya Airways
  "FDX", // FedEx Express
  "UPS", // UPS Airlines
  "CLX", // Cargolux
  "GTI", // Atlas Air
  "PAC", // Polar Air Cargo
  "DHK", // DHL Air
  "AHK", // Air Hong Kong
  "SQC", // Singapore Airlines Cargo
  "CKK", // China Cargo Airlines
  "BOX", // AeroLogic
  "GEC", // Lufthansa Cargo
  "NCA", // Nippon Cargo Airlines
  "TAY", // ASL Airlines
  "KMI", // K-Mile Air
  "MGE", // Asia Pacific Airlines
  "CSS", // SF Airlines
  "YZR", // Suparna Airlines
  "HYT", // YTO Cargo Airlines
  "OAE", // Omni Air Cargo
  "ABW"  // AirBridgeCargo
]);

const PRIVATE_OPERATOR_PREFIXES = new Set([
  "VJT", // VistaJet
  "NJE", // NetJets Europe
  "EJA", // NetJets
  "LXJ", // Flexjet
  "SVW", // Global Jet Luxembourg
  "PJS", // Jet Aviation
  "GJE", // Global Jet
  "TJS", // Tyrolean Jet Services
  "XSR", // ExecuJet
  "HBS", // Hornbill Skyways
  "JTL", // Jet Linx
  "TAG", // TAG Aviation
  "TBJ", // TAG Aviation Asia
  "AHO", // Air Hamburg
  "MMD", // Air Alsie
  "SZN"  // Sazma Aviation
]);

const PRIVATE_JET_AND_GA_ICAO_TYPES = new Set([
  // Business Jets
  "GLF2", "GLF3", "GLF4", "GLF5", "GLF6", "G150", "G200", "G280", "GA5C", "GA6C", "GA7C",
  "GLEX", "GL5T", "GL6T", "GL7T", "BD70",
  "CL30", "CL35", "CL60", "CRJ2",
  "C500", "C501", "C510", "C525", "C25A", "C25B", "C25C", "C550", "C560", "C56X", "C650", "C680", "C68A", "C700", "C750",
  "E50P", "E55P", "E35L", "E545", "E550",
  "F900", "F2TH", "FA50", "FA7X", "FA8X", "FA10", "FA20",
  "H25A", "H25B", "H25C", "HA4T",
  "LJ31", "LJ35", "LJ40", "LJ45", "LJ55", "LJ60", "LJ70", "LJ75",
  "HDJT", "PC24", "PRM1", "EA50", "SF50", "GALX", "ASTR", "WW24",
  // Turboprops, Light GA & Helicopters
  "PC12", "B350", "BE20", "BE30", "BE9L", "BE9T", "C208", "C172", "C182", "C206", "C210",
  "P28A", "P28R", "PA31", "PA34", "PA44", "PA46", "DA40", "DA42", "DA62", "SR20", "SR22",
  "TBM7", "TBM8", "TBM9", "KODI", "P180",
  "B407", "B412", "B429", "B505", "A109", "A139", "A169", "A189",
  "EC30", "EC35", "EC45", "EC55", "EC75", "AS50", "AS55", "AS65", "S76", "S92", "R44", "R66", "H145", "H160"
]);

const FREIGHTER_ONLY_ICAO_TYPES = new Set([
  "B77L", "MD11", "DC10", "A306", "A30B", "A310", "B744", "B748", "B762", "C130"
]);

const AIRLINE_MAP: Record<string, string> = {
  // Indonesia Domestic & Cargo
  GIA: "Garuda Indonesia",
  LNI: "Lion Air",
  BTK: "Batik Air",
  CTV: "Citilink",
  SJY: "Sriwijaya Air",
  PAS: "Pelita Air",
  AWQ: "Indonesia AirAsia",
  TNU: "TransNusa",
  WIN: "Wings Air",
  WON: "Wings Air",
  SJV: "Super Air Jet",
  LKN: "NAM Air",
  TGN: "Trigana Air",
  SQS: "Susi Air",
  MYU: "My Indo Airlines",
  TMG: "Tri-MG Intra Asia Airlines",
  CAD: "Cardig Air",
  JWD: "Jayawijaya Dirgantara",
  RIM: "Rimbun Air",
  BBN: "BBN Airlines Indonesia",
  // Southeast Asia & Borneo
  MWG: "AirBorneo",
  BNE: "AirBorneo",
  KXP: "MJets Air",
  RMY: "Raya Airways",
  SIA: "Singapore Airlines",
  SLK: "Scoot",
  TGW: "Scoot",
  JSA: "Jetstar Asia",
  MAS: "Malaysia Airlines",
  AXM: "AirAsia",
  XAX: "AirAsia X",
  MXD: "Batik Air Malaysia",
  FFM: "Firefly",
  RBA: "Royal Brunei Airlines",
  HBS: "Hornbill Skyways",
  THA: "Thai Airways",
  AIQ: "Thai AirAsia",
  TAX: "Thai AirAsia X",
  TLM: "Thai Lion Air",
  TVJ: "Thai VietJet Air",
  BKP: "Bangkok Airways",
  VNM: "Vietnam Airlines",
  HVN: "Vietnam Airlines",
  VJC: "VietJet Air",
  BAV: "Bamboo Airways",
  PAL: "Philippine Airlines",
  CEB: "Cebu Pacific",
  APG: "Philippines AirAsia",
  // Australia & Pacific
  QFA: "Qantas",
  JST: "Jetstar Airways",
  VOZ: "Virgin Australia",
  ANZ: "Air New Zealand",
  // South Asia
  IGO: "IndiGo",
  AXB: "Air India Express",
  AIC: "Air India",
  VTI: "Vistara",
  SEJ: "SpiceJet",
  AKJ: "Akasa Air",
  ALK: "SriLankan Airlines",
  // East Asia
  CPA: "Cathay Pacific",
  HKE: "HK Express",
  CRK: "Hong Kong Airlines",
  ANA: "All Nippon Airways",
  JAL: "Japan Airlines",
  TZP: "ZIPAIR Tokyo",
  KAL: "Korean Air",
  AAR: "Asiana Airlines",
  TWB: "T'way Air",
  JNA: "Jin Air",
  EVA: "EVA Air",
  CAL: "China Airlines",
  SJX: "STARLUX Airlines",
  CSN: "China Southern Airlines",
  CES: "China Eastern Airlines",
  CCA: "Air China",
  CXA: "XiamenAir",
  DKH: "Juneyao Air",
  CSH: "Shanghai Airlines",
  CHH: "Hainan Airlines",
  CQH: "Spring Airlines",
  // Middle East & Europe
  UAE: "Emirates",
  QTR: "Qatar Airways",
  ETD: "Etihad Airways",
  SVA: "Saudia",
  OMA: "Oman Air",
  FDB: "flydubai",
  GFA: "Gulf Air",
  THY: "Turkish Airlines",
  KLM: "KLM Royal Dutch Airlines",
  BAW: "British Airways",
  AFR: "Air France",
  DLH: "Lufthansa",
  SWR: "SWISS",
  FIN: "Finnair",
  ETH: "Ethiopian Airlines",
  // Global Cargo
  FDX: "FedEx Express",
  UPS: "UPS Airlines",
  CLX: "Cargolux",
  GTI: "Atlas Air",
  PAC: "Polar Air Cargo",
  DHK: "DHL Air",
  AHK: "Air Hong Kong",
  SQC: "Singapore Airlines Cargo",
  CKK: "China Cargo Airlines",
  BOX: "AeroLogic",
  GEC: "Lufthansa Cargo",
  NCA: "Nippon Cargo Airlines",
  TAY: "ASL Airlines",
  KMI: "K-Mile Air",
  CSS: "SF Airlines",
  YZR: "Suparna Airlines",
  HYT: "YTO Cargo Airlines",
  KZR: "Air Astana",
  // Private / Business Jet Charter
  VJT: "VistaJet",
  NJE: "NetJets Europe",
  EJA: "NetJets",
  LXJ: "Flexjet",
  SVW: "Global Jet",
  PJS: "Jet Aviation",
  TAG: "TAG Aviation",
  TBJ: "TAG Aviation Asia"
};

export const ICAO_TO_IATA: Record<string, string> = {
  GIA: "GA",
  LNI: "JT",
  BTK: "ID",
  CTV: "QG",
  SJY: "SJ",
  PAS: "IP",
  AWQ: "QZ",
  TNU: "8B",
  WIN: "IW",
  WON: "IW",
  SJV: "IU",
  LKN: "IN",
  TGN: "IL",
  BBN: "7B",
  MYU: "2Y",
  TMG: "GM",
  MWG: "MY",
  BNE: "MY",
  KXP: "WW",
  RMY: "TH",
  SIA: "SQ",
  TGW: "TR",
  SLK: "TR",
  JSA: "3K",
  MAS: "MH",
  AXM: "AK",
  XAX: "D7",
  MXD: "OD",
  FFM: "FY",
  RBA: "BI",
  THA: "TG",
  AIQ: "FD",
  TAX: "XJ",
  TLM: "SL",
  TVJ: "VZ",
  BKP: "PG",
  HVN: "VN",
  VNM: "VN",
  VJC: "VJ",
  PAL: "PR",
  CEB: "5J",
  APG: "Z2",
  QFA: "QF",
  JST: "JQ",
  VOZ: "VA",
  ANZ: "NZ",
  IGO: "6E",
  AXB: "IX",
  AIC: "AI",
  ALK: "UL",
  CPA: "CX",
  HKE: "UO",
  CRK: "HX",
  ANA: "NH",
  JAL: "JL",
  KAL: "KE",
  AAR: "OZ",
  EVA: "BR",
  CAL: "CI",
  SJX: "JX",
  CSN: "CZ",
  CES: "MU",
  CCA: "CA",
  CXA: "MF",
  DKH: "HO",
  UAE: "EK",
  QTR: "QR",
  ETD: "EY",
  SVA: "SV",
  OMA: "WY",
  FDB: "FZ",
  THY: "TK",
  KLM: "KL",
  BAW: "BA",
  AFR: "AF",
  DLH: "LH",
  SWR: "LX",
  FIN: "AY",
  ETH: "ET",
  FDX: "FX",
  UPS: "5X",
  CLX: "CV",
  GTI: "5Y"
};

const IATA_AIRLINE_MAP: Record<string, string> = {
  GA: "Garuda Indonesia",
  JT: "Lion Air",
  ID: "Batik Air",
  QG: "Citilink",
  QZ: "Indonesia AirAsia",
  IU: "Super Air Jet",
  SJ: "Sriwijaya Air",
  IN: "NAM Air",
  IP: "Pelita Air",
  IW: "Wings Air",
  "8B": "TransNusa",
  IL: "Trigana Air",
  SQ: "Singapore Airlines",
  TR: "Scoot",
  "3K": "Jetstar Asia",
  QF: "Qantas",
  JQ: "Jetstar Airways",
  VA: "Virgin Australia",
  MH: "Malaysia Airlines",
  AK: "AirAsia",
  D7: "AirAsia X",
  OD: "Batik Air Malaysia",
  BI: "Royal Brunei Airlines",
  "6E": "IndiGo",
  IX: "Air India Express",
  AI: "Air India",
  EK: "Emirates",
  QR: "Qatar Airways",
  EY: "Etihad Airways",
  CX: "Cathay Pacific",
  TG: "Thai Airways",
  FD: "Thai AirAsia",
  VN: "Vietnam Airlines",
  VJ: "VietJet Air",
  PR: "Philippine Airlines",
  "5J": "Cebu Pacific",
  NH: "All Nippon Airways",
  JL: "Japan Airlines",
  KE: "Korean Air",
  OZ: "Asiana Airlines",
  BR: "EVA Air",
  CI: "China Airlines",
  CZ: "China Southern Airlines",
  MU: "China Eastern Airlines",
  CA: "Air China",
  KL: "KLM Royal Dutch Airlines",
  TK: "Turkish Airlines"
};

const AIRCRAFT_TYPE_MAP: Record<string, string> = {
  B733: "Boeing 737-300",
  B734: "Boeing 737-400",
  B735: "Boeing 737-500",
  B737: "Boeing 737-700",
  B738: "Boeing 737-800",
  B739: "Boeing 737-900ER",
  B38M: "Boeing 737 MAX 8",
  B39M: "Boeing 737 MAX 9",
  A319: "Airbus A319",
  A320: "Airbus A320-200",
  A20N: "Airbus A320neo",
  A321: "Airbus A321-200",
  A21N: "Airbus A321neo",
  A332: "Airbus A330-200",
  A333: "Airbus A330-300",
  A339: "Airbus A330-900neo",
  A359: "Airbus A350-900",
  A35K: "Airbus A350-1000",
  A388: "Airbus A380-800",
  B744: "Boeing 747-400",
  B748: "Boeing 747-8",
  B752: "Boeing 757-200",
  B763: "Boeing 767-300",
  B772: "Boeing 777-200ER",
  B77L: "Boeing 777-200LR",
  B77W: "Boeing 777-300ER",
  B788: "Boeing 787-8 Dreamliner",
  B789: "Boeing 787-9 Dreamliner",
  B78X: "Boeing 787-10 Dreamliner",
  AT45: "ATR 42-500",
  AT75: "ATR 72-500",
  AT76: "ATR 72-600",
  DH8D: "De Havilland Dash 8-400",
  DHC6: "De Havilland Twin Otter",
  CRJ1: "Bombardier CRJ1000",
  E190: "Embraer E190",
  E195: "Embraer E195",
  C208: "Cessna 208B Grand Caravan",
  PC12: "Pilatus PC-12",
  B350: "Beechcraft King Air 350",
  BE20: "Beechcraft King Air 200",
  H25B: "Hawker 800XP",
  GLF5: "Gulfstream G550",
  GLF6: "Gulfstream G650",
  GLEX: "Bombardier Global Express",
  B412: "Bell 412",
  B429: "Bell 429 GlobalRanger",
  EC35: "Airbus H135",
  A139: "Leonardo AW139",
  GL6T: "Bombardier Global 6000",
  GL7T: "Bombardier Global 7500",
  CL35: "Bombardier Challenger 350",
  CL60: "Bombardier Challenger 605",
  C680: "Cessna Citation Sovereign",
  C56X: "Cessna Citation Excel",
  C525: "Cessna CitationJet",
  FA7X: "Dassault Falcon 7X",
  FA8X: "Dassault Falcon 8X",
  F900: "Dassault Falcon 900",
  P28A: "Piper PA-28",
  DA40: "Diamond DA40",
  DA42: "Diamond DA42",
  SR22: "Cirrus SR22"
};

export function formatCallsign(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return "UNKNOWN";
  // Civil registrations transmitted directly as callsign (PK-VVH, 9M-SBV, VH-UBH, 9H-VIO, VP-BXX)
  if (/^(PK|9M|VH|9H|VP|VQ|T7|V8)[A-Z]{3}$/.test(cleaned)) {
    return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
  }
  const icaoMatch = /^([A-Z]{3})(\d+[A-Z]?)$/.exec(cleaned);
  if (icaoMatch) return `${icaoMatch[1]} ${icaoMatch[2]}`;
  const iataMatch = /^([A-Z0-9]{2})(\d+[A-Z]?)$/.exec(cleaned);
  if (iataMatch && IATA_AIRLINE_MAP[iataMatch[1]]) {
    return `${iataMatch[1]} ${iataMatch[2]}`;
  }
  return cleaned;
}

export function isCivilRegistrationCallsign(rawCallsign: string): boolean {
  const cs = rawCallsign.replace(/\s+/g, "").toUpperCase();
  return (
    /^(PK|9M|VH|9H|VP|VQ|T7|V8)-?[A-Z]{3}$/.test(cs) ||
    /^N\d[0-9A-Z]{1,4}$/.test(cs) ||
    /^(M|2)-?[A-Z]{4}$/.test(cs)
  );
}

export function classifyFlightKind(
  rawCallsign: string,
  icaoType?: string | null,
  aircraftType?: string | null,
  airline?: string | null,
  emitterCategory?: string | null
): FlightKind {
  const cs = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const prefix3 = cs.slice(0, 3);
  const typeCode = (icaoType || "").trim().toUpperCase();
  const modelStr = (aircraftType || "").toUpperCase();
  const airlineStr = (airline || "").toUpperCase();

  // 1. Cargo Carriers & Freighters
  if (CARGO_PREFIXES.has(prefix3)) return "kargo";
  if (
    /\b(CARGO|FREIGHT|FREIGHTER|EXPRESS|BCF|PCF|BDSF|P2F)\b/.test(modelStr) ||
    /(?:747|777|767|757|737|727|A300|A310|A330|A350|MD-?11|DC-?10)[-\s\dA-Z]*F\b|\(F\)/.test(modelStr) ||
    /\b(CARGO|FREIGHT|FEDEX|UPS|DHL|RAYA AIRWAYS|MJETS|MY INDO|CARDIG|RIMBUN|TRI-MG)\b/.test(airlineStr)
  ) {
    return "kargo";
  }
  if (FREIGHTER_ONLY_ICAO_TYPES.has(typeCode) && !/^(SIA|QFA|UAE|CPA|THA|MAS|GIA|ANA|JAL|KAL)$/.test(prefix3)) {
    return "kargo";
  }

  // 2. Private Jets, Business Aviation, Helicopters & General Aviation
  if (PRIVATE_OPERATOR_PREFIXES.has(prefix3)) return "privat";
  if (PRIVATE_JET_AND_GA_ICAO_TYPES.has(typeCode)) return "privat";
  if (isCivilRegistrationCallsign(cs)) return "privat";
  if (emitterCategory === "A1" || emitterCategory === "A2" || emitterCategory === "A7") {
    return "privat";
  }
  if (
    /\b(ACJ|BBJ|GULFSTREAM|GLOBAL\s+\d|CHALLENGER|CITATION|FALCON|HAWKER|LEARJET|PHENOM|PRAETOR|PILATUS|KING AIR|BELL\s+\d|LEONARDO AW|PIPER|DIAMOND AIRCRAFT|CIRRUS|CESSNA)\b/.test(modelStr) ||
    /\b(PRIVATE|VISTAJET|NETJETS|FLEXJET|EXECUTIVE|JET AVIATION|HORNBILL|SAZMA|PENERBANGAN UMUM|AIR FORCE)\b/.test(airlineStr)
  ) {
    return "privat";
  }

  return "komersial";
}

/**
 * Formats an IATA commercial flight number (Flightradar24 style, e.g. "ID 6566", "GA 322", "6E 1379").
 */
export function deriveFlightNumber(
  rawCallsign: string,
  officialIata?: string | null
): string | null {
  if (officialIata) {
    const clean = officialIata.replace(/\s+/g, "").toUpperCase();
    const m = /^([A-Z]{2}|[A-Z]\d|\d[A-Z])(\d+[A-Z]?)$/.exec(clean);
    if (m) {
      return `${m[1]} ${m[2]}`;
    }
  }

  const cs = rawCallsign.replace(/\s+/g, "").toUpperCase();
  const icaoMatch = /^([A-Z]{3})(\d+[A-Z]?)$/.exec(cs);
  if (icaoMatch) {
    const iata = ICAO_TO_IATA[icaoMatch[1]];
    if (iata) {
      return `${iata} ${icaoMatch[2]}`;
    }
  }

  const iataMatch = /^([A-Z]{2}|[A-Z]\d|\d[A-Z])(\d+[A-Z]?)$/.exec(cs);
  if (iataMatch && IATA_AIRLINE_MAP[iataMatch[1]]) {
    return `${iataMatch[1]} ${iataMatch[2]}`;
  }

  return null;
}

export function classifyFlight(rawCallsign: string, hex: string): FlightCategory {
  const cs = rawCallsign.trim().toUpperCase();
  const h = hex.trim().toUpperCase();
  if (h.startsWith("8A")) return "domestik";
  for (const prefix of DOMESTIC_PREFIXES) {
    if (cs.startsWith(prefix)) return "domestik";
  }
  const iataMatch = /^([A-Z0-9]{2})\d/.exec(cs);
  if (
    iataMatch &&
    ["GA", "JT", "ID", "QG", "QZ", "IU", "SJ", "IN", "IP", "IW", "8B", "IL"].includes(
      iataMatch[1]
    )
  ) {
    return "domestik";
  }
  return "internasional";
}

export function resolveAirlineName(
  rawCallsign: string,
  category: FlightCategory,
  registeredOwner?: string | null,
  routeAirlineName?: string | null
): string {
  const cleaned = rawCallsign.trim().toUpperCase();
  const prefix3 = cleaned.slice(0, 3);
  if (AIRLINE_MAP[prefix3]) return AIRLINE_MAP[prefix3];

  const iataMatch = /^([A-Z0-9]{2})\d/.exec(cleaned);
  if (iataMatch && IATA_AIRLINE_MAP[iataMatch[1]]) {
    return IATA_AIRLINE_MAP[iataMatch[1]];
  }

  if (routeAirlineName && routeAirlineName.trim().length > 1) {
    const norm = routeAirlineName.trim();
    if (/maswings/i.test(norm)) return "AirBorneo";
    return norm;
  }

  if (registeredOwner && registeredOwner.trim().length > 1) {
    const norm = registeredOwner.trim();
    if (/maswings/i.test(norm)) return "AirBorneo";
    return norm;
  }

  if (/^PK-?[A-Z]{3}$/.test(cleaned)) {
    return "Penerbangan Pribadi / Umum Indonesia";
  }
  if (isCivilRegistrationCallsign(cleaned)) {
    return "Jet Pribadi / Penerbangan Umum";
  }

  return category === "domestik"
    ? "Maskapai Domestik Indonesia"
    : "Penerbangan Internasional";
}

/**
 * Formats an exact aircraft model name from real metadata (adsbdb/hexdb/adsb.lol)
 * without fabricating a false default model when unknown.
 */
export function resolveAircraftModel(
  icaoCode: string | null | undefined,
  manufacturer?: string | null,
  rawModel?: string | null
): string {
  if (rawModel && rawModel.trim().length > 1) {
    let model = rawModel
      .trim()
      .replace(/\s+/g, " ")
      .replace(/^737NG\s+/i, "737-")
      .replace(/\b737MAX\b/gi, "737 MAX")
      .replace(/^(A3\d{2})\s+(\d)/i, "$1-$2")
      .replace(/^(B?7\d{2})\s+(\d)/i, "$1-$2")
      .replace(/\/W$/i, "");

    const mfg = (manufacturer ?? "").trim();
    if (mfg) {
      const mfgLower = mfg.toLowerCase();
      if (model.toLowerCase().startsWith(mfgLower)) {
        return model;
      }
      // Clean common verbose manufacturers
      const cleanMfg = mfg
        .replace(/\bIndustrie\b/gi, "")
        .replace(/\bCommercial Airplanes\b/gi, "")
        .replace(/\bAvions de Transport Regional\b/gi, "ATR")
        .trim();
      if (cleanMfg && !model.toLowerCase().startsWith(cleanMfg.toLowerCase())) {
        return `${cleanMfg} ${model}`;
      }
    }
    return model;
  }

  if (icaoCode) {
    const key = icaoCode.trim().toUpperCase();
    if (AIRCRAFT_TYPE_MAP[key]) return AIRCRAFT_TYPE_MAP[key];
    if (key.length >= 3) return key;
  }

  return "Tipe pesawat belum tercatat";
}

export function deriveStatusText(verticalRateFpm: number, altitudeFt: number): string {
  if (altitudeFt < 2500) return "On Schedule • Pendekatan";
  if (verticalRateFpm > 450) return "On Schedule • Menanjak";
  if (verticalRateFpm < -450) return "On Schedule • Menurun";
  return "On Schedule • En Route";
}
