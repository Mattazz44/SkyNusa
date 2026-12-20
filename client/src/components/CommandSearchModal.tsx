import { useEffect, useMemo, useRef, useState } from "react";
import type { FlightRecord } from "../types/flight";
import { formatNumber, ktsToKmh } from "../utils/geo";

interface CommandSearchModalProps {
  isOpen: boolean;
  flights: FlightRecord[];
  onSelect: (flight: FlightRecord) => void;
  onClose: () => void;
}

export function CommandSearchModal({
  isOpen,
  flights,
  onSelect,
  onClose
}: CommandSearchModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      // Desktop autofocus; avoid hijacking virtual keyboard aggressively unless opened intentionally
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return flights.slice(0, 12);
    }

    const terms = trimmed.split(/[\s\-→]+/).filter(Boolean);
    return flights
      .filter((flight) => {
        const kindKeywords =
          flight.flightKind === "kargo"
            ? "kargo cargo freighter"
            : flight.flightKind === "privat"
              ? "jet pribadi privat private bizjet charter"
              : "komersial";
        const haystack = [
          flight.flightNumber ?? "",
          flight.callsign,
          flight.rawCallsign,
          flight.airline,
          flight.aircraftType,
          flight.originIata ?? "",
          flight.destinationIata ?? "",
          flight.originCity ?? "",
          flight.destinationCity ?? "",
          flight.registration ?? "",
          flight.category,
          kindKeywords
        ]
          .join(" ")
          .toLowerCase();

        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, 16);
  }, [flights, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keyboard-initiated Command Palette opens/closes instantaneously (Emil Design Engineering)
  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length === 0 ? 0 : (prev + 1) % results.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
      );
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      onSelect(results[activeIndex]);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-16 backdrop-blur-sm md:pt-24"
      style={{ backgroundColor: "var(--sn-modal-scrim)" }}
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="skynusa-search-title"
        onClick={(e) => e.stopPropagation()}
        className="sn-hud-glass flex max-h-[74dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl"
      >
        <div className="border-b border-[var(--sn-border-hairline)] px-4 pt-3.5 pb-3">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              id="skynusa-search-title"
              htmlFor="skynusa-flight-search-input"
              className="text-[10px] font-semibold tracking-[0.07em] uppercase text-[var(--sn-text-muted)]"
            >
              Cari Penerbangan &amp; Estimasi Tiba
            </label>
            <button
              type="button"
              onClick={onClose}
              className="sn-pressable sn-hover-surface rounded-md px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--sn-text-muted)]"
            >
              Esc
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0 text-[var(--sn-text-muted)]"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              ref={inputRef}
              id="skynusa-flight-search-input"
              name="flight-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik GA 402, AirBorneo, Kargo, Jet, atau CGK DPS…"
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent py-1.5 text-[15px] text-[var(--sn-text-primary)] placeholder:text-[var(--sn-text-unit)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="sn-pressable sn-hover-surface rounded-md px-2 py-1 text-[11px] text-[var(--sn-text-muted)]"
              >
                Bersihkan
              </button>
            )}
          </div>
        </div>

        <div
          role="listbox"
          aria-label="Daftar penerbangan aktif"
          className="sn-scroll flex-1 overflow-y-auto py-1.5"
        >
          {results.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-[14px] font-medium text-[var(--sn-text-secondary)]">
                Tidak ada penerbangan yang cocok
              </p>
              <p className="mt-1 text-[12px] text-[var(--sn-text-muted)]">
                Coba kode penerbangan (GA 402, ID 6566), bandara (CGK, DPS, SUB), atau nama maskapai.
              </p>
            </div>
          ) : (
            results.map((flight, index) => {
              const selected = index === activeIndex;
              const isDomestic = flight.category === "domestik";
              const dotColor =
                flight.flightKind === "kargo"
                  ? "var(--sn-accent-cargo)"
                  : flight.flightKind === "privat"
                    ? "var(--sn-accent-private)"
                    : isDomestic
                      ? "var(--sn-accent-domestic)"
                      : "var(--sn-accent-intl)";
              const routeText =
                flight.originIata && flight.destinationIata
                  ? `${flight.originIata} → ${flight.destinationIata}`
                  : "Rute belum tersedia";
              return (
                <button
                  key={flight.hex}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onSelect(flight);
                    onClose();
                  }}
                  style={
                    selected
                      ? { backgroundColor: "var(--sn-surface-hover)" }
                      : undefined
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-[14px] font-semibold text-[var(--sn-text-primary)]">
                          {flight.flightNumber || flight.callsign}
                        </span>
                        {flight.flightNumber && flight.flightNumber !== flight.callsign && (
                          <span className="font-mono-tabular text-[11px] text-[var(--sn-text-unit)]">
                            {flight.callsign}
                          </span>
                        )}
                        {flight.flightKind !== "komersial" && (
                          <span
                            style={{
                              backgroundColor:
                                flight.flightKind === "kargo"
                                  ? "var(--sn-accent-cargo-soft)"
                                  : "var(--sn-accent-private-soft)",
                              color:
                                flight.flightKind === "kargo"
                                  ? "var(--sn-accent-cargo)"
                                  : "var(--sn-accent-private)"
                            }}
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                          >
                            {flight.flightKind === "kargo" ? "Kargo" : "Privat"}
                          </span>
                        )}
                        <span className="truncate text-[12px] text-[var(--sn-text-muted)]">
                          {flight.airline}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--sn-text-muted)]">
                        {flight.aircraftType}
                        {flight.registration ? ` • ${flight.registration}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-mono-tabular text-[12px] font-semibold text-[var(--sn-text-secondary)]">
                      {routeText}
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[11px] text-[var(--sn-text-unit)]">
                      {formatNumber(ktsToKmh(flight.groundSpeedKts))} km/j •{" "}
                      {formatNumber(flight.altitudeFt)} FT
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
