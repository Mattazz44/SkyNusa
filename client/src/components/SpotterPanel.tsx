import { useMemo, useState } from "react";
import type {
  FlightRecord,
  SpotterLocation,
  SpotterLogEntry,
  WatchPresets,
  WatchRule
} from "../types/flight";
import { formatNumber, ktsToKmh } from "../utils/geo";
import {
  bearingDeg,
  bearingToCompassId,
  elevationAngleDeg,
  estimateClosestApproach,
  formatEtaShort,
  haversineKm
} from "../utils/spotter";

export type SpotterTab = "nearby" | "logbook" | "watch";

interface SpotterPanelProps {
  isOpen: boolean;
  tab: SpotterTab;
  flights: FlightRecord[];
  location: SpotterLocation | null;
  locLoading: boolean;
  locError: string | null;
  logbook: SpotterLogEntry[];
  rules: WatchRule[];
  presets: WatchPresets;
  radiusKm: number;
  notifPermission: NotificationPermission | "unsupported";
  onTabChange: (tab: SpotterTab) => void;
  onClose: () => void;
  onSelectFlight: (flight: FlightRecord) => void;
  onRequestLocation: () => void;
  onClearLocation: () => void;
  onRemoveSighting: (id: string) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onAddRule: (query: string) => void;
  onRemoveRule: (id: string) => void;
  onTogglePreset: (key: keyof WatchPresets) => void;
  onSetRadiusKm: (km: number) => void;
  onRequestNotifPermission: () => void;
}

const NEARBY_RADII = [25, 50, 100, 250] as const;
const ALERT_RADII = [50, 100, 150] as const;

export function SpotterPanel({
  isOpen,
  tab,
  flights,
  location,
  locLoading,
  locError,
  logbook,
  rules,
  presets,
  radiusKm,
  notifPermission,
  onTabChange,
  onClose,
  onSelectFlight,
  onRequestLocation,
  onClearLocation,
  onRemoveSighting,
  onExportCsv,
  onExportJson,
  onAddRule,
  onRemoveRule,
  onTogglePreset,
  onSetRadiusKm,
  onRequestNotifPermission
}: SpotterPanelProps) {
  const [nearbyRadius, setNearbyRadius] = useState<number>(100);
  const [ruleInput, setRuleInput] = useState("");

  const nearbyFlights = useMemo(() => {
    if (!location) return [];
    return flights
      .map((flight) => {
        const distKm = haversineKm(location.lat, location.lon, flight.lat, flight.lon);
        const brg = bearingDeg(location.lat, location.lon, flight.lat, flight.lon);
        const elev = elevationAngleDeg(distKm, flight.altitudeFt);
        const cpa = estimateClosestApproach(location.lat, location.lon, flight);
        return { flight, distKm, brg, elev, cpa };
      })
      .filter((item) => item.distKm <= nearbyRadius)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 25);
  }, [flights, location, nearbyRadius]);

  const uniqueRegs = useMemo(() => {
    const s = new Set<string>();
    for (const entry of logbook) {
      s.add((entry.registration || entry.hex).toUpperCase());
    }
    return s.size;
  }, [logbook]);

  if (!isOpen) return null;

  const tabs: { id: SpotterTab; label: string; count?: number }[] = [
    { id: "nearby", label: "Di Sekitar" },
    { id: "logbook", label: "Logbook", count: logbook.length || undefined },
    { id: "watch", label: "Pantau", count: rules.length || undefined }
  ];

  const handleSubmitRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleInput.trim()) return;
    onAddRule(ruleInput);
    setRuleInput("");
  };

  return (
    <aside
      aria-label="Alat plane spotter"
      className="sn-hud-glass sn-panel-in pointer-events-auto fixed inset-x-3 bottom-3 z-40 flex max-h-[calc(100dvh-134px)] flex-col overflow-hidden rounded-2xl lg:inset-x-auto lg:top-[130px] lg:bottom-auto lg:left-4 lg:max-h-[calc(100dvh-148px)] lg:w-[348px] xl:top-[138px] xl:left-5 xl:max-h-[calc(100dvh-158px)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
        <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sn-text-muted)]">
          Alat Spotter
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel alat spotter"
          className="sn-pressable sn-hover-surface flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sn-text-muted)]"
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

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--sn-border-hairline)] px-4 pb-2.5">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              aria-pressed={active}
              style={
                active
                  ? {
                      backgroundColor: "var(--sn-surface-active)",
                      color: "var(--sn-text-primary)"
                    }
                  : undefined
              }
              className={`sn-pressable flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[8px] px-2 text-[12px] font-medium ${
                active ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span className="font-mono-tabular text-[10px] opacity-75">{t.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="sn-scroll flex-1 overflow-y-auto px-4 py-3.5">
        {tab === "nearby" && (
          <div className="flex flex-col gap-3">
            {!location ? (
              <div className="flex flex-col items-start gap-2.5 py-2">
                <p className="text-[13px] leading-relaxed text-[var(--sn-text-secondary)]">
                  Aktifkan lokasi GPS untuk melihat pesawat terdekat lengkap dengan arah kompas,
                  sudut elevasi langit, dan perkiraan melintas paling dekat.
                </p>
                {locError && (
                  <p className="text-[12px]" style={{ color: "var(--sn-status-alert)" }}>
                    {locError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={onRequestLocation}
                  disabled={locLoading}
                  style={{
                    backgroundColor: "var(--sn-accent-domestic-soft)",
                    borderColor: "var(--sn-accent-domestic-ring)",
                    color: "var(--sn-accent-domestic)"
                  }}
                  className="sn-pressable min-h-[40px] rounded-[10px] border px-4 text-[12px] font-semibold"
                >
                  {locLoading ? "Membaca lokasi…" : "Aktifkan Lokasi Saya"}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--sn-text-muted)]">
                  <span className="font-mono-tabular">
                    {location.lat.toFixed(3)}, {location.lon.toFixed(3)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onRequestLocation}
                      className="sn-pressable text-[var(--sn-accent-domestic)] hover:underline"
                    >
                      Perbarui
                    </button>
                    <button
                      type="button"
                      onClick={onClearLocation}
                      className="sn-pressable text-[var(--sn-text-muted)] hover:text-[var(--sn-text-primary)]"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="Radius pencarian">
                  {NEARBY_RADII.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setNearbyRadius(km)}
                      aria-pressed={nearbyRadius === km}
                      style={
                        nearbyRadius === km
                          ? {
                              backgroundColor: "var(--sn-accent-domestic-soft)",
                              color: "var(--sn-accent-domestic)"
                            }
                          : undefined
                      }
                      className={`sn-pressable font-mono-tabular min-h-[30px] flex-1 rounded-[7px] text-[11px] font-medium ${
                        nearbyRadius === km
                          ? ""
                          : "sn-hover-surface text-[var(--sn-text-muted)]"
                      }`}
                    >
                      {km} km
                    </button>
                  ))}
                </div>

                <div className="sn-hairline" aria-hidden="true" />

                {nearbyFlights.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-[var(--sn-text-muted)]">
                    Belum ada pesawat terdeteksi dalam radius {nearbyRadius} km. Coba perbesar
                    radius atau pindah ke wilayah Asia Tenggara.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-[var(--sn-border-hairline)]">
                    {nearbyFlights.map(({ flight, distKm, brg, elev, cpa }) => {
                      const dotColor =
                        flight.flightKind === "kargo"
                          ? "var(--sn-accent-cargo)"
                          : flight.flightKind === "privat"
                            ? "var(--sn-accent-private)"
                            : flight.category === "domestik"
                              ? "var(--sn-accent-domestic)"
                              : "var(--sn-accent-intl)";
                      return (
                        <button
                          key={flight.hex}
                          type="button"
                          onClick={() => onSelectFlight(flight)}
                          className="sn-pressable sn-hover-surface flex w-full items-center justify-between gap-2.5 rounded-lg px-2 py-2.5 text-left"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: dotColor }}
                                aria-hidden="true"
                              />
                              <span className="font-mono-tabular truncate text-[13px] font-semibold text-[var(--sn-text-primary)]">
                                {flight.flightNumber || flight.callsign}
                              </span>
                              <span className="truncate text-[11px] text-[var(--sn-text-muted)]">
                                {flight.registration || flight.airline}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[var(--sn-text-muted)]">
                              {flight.aircraftType} •{" "}
                              <span className="font-mono-tabular">
                                {formatNumber(flight.altitudeFt)} FT
                              </span>{" "}
                              • {formatNumber(ktsToKmh(flight.groundSpeedKts))} km/j
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div className="font-mono-tabular text-[13px] font-semibold text-[var(--sn-text-primary)]">
                              {Math.round(distKm)} km
                            </div>
                            <div className="font-mono-tabular mt-0.5 text-[10px] text-[var(--sn-text-muted)]">
                              {bearingToCompassId(brg)} • {elev > 0 ? `${elev}°` : "<1°"}
                            </div>
                            {cpa.approaching && cpa.etaSeconds > 0 && cpa.etaSeconds < 1200 && (
                              <div
                                className="font-mono-tabular text-[10px] font-medium"
                                style={{ color: "var(--sn-status-climb)" }}
                              >
                                Melintas {formatEtaShort(cpa.etaSeconds)}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "logbook" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-[var(--sn-text-muted)]">
                <strong className="font-mono-tabular text-[var(--sn-text-primary)]">
                  {uniqueRegs}
                </strong>{" "}
                registrasi unik •{" "}
                <strong className="font-mono-tabular text-[var(--sn-text-primary)]">
                  {logbook.length}
                </strong>{" "}
                catatan
              </span>
              {logbook.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="sn-pressable sn-hover-surface rounded-md border border-[var(--sn-border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--sn-text-secondary)]"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="sn-pressable sn-hover-surface rounded-md border border-[var(--sn-border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--sn-text-secondary)]"
                  >
                    JSON
                  </button>
                </div>
              )}
            </div>

            <div className="sn-hairline" aria-hidden="true" />

            {logbook.length === 0 ? (
              <p className="py-4 text-center text-[12px] leading-relaxed text-[var(--sn-text-muted)]">
                Logbook masih kosong. Klik pesawat di peta lalu tekan tombol{" "}
                <strong className="text-[var(--sn-text-secondary)]">Catat</strong> untuk menyimpan
                penampakan di perangkat ini.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-[var(--sn-border-hairline)]">
                {logbook.map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-tabular text-[13px] font-semibold text-[var(--sn-text-primary)]">
                          {entry.registration || entry.hex}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--sn-text-muted)]">
                          {entry.flightNumber || entry.callsign}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--sn-text-secondary)]">
                        {entry.airline} • {entry.aircraftType}
                      </div>
                      <div className="font-mono-tabular mt-0.5 text-[10px] text-[var(--sn-text-unit)]">
                        {new Date(entry.seenAt).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                        {entry.route ? ` • ${entry.route}` : ""} •{" "}
                        {formatNumber(entry.altitudeFt)} FT
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-[11px] italic text-[var(--sn-text-muted)]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveSighting(entry.id)}
                      aria-label={`Hapus catatan ${entry.registration || entry.callsign}`}
                      className="sn-pressable sn-hover-surface shrink-0 rounded-md px-2 py-1 text-[11px] text-[var(--sn-text-unit)]"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "watch" && (
          <div className="flex flex-col gap-3">
            {/* Notification Permission Row */}
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-[var(--sn-text-secondary)]">Notifikasi browser</span>
              {notifPermission === "granted" ? (
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: "var(--sn-status-climb)" }}
                >
                  Aktif
                </span>
              ) : notifPermission === "unsupported" ? (
                <span className="text-[11px] text-[var(--sn-text-unit)]">Tidak didukung</span>
              ) : notifPermission === "denied" ? (
                <span className="text-[11px]" style={{ color: "var(--sn-status-alert)" }}>
                  Diblokir browser
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onRequestNotifPermission}
                  style={{
                    backgroundColor: "var(--sn-accent-domestic-soft)",
                    color: "var(--sn-accent-domestic)"
                  }}
                  className="sn-pressable rounded-md px-2.5 py-1 text-[11px] font-semibold"
                >
                  Aktifkan
                </button>
              )}
            </div>

            <div className="sn-hairline" aria-hidden="true" />

            {/* Proximity Presets */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--sn-text-muted)]">
                <span>Peringatan di dekat GPS</span>
                <div className="flex items-center gap-1">
                  {ALERT_RADII.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => onSetRadiusKm(km)}
                      aria-pressed={radiusKm === km}
                      style={
                        radiusKm === km
                          ? {
                              backgroundColor: "var(--sn-surface-active)",
                              color: "var(--sn-text-primary)"
                            }
                          : undefined
                      }
                      className="sn-pressable font-mono-tabular rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--sn-text-muted)]"
                    >
                      {km}km
                    </button>
                  ))}
                </div>
              </div>

              {(
                [
                  ["rareHeavy", "Tipe berat / langka (A380, B747, A340, B77L)"],
                  ["privateJets", "Semua Jet Pribadi & bisnis"],
                  ["cargo", "Semua pesawat Kargo"]
                ] as const
              ).map(([key, label]) => {
                const on = presets[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onTogglePreset(key)}
                    aria-pressed={on}
                    className="sn-pressable sn-hover-surface flex min-h-[36px] items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[12px]"
                  >
                    <span className="text-[var(--sn-text-secondary)]">{label}</span>
                    <span
                      style={{
                        backgroundColor: on
                          ? "var(--sn-accent-domestic-soft)"
                          : "var(--sn-surface-subtle)",
                        color: on ? "var(--sn-accent-domestic)" : "var(--sn-text-unit)"
                      }}
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {on ? "Aktif" : "Mati"}
                    </span>
                  </button>
                );
              })}

              {!location && (
                <button
                  type="button"
                  onClick={onRequestLocation}
                  className="sn-pressable text-left text-[11px] text-[var(--sn-accent-domestic)] hover:underline"
                >
                  Aktifkan GPS agar peringatan jarak bekerja →
                </button>
              )}
            </div>

            <div className="sn-hairline" aria-hidden="true" />

            {/* Custom Watch Rules */}
            <form onSubmit={handleSubmitRule} className="flex items-center gap-2">
              <input
                type="text"
                value={ruleInput}
                onChange={(e) => setRuleInput(e.target.value)}
                placeholder="PK-GNR, VJT, B744, A388…"
                className="h-9 min-w-0 flex-1 rounded-[8px] border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-2.5 text-[12px] text-[var(--sn-text-primary)] placeholder:text-[var(--sn-text-unit)] focus:outline-none"
              />
              <button
                type="submit"
                style={{
                  backgroundColor: "var(--sn-surface-active)",
                  color: "var(--sn-text-primary)"
                }}
                className="sn-pressable h-9 shrink-0 rounded-[8px] px-3 text-[12px] font-medium"
              >
                Tambah
              </button>
            </form>

            {rules.length === 0 ? (
              <p className="py-2 text-[11px] text-[var(--sn-text-muted)]">
                Tambahkan registrasi, callsign, atau tipe pesawat favorit untuk dipantau otomatis.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {rules.map((rule) => (
                  <span
                    key={rule.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--sn-text-primary)]"
                  >
                    <span className="font-mono-tabular">{rule.label}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveRule(rule.id)}
                      aria-label={`Hapus pantauan ${rule.label}`}
                      className="text-[var(--sn-text-muted)] hover:text-[var(--sn-text-primary)]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
