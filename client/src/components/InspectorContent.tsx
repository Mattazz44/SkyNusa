import { useEffect, useState } from "react";
import type {
  AircraftDetailResponse,
  FlightKind,
  FlightRecord,
  Region,
  ThemeMode
} from "../types/flight";
import {
  deriveFlightPhase,
  feetToKm,
  formatNumber,
  formatRemainingDuration,
  formatVerticalRate,
  headingToCompass,
  ktsToKmh
} from "../utils/geo";
import { AltitudeSparkline } from "./AltitudeSparkline";

interface InspectorContentProps {
  flight: FlightRecord | null;
  detail: AircraftDetailResponse | null;
  detailLoading: boolean;
  isInitialLoading: boolean;
  hasConnectionError: boolean;
  followMode: boolean;
  theme: ThemeMode;
  region?: Region;
  sightingCount?: number;
  isWatching?: boolean;
  compactPhoto?: boolean;
  onRetryConnection: () => void;
  onToggleFollow: () => void;
  onCloseSelection?: () => void;
  onLogSighting?: () => void;
  onToggleWatch?: () => void;
}

function AircraftSilhouetteFallback({
  category,
  flightKind
}: {
  category: "domestik" | "internasional";
  flightKind: FlightKind;
}) {
  const accent =
    flightKind === "kargo"
      ? "#10B981"
      : flightKind === "privat"
        ? "#A78BFA"
        : category === "domestik"
          ? "#F59E0B"
          : "#38BDF8";
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0E1420]"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 52% 44%, ${accent}20 0%, rgba(11, 15, 23, 0.94) 72%)`
        }}
      />
      <svg
        width="148"
        height="72"
        viewBox="0 0 180 86"
        fill="none"
        className="relative opacity-85"
      >
        <path
          d="M158 43C158 45.8 148 48 134 48H48L24 56H16L27 45H19L12 33H20L32 41H78L58 14H71L103 41H136C149 41 158 41.8 158 43Z"
          fill="#1E293B"
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M66 48L54 66H64L87 48H66Z"
          fill="#1E293B"
          stroke={accent}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}

export function InspectorContent({
  flight,
  detail,
  detailLoading,
  isInitialLoading,
  hasConnectionError,
  followMode,
  theme,
  region = "id",
  sightingCount = 0,
  isWatching = false,
  compactPhoto = false,
  onRetryConnection,
  onToggleFollow,
  onCloseSelection,
  onLogSighting,
  onToggleWatch
}: InspectorContentProps) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [justLogged, setJustLogged] = useState(false);

  const rawPhotoUrl = detail?.photo?.url ?? null;
  const photoUrl =
    rawPhotoUrl && rawPhotoUrl.startsWith("https://") ? rawPhotoUrl : null;
  useEffect(() => {
    setPhotoFailed(false);
    setPhotoLoaded(false);
  }, [photoUrl, flight?.hex]);

  useEffect(() => {
    setCopied(false);
    setJustLogged(false);
  }, [flight?.hex]);

  // 1. Error State
  if (hasConnectionError && !flight) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{
            backgroundColor: "var(--sn-status-alert-soft)",
            color: "var(--sn-status-alert)"
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 2 22 22" />
            <path d="M8.5 16.7a5 5 0 0 1 7 0" />
            <path d="M5 13a10 10 0 0 1 5.17-2.69" />
            <path d="M19 13a10 10 0 0 0-2.16-1.69" />
            <path d="M12 20h.01" />
          </svg>
        </div>
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--sn-text-primary)]">
            Koneksi Radar Terputus
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--sn-text-muted)]">
            Tidak dapat menerima telemetri penerbangan dari server. Periksa jaringan lalu muat ulang.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetryConnection}
          style={{
            backgroundColor: "var(--sn-status-alert-soft)",
            borderColor: "var(--sn-status-alert)",
            color: "var(--sn-text-primary)"
          }}
          className="sn-pressable mt-1 inline-flex min-h-[40px] items-center gap-2 rounded-[10px] border px-4 py-2 text-[13px] font-medium"
        >
          Muat Ulang Data
        </button>
      </div>
    );
  }

  // 2. Loading State
  if (isInitialLoading && !flight) {
    return (
      <div className="flex flex-col gap-3 p-6" role="status" aria-live="polite">
        <div className="flex items-center gap-2.5">
          <span
            className="sn-live-dot h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--sn-accent-domestic)" }}
            aria-hidden="true"
          />
          <h2 className="text-[15px] font-semibold text-[var(--sn-text-primary)]">
            Memuat Data Penerbangan…
          </h2>
        </div>
        <p className="text-[13px] text-[var(--sn-text-muted)]">
          Menyinkronkan posisi radar ADS-B dan estimasi tiba di wilayah udara Indonesia.
        </p>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--sn-border-hairline)]">
          <div
            className="h-full w-1/2 animate-pulse rounded-full"
            style={{ backgroundColor: "var(--sn-accent-domestic)" }}
          />
        </div>
      </div>
    );
  }

  // 3. Empty State
  if (!flight) {
    return (
      <div className="flex flex-col items-start gap-2.5 p-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z" />
          </svg>
        </div>
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--sn-text-primary)]">
            Pilih Pesawat di Peta
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--sn-text-muted)]">
            Klik pesawat mana saja atau gunakan kolom Search untuk melihat estimasi waktu tiba, rute, dan kecepatan secara langsung.
          </p>
        </div>
      </div>
    );
  }

  // 4. Active Aircraft Inspector (Passenger-First ETA Hero + Zero Nested Cards)
  const matchedDetail =
    detail && detail.hex.toUpperCase() === flight.hex.toUpperCase() ? detail : null;
  const isDomestic = flight.category === "domestik";
  const displayFlightKind = matchedDetail?.flightKind ?? flight.flightKind;
  const accentCssVar =
    displayFlightKind === "kargo"
      ? "var(--sn-accent-cargo)"
      : displayFlightKind === "privat"
        ? "var(--sn-accent-private)"
        : isDomestic
          ? "var(--sn-accent-domestic)"
          : "var(--sn-accent-intl)";
  const accentSoftVar =
    displayFlightKind === "kargo"
      ? "var(--sn-accent-cargo-soft)"
      : displayFlightKind === "privat"
        ? "var(--sn-accent-private-soft)"
        : isDomestic
          ? "var(--sn-accent-domestic-soft)"
          : "var(--sn-accent-intl-soft)";
  const accentRingVar =
    displayFlightKind === "kargo"
      ? "var(--sn-accent-cargo-ring)"
      : displayFlightKind === "privat"
        ? "var(--sn-accent-private-ring)"
        : isDomestic
          ? "var(--sn-accent-domestic-ring)"
          : "var(--sn-accent-intl-ring)";
  const rawModel = matchedDetail?.aircraftType ?? flight.aircraftType;
  const aircraftModel =
    rawModel === "Tipe pesawat belum tercatat" && detailLoading
      ? "Memuat tipe pesawat…"
      : rawModel;
  const displayAirline = matchedDetail?.airline ?? flight.airline;
  const displayRegistration = matchedDetail?.registration ?? flight.registration;
  const displayFlightNumber = matchedDetail?.flightNumber ?? flight.flightNumber;
  const primaryTitle = displayFlightNumber || flight.callsign;
  const secondaryCallsign =
    displayFlightNumber && displayFlightNumber !== flight.callsign
      ? flight.callsign
      : null;

  const route = matchedDetail?.route ?? null;
  const verticalRate = formatVerticalRate(flight.verticalRateFpm);
  const phase = deriveFlightPhase(flight.verticalRateFpm, flight.altitudeFt);
  const compass = headingToCompass(flight.track);
  const kmh = ktsToKmh(flight.groundSpeedKts);
  const altKm = feetToKm(flight.altitudeFt);
  const showRealPhoto = Boolean(photoUrl && !photoFailed);
  const photoHeightClass = compactPhoto ? "h-[146px]" : "h-[182px]";

  // Parse ETA time and timezone label cleanly (e.g. "14:45 WITA" -> ["14:45", "WITA"])
  const etaParts = route ? route.arrivalLocal.split(" ") : [];
  const etaClock = etaParts[0] || "";
  const etaTz = etaParts.slice(1).join(" ");

  const handleCopySummary = async () => {
    const shareUrl = `${window.location.origin}/?hex=${encodeURIComponent(flight.hex)}&region=${region}`;
    const routeLine = route
      ? `${route.origin.iata} (${route.origin.city}) → ${route.destination.iata} (${route.destination.city}) • Estimasi tiba ${route.arrivalLocal} (${formatRemainingDuration(route.remainingMinutes)})`
      : "Rute tidak dipublikasikan";
    const summary = `${primaryTitle} (${displayAirline}${displayRegistration ? ` • ${displayRegistration}` : ""}) | ${routeLine} | ${formatNumber(kmh)} km/j • ${formatNumber(flight.altitudeFt)} FT (${altKm} km) | ${shareUrl}`;

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const displaySquawk = matchedDetail?.squawk ?? flight.squawk ?? null;
  const planespottersUrl = `https://www.planespotters.net/hex/${encodeURIComponent(flight.hex.toLowerCase())}`;
  const jetPhotosUrl = displayRegistration
    ? `https://www.jetphotos.com/registration/${encodeURIComponent(displayRegistration)}`
    : `https://www.jetphotos.com/photo/keyword/${encodeURIComponent(flight.hex)}`;
  const homeBadgeLabel = isDomestic
    ? region === "sea"
      ? "Indonesia"
      : "Domestik"
    : "Internasional";

  return (
    <div className="flex flex-col">
      {/* Top Edge-to-Edge Aircraft Photo Slot (always crisp dark scrim so white badge/credit pass AA in both themes) */}
      <div className={`relative w-full shrink-0 overflow-hidden bg-[#0B0F17] ${photoHeightClass}`}>
        {showRealPhoto && photoUrl ? (
          <img
            key={photoUrl}
            src={photoUrl}
            alt={`${displayAirline} ${aircraftModel} (${primaryTitle})`}
            width={360}
            height={compactPhoto ? 146 : 182}
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onLoad={() => setPhotoLoaded(true)}
            onError={() => setPhotoFailed(true)}
            className={`sn-photo-fade h-full w-full object-cover object-center ${
              photoLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : (
          <AircraftSilhouetteFallback
            category={flight.category}
            flightKind={displayFlightKind}
          />
        )}

        {/* Scrim tailored cleanly per theme: smooth fade in dark, crisp photographic lower scrim in light */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              theme === "dark"
                ? "linear-gradient(180deg, rgba(6, 8, 12, 0.28) 0%, rgba(11, 15, 23, 0.14) 40%, rgba(11, 15, 23, 0.88) 84%, #0B0F17 100%)"
                : "linear-gradient(180deg, rgba(15, 23, 42, 0.22) 0%, rgba(15, 23, 42, 0.06) 44%, rgba(11, 15, 23, 0.72) 100%)"
          }}
          aria-hidden="true"
        />

        {onCloseSelection && (
          <button
            type="button"
            onClick={onCloseSelection}
            aria-label="Tutup panel pesawat terpilih"
            className="sn-pressable absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.16] bg-[#0B0F17]/78 text-[#F8FAFC] backdrop-blur-md hover:bg-[#0B0F17]"
          >
            <svg
              width="16"
              height="16"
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
        )}

        <div className="absolute inset-x-5 bottom-3 flex items-end justify-between gap-2">
          <span className="rounded-md border border-white/[0.16] bg-[#0B0F17]/82 px-2 py-0.5 text-[11px] font-medium text-[#F8FAFC] backdrop-blur-md">
            {aircraftModel}
          </span>
          <span
            className="truncate text-[10px] text-[#CBD5E1]"
            title={
              showRealPhoto && detail?.photo?.isRepresentative
                ? `Foto contoh armada lain${detail.photo.photographer ? ` (${detail.photo.photographer})` : ""} — foto registrasi ini belum tersedia di Planespotters`
                : undefined
            }
          >
            {showRealPhoto && detail?.photo?.isRepresentative
              ? "Foto contoh maskapai"
              : showRealPhoto && detail?.photo?.photographer
                ? `Photo: ${detail.photo.photographer}`
                : detailLoading
                  ? "Memuat foto…"
                  : "Foto belum tersedia"}
          </span>
        </div>
      </div>

      {/* Main Frameless Open Telemetry Body (subtle cross-slide when switching aircraft) */}
      <div key={flight.hex} className="sn-content-swap flex flex-col px-5 pt-3.5 pb-5">
        {/* Flight Identity + Category + Tactile Follow & Copy Actions */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-mono-tabular truncate text-[23px] leading-tight font-bold tracking-[-0.025em] text-[var(--sn-text-primary)]">
                {primaryTitle}
              </h2>
              {secondaryCallsign && (
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--sn-text-muted)]">
                  {secondaryCallsign}
                </span>
              )}
              <span
                style={{
                  backgroundColor: isDomestic
                    ? "var(--sn-accent-domestic-soft)"
                    : "var(--sn-accent-intl-soft)",
                  color: isDomestic
                    ? "var(--sn-accent-domestic)"
                    : "var(--sn-accent-intl)"
                }}
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
              >
                {homeBadgeLabel}
              </span>
              {displayFlightKind !== "komersial" && (
                <span
                  style={{
                    backgroundColor: accentSoftVar,
                    color: accentCssVar
                  }}
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                >
                  {displayFlightKind === "kargo" ? "Kargo" : "Jet Pribadi"}
                </span>
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[13px] font-medium text-[var(--sn-text-muted)]">
              <span className="truncate">{displayAirline}</span>
              {displayRegistration && (
                <span className="font-mono-tabular shrink-0 whitespace-nowrap text-[var(--sn-text-secondary)]">
                  • {displayRegistration}
                </span>
              )}
            </p>
          </div>

          <div className="mt-0.5 flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFollow}
              aria-pressed={followMode}
              title={followMode ? "Berhenti mengikuti pesawat di peta" : "Ikuti pergerakan pesawat di peta"}
              style={
                followMode
                  ? {
                      backgroundColor: accentSoftVar,
                      borderColor: accentRingVar,
                      color: accentCssVar
                    }
                  : undefined
              }
              className={`sn-pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-[11px] font-medium ${
                followMode
                  ? ""
                  : "sn-hover-surface border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
              }`}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v4" />
                <path d="M12 18v4" />
                <path d="M2 12h4" />
                <path d="M18 12h4" />
              </svg>
              <span>{followMode ? "Diikuti" : "Ikuti"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              aria-label="Salin ringkasan penerbangan untuk dibagikan"
              title="Salin info penerbangan & estimasi tiba"
              style={
                copied
                  ? {
                      borderColor: "var(--sn-status-climb)",
                      color: "var(--sn-status-climb)"
                    }
                  : undefined
              }
              className={`sn-pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-[11px] font-medium ${
                copied
                  ? "bg-[var(--sn-surface-subtle)]"
                  : "sn-hover-surface border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
              }`}
            >
              <span className="sn-icon-swap" aria-hidden="true">
                <svg
                  data-active={copied ? "false" : "true"}
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
                <svg
                  data-active={copied ? "true" : "false"}
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>{copied ? "Tersalin" : "Salin"}</span>
            </button>
          </div>
        </div>
        <span className="sr-only" aria-live="polite">
          {copied ? "Ringkasan penerbangan berhasil disalin." : ""}
        </span>

        <div className="sn-hairline my-3.5" aria-hidden="true" />

        {/* Passenger & Family Hero Arrival ETA + Route Progress */}
        {route ? (
          <section aria-label="Estimasi tiba dan rute penerbangan">
            {/* Hero Arrival Strip */}
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold tracking-[0.07em] uppercase text-[var(--sn-text-muted)]">
                  Estimasi Tiba
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="font-mono-tabular text-[24px] leading-none font-bold tracking-[-0.025em] text-[var(--sn-text-primary)]">
                    {etaClock}
                  </span>
                  {etaTz && (
                    <span className="font-mono-tabular text-[11px] font-medium text-[var(--sn-text-unit)]">
                      {etaTz}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                <div
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold"
                  style={{ color: "var(--sn-status-climb)" }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "var(--sn-status-climb)" }}
                    aria-hidden="true"
                  />
                  <span>Tepat Waktu</span>
                </div>
                <div
                  className="font-mono-tabular mt-0.5 text-[11px] font-medium"
                  style={{ color: accentCssVar }}
                >
                  {formatRemainingDuration(route.remainingMinutes)} • {route.progressPercent}%
                </div>
              </div>
            </div>

            {/* Origin -> Live Progress Track -> Destination */}
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono-tabular text-[20px] leading-none font-bold tracking-[-0.02em] text-[var(--sn-text-primary)]">
                  {route.origin.iata}
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--sn-text-muted)]">
                  {route.origin.city}
                </div>
              </div>

              <div className="flex flex-1 flex-col items-center px-2 pb-0.5">
                <div className="relative h-[3px] w-full rounded-full bg-[var(--sn-border-control)]">
                  <div
                    className="h-full rounded-full transition-[width] duration-700"
                    style={{
                      width: `${route.progressPercent}%`,
                      backgroundColor: accentCssVar
                    }}
                  />
                  <span
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700"
                    style={{ left: `${route.progressPercent}%`, color: accentCssVar }}
                    aria-hidden="true"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <path
                        d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z"
                        transform="rotate(90 12 12)"
                      />
                    </svg>
                  </span>
                </div>
                <span className="font-mono-tabular mt-1.5 text-[10px] text-[var(--sn-text-unit)]">
                  {formatNumber(route.distanceKm)} km
                </span>
              </div>

              <div className="min-w-0 text-right">
                <div className="font-mono-tabular text-[20px] leading-none font-bold tracking-[-0.02em] text-[var(--sn-text-primary)]">
                  {route.destination.iata}
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--sn-text-muted)]">
                  {route.destination.city}
                </div>
              </div>
            </div>

            <div className="font-mono-tabular mt-2.5 flex items-center justify-between text-[11px] text-[var(--sn-text-muted)]">
              <span>Berangkat {route.departureLocal}</span>
              <span>Sisa {formatNumber(route.remainingKm)} km</span>
            </div>
          </section>
        ) : (
          <section
            aria-label="Rute penerbangan"
            className="flex items-center justify-between gap-2 text-[12px]"
          >
            <span className="text-[var(--sn-text-muted)]">Rute &amp; Estimasi Tiba</span>
            <span className="font-mono-tabular text-right text-[var(--sn-text-secondary)]">
              {flight.originIata && flight.destinationIata
                ? `${flight.originIata} → ${flight.destinationIata}`
                : detailLoading
                  ? "Memeriksa rute…"
                  : "Rute tidak dipublikasikan"}
            </span>
          </section>
        )}

        <div className="sn-hairline my-3.5" aria-hidden="true" />

        {/* Passenger-First Open 2x2 Telemetry Grid (Speed in km/j first, Altitude with km conversion) */}
        <section aria-label="Metrik telemetri langsung">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-medium text-[var(--sn-text-muted)]">Kecepatan</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono-tabular text-[20px] leading-none font-bold tracking-[-0.02em] text-[var(--sn-text-primary)]">
                  {formatNumber(kmh)}
                </span>
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--sn-text-unit)]">
                  km/j
                </span>
              </div>
              <div className="font-mono-tabular mt-1 text-[11px] text-[var(--sn-text-muted)]">
                {formatNumber(flight.groundSpeedKts)} KTS
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--sn-text-muted)]">Ketinggian</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono-tabular text-[20px] leading-none font-bold tracking-[-0.02em] text-[var(--sn-text-primary)]">
                  {formatNumber(flight.altitudeFt)}
                </span>
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--sn-text-unit)]">
                  FT
                </span>
              </div>
              <div
                className="font-mono-tabular mt-1 flex items-center gap-1 text-[11px] font-medium"
                style={{
                  color:
                    verticalRate.direction === "climb"
                      ? "var(--sn-status-climb)"
                      : verticalRate.direction === "descent"
                        ? "var(--sn-status-alert)"
                        : "var(--sn-text-muted)"
                }}
              >
                <span>{altKm} km</span>
                <span aria-hidden="true">•</span>
                <span className="truncate">
                  {verticalRate.direction === "climb"
                    ? `↗ ${verticalRate.label.replace(" ft/mnt", " ft/m")}`
                    : verticalRate.direction === "descent"
                      ? `↘ ${verticalRate.label.replace(" ft/mnt", " ft/m")}`
                      : "Stabil"}
                </span>
              </div>
            </div>
          </div>

          <div className="sn-hairline my-3.5" aria-hidden="true" />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-medium text-[var(--sn-text-muted)]">
                Arah Terbang
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-[20px] leading-none font-bold tracking-[-0.02em] text-[var(--sn-text-primary)]">
                  {Math.round(flight.track)}°
                </span>
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--sn-text-unit)]">
                  {compass}
                </span>
              </div>
              <div className="mt-1 truncate text-[11px] text-[var(--sn-text-muted)]">
                {route ? `Menuju ${route.destination.city}` : `Haluan ${compass}`}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--sn-text-muted)]">
                Fase Terbang
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--sn-status-climb)" }}
                  aria-hidden="true"
                />
                <span className="truncate text-[17px] leading-none font-bold text-[var(--sn-text-primary)]">
                  {phase.title}
                </span>
              </div>
              <div className="mt-1.5 truncate text-[11px] text-[var(--sn-text-muted)]">
                {phase.detail}
              </div>
            </div>
          </div>
        </section>

        <div className="sn-hairline my-3.5" aria-hidden="true" />

        {/* Interactive 15-Minute Altitude Profile Sparkline */}
        <AltitudeSparkline
          points={detail?.altitudeHistory ?? []}
          category={flight.category}
          flightKind={displayFlightKind}
          theme={theme}
        />

        <div className="sn-hairline my-3.5" aria-hidden="true" />

        {/* Spotter Actions: Logbook & Watchlist */}
        {(onLogSighting || onToggleWatch) && (
          <div className="mb-3 flex items-center gap-2">
            {onLogSighting && (
              <button
                type="button"
                onClick={() => {
                  onLogSighting();
                  setJustLogged(true);
                  window.setTimeout(() => setJustLogged(false), 1800);
                }}
                style={
                  justLogged || sightingCount > 0
                    ? {
                        backgroundColor: "var(--sn-surface-active)",
                        borderColor: "var(--sn-status-climb)",
                        color: "var(--sn-status-climb)"
                      }
                    : undefined
                }
                className="sn-pressable sn-hover-surface flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--sn-text-secondary)]"
              >
                <span>
                  {justLogged
                    ? "Tercatat"
                    : sightingCount > 0
                      ? `Catat lagi (${sightingCount}×)`
                      : "Catat Penampakan"}
                </span>
              </button>
            )}

            {onToggleWatch && (
              <button
                type="button"
                onClick={onToggleWatch}
                aria-pressed={isWatching}
                style={
                  isWatching
                    ? {
                        backgroundColor: "var(--sn-accent-domestic-soft)",
                        borderColor: "var(--sn-accent-domestic-ring)",
                        color: "var(--sn-accent-domestic)"
                      }
                    : undefined
                }
                className="sn-pressable sn-hover-surface flex min-h-[36px] items-center justify-center gap-1.5 rounded-[9px] border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-3 text-[12px] font-medium text-[var(--sn-text-secondary)]"
              >
                <span>{isWatching ? "Dipantau" : "Pantau"}</span>
              </button>
            )}
          </div>
        )}

        {/* Spotter Metadata & Direct Database Links */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--sn-text-muted)]">
          <div className="font-mono-tabular flex items-center gap-2">
            <span>HEX {flight.hex.toUpperCase()}</span>
            {displaySquawk && (
              <>
                <span aria-hidden="true">•</span>
                <span>SQK {displaySquawk}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <a
              href={planespottersUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--sn-text-secondary)] hover:text-[var(--sn-text-primary)] hover:underline"
            >
              Planespotters ↗
            </a>
            <a
              href={jetPhotosUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--sn-text-secondary)] hover:text-[var(--sn-text-primary)] hover:underline"
            >
              JetPhotos ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
