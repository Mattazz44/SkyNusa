import { useEffect, useRef, useState } from "react";
import type {
  AircraftDetailResponse,
  FlightRecord,
  Region,
  ThemeMode
} from "../types/flight";
import { formatRemainingDuration } from "../utils/geo";
import { InspectorContent } from "./InspectorContent";

type SheetSnap = "peek" | "half" | "expanded";

interface MobileBottomSheetProps {
  flight: FlightRecord | null;
  detail: AircraftDetailResponse | null;
  detailLoading: boolean;
  isInitialLoading: boolean;
  hasConnectionError: boolean;
  followMode: boolean;
  theme: ThemeMode;
  region: Region;
  sightingCount: number;
  isWatching: boolean;
  onRetryConnection: () => void;
  onToggleFollow: () => void;
  onCloseSelection: () => void;
  onLogSighting: () => void;
  onToggleWatch: () => void;
}

export function MobileBottomSheet({
  flight,
  detail,
  detailLoading,
  isInitialLoading,
  hasConnectionError,
  followMode,
  theme,
  region,
  sightingCount,
  isWatching,
  onRetryConnection,
  onToggleFollow,
  onCloseSelection,
  onLogSighting,
  onToggleWatch
}: MobileBottomSheetProps) {
  const [snap, setSnap] = useState<SheetSnap>("half");
  const [dragDeltaY, setDragDeltaY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (flight) {
      setSnap("half");
    }
  }, [flight?.hex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    setDragDeltaY(Math.max(-180, Math.min(220, delta)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    setDragDeltaY(0);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (delta < -48) {
      setSnap((prev) => (prev === "peek" ? "half" : "expanded"));
    } else if (delta > 48) {
      setSnap((prev) => (prev === "expanded" ? "half" : "peek"));
    }
  };

  const cycleSnap = () => {
    setSnap((prev) =>
      prev === "peek" ? "half" : prev === "half" ? "expanded" : "peek"
    );
  };

  if (!flight) {
    return (
      <section
        aria-label="Status panel pesawat"
        className="sn-hud-glass pointer-events-auto fixed inset-x-3 bottom-3 z-20 rounded-2xl lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <InspectorContent
          flight={null}
          detail={null}
          detailLoading={false}
          isInitialLoading={isInitialLoading}
          hasConnectionError={hasConnectionError}
          followMode={false}
          theme={theme}
          compactPhoto
          onRetryConnection={onRetryConnection}
          onToggleFollow={onToggleFollow}
        />
      </section>
    );
  }

  const isExpanded = snap === "expanded";
  const heightClass =
    snap === "peek"
      ? "h-[118px] rounded-t-[22px] z-20"
      : snap === "half"
        ? "h-[52dvh] rounded-t-[22px] z-20"
        : "h-dvh rounded-none z-40";

  const routeShort = detail?.route
    ? `${detail.route.origin.iata} → ${detail.route.destination.iata} • Tiba ${detail.route.arrivalLocal}`
    : flight.originIata && flight.destinationIata
      ? `${flight.originIata} → ${flight.destinationIata}`
      : flight.airline;

  const etaSummary = detail?.route
    ? formatRemainingDuration(detail.route.remainingMinutes)
    : null;

  const peekAccent =
    flight.flightKind === "kargo"
      ? "var(--sn-accent-cargo)"
      : flight.flightKind === "privat"
        ? "var(--sn-accent-private)"
        : flight.category === "domestik"
          ? "var(--sn-accent-domestic)"
          : "var(--sn-accent-intl)";

  return (
    <section
      aria-label="Detail telemetri pesawat terpilih"
      className={`sn-hud-glass pointer-events-auto fixed inset-x-0 bottom-0 flex flex-col overflow-hidden transition-[height,border-radius] duration-300 lg:hidden ${heightClass}`}
      style={{
        transitionTimingFunction: "var(--sn-ease-drawer)",
        backgroundColor: isExpanded ? "var(--sn-surface-hud-solid)" : undefined,
        paddingTop: isExpanded ? "env(safe-area-inset-top)" : undefined,
        paddingBottom: "env(safe-area-inset-bottom)",
        transform:
          dragDeltaY !== 0
            ? `translateY(${Math.max(0, dragDeltaY * 0.35)}px)`
            : undefined
      }}
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex shrink-0 cursor-grab touch-none flex-col items-center border-b border-[var(--sn-border-hairline)] bg-[var(--sn-surface-hud-solid)] px-4 pt-2.5 pb-2 select-none active:cursor-grabbing"
      >
        <button
          type="button"
          onClick={cycleSnap}
          aria-label={
            snap === "expanded"
              ? "Perkecil panel telemetri"
              : "Perbesar panel telemetri"
          }
          className="flex min-h-[24px] w-full items-center justify-center"
        >
          <span className="h-1 w-10 rounded-full bg-[var(--sn-border-control)]" />
        </button>

        {snap === "peek" && (
          <div className="mt-1 flex w-full items-center justify-between gap-2 pb-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: peekAccent }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-tabular truncate text-[16px] font-bold text-[var(--sn-text-primary)]">
                    {detail?.flightNumber || flight.flightNumber || flight.callsign}
                  </span>
                  {etaSummary && (
                    <span
                      className="font-mono-tabular shrink-0 text-[11px] font-medium"
                      style={{ color: peekAccent }}
                    >
                      {etaSummary}
                    </span>
                  )}
                </div>
                <div className="font-mono-tabular truncate text-[11px] text-[var(--sn-text-muted)]">
                  {routeShort}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSnap("half")}
                className="sn-pressable min-h-[44px] rounded-[10px] border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-3 text-[12px] font-medium text-[var(--sn-text-primary)]"
              >
                Detail
              </button>
              <button
                type="button"
                onClick={onCloseSelection}
                aria-label="Tutup pilihan pesawat"
                className="sn-pressable sn-hover-surface flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--sn-text-muted)]"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {snap !== "peek" && (
        <div className="sn-scroll flex-1 overflow-x-hidden overflow-y-auto">
          <InspectorContent
            flight={flight}
            detail={detail}
            detailLoading={detailLoading}
            isInitialLoading={isInitialLoading}
            hasConnectionError={hasConnectionError}
            followMode={followMode}
            theme={theme}
            region={region}
            sightingCount={sightingCount}
            isWatching={isWatching}
            compactPhoto
            onRetryConnection={onRetryConnection}
            onToggleFollow={onToggleFollow}
            onCloseSelection={onCloseSelection}
            onLogSighting={onLogSighting}
            onToggleWatch={onToggleWatch}
          />
        </div>
      )}
    </section>
  );
}
