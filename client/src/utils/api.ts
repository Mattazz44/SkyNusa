import type {
  AircraftDetailResponse,
  AirportBoardResponse,
  AirportSummaryItem,
  FlightsResponse,
  HistoryResponse,
  RadarMode,
  Region
} from "../types/flight";

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || "";
const API_BASE = RAW_BASE.replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 12_000;

async function fetchJson<T>(path: string, callerSignal?: AbortSignal): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = callerSignal
    ? typeof AbortSignal.any === "function"
      ? AbortSignal.any([callerSignal, timeoutSignal])
      : callerSignal
    : timeoutSignal;

  const response = await fetch(`${API_BASE}${path}`, {
    signal,
    headers: { Accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchHistory(
  region: Region,
  minutes: number,
  signal?: AbortSignal
): Promise<HistoryResponse> {
  return fetchJson<HistoryResponse>(
    `/api/history?region=${region}&minutes=${minutes}`,
    signal
  );
}

export function fetchFlights(
  mode: RadarMode,
  region: Region,
  signal?: AbortSignal
): Promise<FlightsResponse> {
  const params = new URLSearchParams();
  if (mode === "riwayat") {
    params.set("mode", "riwayat");
  }
  if (region === "sea") {
    params.set("region", "sea");
  }
  const query = params.toString();
  return fetchJson<FlightsResponse>(`/api/flights${query ? `?${query}` : ""}`, signal);
}

export async function fetchAirports(
  region: Region,
  signal?: AbortSignal
): Promise<AirportSummaryItem[]> {
  const data = await fetchJson<{ airports: AirportSummaryItem[] }>(
    `/api/airports?region=${region}`,
    signal
  );
  return data.airports;
}

export function fetchAirportBoard(
  iata: string,
  region: Region,
  signal?: AbortSignal
): Promise<AirportBoardResponse> {
  return fetchJson<AirportBoardResponse>(
    `/api/airport/${encodeURIComponent(iata)}?region=${region}`,
    signal
  );
}

export function fetchAircraftDetail(
  hex: string,
  callsign?: string,
  signal?: AbortSignal
): Promise<AircraftDetailResponse> {
  const params = new URLSearchParams();
  if (callsign) {
    params.set("callsign", callsign);
  }
  const query = params.toString();
  return fetchJson<AircraftDetailResponse>(
    `/api/aircraft/${encodeURIComponent(hex)}${query ? `?${query}` : ""}`,
    signal
  );
}
