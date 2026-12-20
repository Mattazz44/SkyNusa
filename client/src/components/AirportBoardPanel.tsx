import { useEffect, useState } from "react";
import type { AirportBoardResponse, FlightRecord, Region } from "../types/flight";
import { fetchAirportBoard } from "../utils/api";
import { formatNumber, ktsToKmh } from "../utils/geo";

interface AirportBoardPanelProps {
  iata: string | null;
  region: Region;
  onClose: () => void;
  onSelectFlight: (flight: FlightRecord) => void;
}

type BoardTab = "arrivals" | "departures" | "nearby";

export function AirportBoardPanel({
  iata,
  region,
  onClose,
  onSelectFlight
}: AirportBoardPanelProps) {
  const [board, setBoard] = useState<AirportBoardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<BoardTab>("nearby");

  useEffect(() => {
    if (!iata) {
      setBoard(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetchAirportBoard(iata, region, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setBoard(res);
        setLoading(false);
        if (res.arrivals.length > 0) setTab("arrivals");
        else if (res.departures.length > 0) setTab("departures");
        else setTab("nearby");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [iata, region]);

  if (!iata) return null;

  const entries =
    tab === "arrivals"
      ? board?.arrivals ?? []
      : tab === "departures"
        ? board?.departures ?? []
        : board?.nearby ?? [];

  return (
    <aside
      aria-label={`Papan bandara ${iata}`}
      className="sn-hud-glass sn-panel-in pointer-events-auto fixed inset-x-3 bottom-3 z-40 flex max-h-[calc(100dvh-134px)] flex-col overflow-hidden rounded-2xl lg:inset-x-auto lg:top-[130px] lg:bottom-auto lg:left-4 lg:max-h-[calc(100dvh-148px)] lg:w-[348px] xl:top-[138px] xl:left-5 xl:max-h-[calc(100dvh-158px)]"
    >
      <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h2 className="font-mono-tabular text-[20px] leading-none font-bold text-[var(--sn-text-primary)]">
              {board?.airport.iata ?? iata}
            </h2>
            {board && (
              <span className="font-mono-tabular text-[11px] text-[var(--sn-text-unit)]">
                {board.airport.icao} • {board.localTime}
              </span>
            )}
          </div>
          {board && (
            <p className="mt-1 truncate text-[12px] text-[var(--sn-text-muted)]">
              {board.airport.name}, {board.airport.city}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup papan bandara"
          className="sn-pressable sn-hover-surface flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--sn-text-muted)]"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-[var(--sn-border-hairline)] px-4 pb-2.5">
        {(
          [
            ["arrivals", "Tiba", board?.arrivals.length ?? 0],
            ["departures", "Berangkat", board?.departures.length ?? 0],
            ["nearby", "Sekitar 80km", board?.nearby.length ?? 0]
          ] as const
        ).map(([id, label, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={active}
              style={
                active
                  ? {
                      backgroundColor: "var(--sn-surface-active)",
                      color: "var(--sn-text-primary)"
                    }
                  : undefined
              }
              className={`sn-pressable flex min-h-[32px] flex-1 items-center justify-center gap-1 rounded-[8px] px-2 text-[11px] font-medium ${
                active ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
              }`}
            >
              <span>{label}</span>
              <span className="font-mono-tabular text-[10px] opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="sn-scroll flex-1 overflow-y-auto px-4 py-3">
        {loading ? (
          <p className="py-4 text-center text-[12px] text-[var(--sn-text-muted)]">
            Memuat trafik bandara…
          </p>
        ) : error ? (
          <p className="py-4 text-center text-[12px]" style={{ color: "var(--sn-status-alert)" }}>
            Gagal memuat papan bandara.
          </p>
        ) : entries.length === 0 ? (
          <p className="py-4 text-center text-[12px] leading-relaxed text-[var(--sn-text-muted)]">
            {tab === "nearby"
              ? "Tidak ada pesawat terdeteksi dalam radius 80 km dari bandara ini."
              : "Belum ada penerbangan dengan rute publik yang cocok saat ini. Cek tab Sekitar 80km untuk pesawat di dekat bandara."}
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-[var(--sn-border-hairline)]">
            {entries.map(({ flight, distanceKm }) => (
              <button
                key={flight.hex}
                type="button"
                onClick={() => onSelectFlight(flight)}
                className="sn-pressable sn-hover-surface flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[13px] font-semibold text-[var(--sn-text-primary)]">
                      {flight.flightNumber || flight.callsign}
                    </span>
                    <span className="truncate text-[11px] text-[var(--sn-text-muted)]">
                      {flight.airline}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[var(--sn-text-muted)]">
                    {flight.originIata && flight.destinationIata
                      ? `${flight.originIata} → ${flight.destinationIata}`
                      : flight.aircraftType}
                    {flight.registration ? ` • ${flight.registration}` : ""}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono-tabular text-[12px] font-semibold text-[var(--sn-text-secondary)]">
                    {distanceKm} km
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[var(--sn-text-unit)]">
                    {formatNumber(flight.altitudeFt)} FT •{" "}
                    {formatNumber(ktsToKmh(flight.groundSpeedKts))} km/j
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
