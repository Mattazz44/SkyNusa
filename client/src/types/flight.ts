export type FlightCategory = "domestik" | "internasional";

export type FlightKind = "komersial" | "kargo" | "privat";

export type FilterCategory = "all" | FlightCategory | "kargo" | "privat";

export type RadarMode = "live" | "riwayat";

export type Region = "id" | "sea";

export type ThemeMode = "dark" | "light";

export type DataSource = "adsb.lol" | "opensky" | "simulation";

export interface AirportInfo {
  iata: string;
  icao: string;
  name: string;
  city: string;
  lat: number;
  lon: number;
  utcOffset: number;
  tzLabel: string;
}

export interface FlightRecord {
  hex: string;
  callsign: string;
  rawCallsign: string;
  flightNumber: string | null;
  airline: string;
  registration: string | null;
  aircraftType: string;
  aircraftIcaoType: string | null;
  category: FlightCategory;
  flightKind: FlightKind;
  emitterCategory?: string | null;
  squawk?: string | null;
  lat: number;
  lon: number;
  altitudeFt: number;
  verticalRateFpm: number;
  groundSpeedKts: number;
  track: number;
  originIata: string | null;
  destinationIata: string | null;
  originCity: string | null;
  destinationCity: string | null;
  statusText: string;
  updatedAt: number;
}

export interface AirspaceSummary {
  total: number;
  domesticCount: number;
  internationalCount: number;
  cargoCount: number;
  privateCount: number;
  domesticPercent: number;
  internationalPercent: number;
  averageAltitudeFt: number;
  busiestCorridor: {
    route: string;
    count: number;
  };
}

export interface FlightsResponse {
  source: DataSource;
  mode: RadarMode;
  timestamp: number;
  cacheAgeMs: number;
  summary: AirspaceSummary;
  flights: FlightRecord[];
}

/** [hex, lat, lon, altitudeFt, groundSpeedKts, track, verticalRateFpm] */
export type HistoryTuple = [string, number, number, number, number, number, number];

export interface HistoryFrame {
  t: number;
  f: HistoryTuple[];
}

export interface HistoryResponse {
  region: Region;
  from: number;
  to: number;
  intervalMs: number;
  frames: HistoryFrame[];
  meta: Record<string, FlightRecord>;
}

export interface AltitudePoint {
  minutesAgo: number;
  label: string;
  altitudeFt: number;
  speedKts: number;
}

export interface TrackPoint {
  ts: number;
  lat: number;
  lon: number;
  altitudeFt: number;
  speedKts: number;
  track: number;
}

export interface AirportSummaryItem {
  airport: AirportInfo;
  arrivalsCount: number;
  departuresCount: number;
  nearbyCount: number;
}

export interface AirportBoardEntry {
  flight: FlightRecord;
  distanceKm: number;
}

export interface AirportBoardResponse {
  airport: AirportInfo;
  localTime: string;
  arrivals: AirportBoardEntry[];
  departures: AirportBoardEntry[];
  nearby: AirportBoardEntry[];
}

export interface SpotterLocation {
  lat: number;
  lon: number;
  accuracyM?: number;
}

export interface SpotterLogEntry {
  id: string;
  hex: string;
  registration: string | null;
  callsign: string;
  flightNumber: string | null;
  airline: string;
  aircraftType: string;
  route: string | null;
  altitudeFt: number;
  seenAt: number;
  lat: number;
  lon: number;
  note?: string;
}

export interface WatchRule {
  id: string;
  query: string;
  label: string;
}

export interface WatchPresets {
  privateJets: boolean;
  cargo: boolean;
  rareHeavy: boolean;
}

export interface WatchAlertItem {
  id: string;
  hex: string;
  title: string;
  subtitle: string;
  distanceKm: number | null;
  timestamp: number;
}

export interface AircraftPhoto {
  url: string;
  photographer: string;
  link: string;
  isRepresentative?: boolean;
}

export interface FlightRouteDetail {
  origin: AirportInfo;
  destination: AirportInfo;
  distanceKm: number;
  progressPercent: number;
  remainingKm: number;
  remainingMinutes: number;
  departureLocal: string;
  arrivalLocal: string;
}

export interface AircraftDetailResponse {
  hex: string;
  callsign: string;
  flightNumber: string | null;
  airline: string;
  registration: string | null;
  aircraftType: string;
  category: FlightCategory;
  flightKind: FlightKind;
  squawk?: string | null;
  statusText: string;
  photo: AircraftPhoto | null;
  route: FlightRouteDetail | null;
  altitudeHistory: AltitudePoint[];
  trackHistory?: TrackPoint[];
}
