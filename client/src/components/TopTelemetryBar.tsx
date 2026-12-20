import { memo } from "react";
import type { FilterCategory, RadarMode, Region, ThemeMode } from "../types/flight";
import type { SpotterTab } from "./SpotterPanel";
import { SkyNusaLogo } from "./SkyNusaLogo";

interface TopTelemetryBarProps {
  filter: FilterCategory;
  mode: RadarMode;
  theme: ThemeMode;
  region: Region;
  weatherEnabled: boolean;
  weatherLabel: string | null;
  showAirports: boolean;
  spotterOpen: boolean;
  spotterTab: SpotterTab;
  logbookCount: number;
  watchCount: number;
  onRegionChange: (region: Region) => void;
  onFilterChange: (filter: FilterCategory) => void;
  onToggleMode: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onToggleWeather: () => void;
  onToggleAirports: () => void;
  onOpenSpotterTab: (tab: SpotterTab) => void;
}

const FILTER_OPTIONS: { value: FilterCategory; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "domestik", label: "Domestik" },
  { value: "internasional", label: "Internasional" },
  { value: "kargo", label: "Kargo" },
  { value: "privat", label: "Jet Pribadi" }
];

function getFilterActiveStyle(value: FilterCategory) {
  if (value === "domestik") {
    return {
      backgroundColor: "var(--sn-accent-domestic-soft)",
      color: "var(--sn-accent-domestic)"
    };
  }
  if (value === "internasional") {
    return {
      backgroundColor: "var(--sn-accent-intl-soft)",
      color: "var(--sn-accent-intl)"
    };
  }
  if (value === "kargo") {
    return {
      backgroundColor: "var(--sn-accent-cargo-soft)",
      color: "var(--sn-accent-cargo)"
    };
  }
  if (value === "privat") {
    return {
      backgroundColor: "var(--sn-accent-private-soft)",
      color: "var(--sn-accent-private)"
    };
  }
  return {
    backgroundColor: "var(--sn-surface-active)",
    color: "var(--sn-text-primary)"
  };
}

function ThemeIcon({ theme }: { theme: ThemeMode }) {
  return (
    <span className="sn-icon-swap" aria-hidden="true">
      <svg
        data-active={theme === "dark" ? "true" : "false"}
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
      <svg
        data-active={theme === "light" ? "true" : "false"}
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    </span>
  );
}

function RegionSwitch({
  region,
  onChange,
  className = ""
}: {
  region: Region;
  onChange: (region: Region) => void;
  className?: string;
}) {
  const options: { value: Region; label: string }[] = [
    { value: "id", label: "Indonesia" },
    { value: "sea", label: "Asia Tenggara" }
  ];
  return (
    <div role="group" aria-label="Wilayah radar" className={`flex items-center gap-0.5 ${className}`}>
      {options.map((option) => {
        const active = region === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            style={active ? { backgroundColor: "var(--sn-surface-active)", color: "var(--sn-text-primary)" } : undefined}
            className={`sn-pressable min-h-[32px] shrink-0 whitespace-nowrap rounded-[8px] px-3 text-[12px] font-medium ${
              active ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export const TopTelemetryBar = memo(function TopTelemetryBar({
  filter,
  mode,
  theme,
  region,
  weatherEnabled,
  weatherLabel,
  showAirports,
  spotterOpen,
  spotterTab,
  logbookCount,
  watchCount,
  onRegionChange,
  onFilterChange,
  onToggleMode,
  onToggleTheme,
  onOpenSearch,
  onToggleWeather,
  onToggleAirports,
  onOpenSpotterTab
}: TopTelemetryBarProps) {
  const getLabel = (value: FilterCategory) => {
    const base = FILTER_OPTIONS.find((o) => o.value === value)?.label ?? "";
    return value === "domestik" && region === "sea" ? "Maskapai ID" : base;
  };
  const nextThemeLabel = theme === "dark" ? "Terang" : "Gelap";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 p-3 lg:p-4 xl:p-5">
      {/* Desktop Floating Bar (>= 1024px so iPad Mini 768px stays clean with compact header) */}
      <div className="sn-hud-glass pointer-events-auto mx-auto hidden h-[58px] max-w-[1400px] items-center justify-between gap-3 rounded-2xl px-3.5 lg:flex xl:h-[60px]">
        {/* Left: Brand Identity */}
        <div className="flex shrink-0 items-center">
          <SkyNusaLogo />
        </div>

        {/* Center: Command Search Trigger (flexes smoothly down to 1024px) */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="sn-pressable sn-hover-surface group flex h-10 min-w-0 flex-1 max-w-[380px] items-center justify-between gap-2.5 rounded-[10px] border border-[var(--sn-border-hairline)] bg-[var(--sn-surface-subtle)] px-3 text-left text-[13px] text-[var(--sn-text-muted)]"
          aria-label="Cari penerbangan, rute, kargo, jet pribadi, atau maskapai (Shortcut Command atau Control K)"
        >
          <span className="flex min-w-0 items-center gap-2">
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
              className="shrink-0 text-[var(--sn-text-muted)] group-hover:text-[var(--sn-text-primary)]"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <span className="truncate">Cari GA 402, AirBorneo, Kargo, Jet…</span>
          </span>
          <span className="shrink-0 rounded-md border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--sn-text-secondary)]">
            Search
          </span>
        </button>

        {/* Right: Segmented Filter + Riwayat + Daylight/Dark Theme Switch */}
        <div className="flex shrink-0 items-center gap-2">

          <button
            type="button"
            onClick={onToggleMode}
            aria-pressed={mode === "riwayat"}
            style={
              mode === "riwayat"
                ? {
                    backgroundColor: "var(--sn-accent-domestic-soft)",
                    borderColor: "var(--sn-accent-domestic-ring)",
                    color: "var(--sn-accent-domestic)"
                  }
                : undefined
            }
            className={`sn-pressable flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[12px] font-medium ${
              mode === "riwayat"
                ? ""
                : "sn-hover-surface border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
            }`}
          >
            {mode === "riwayat" ? (
              <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <rect x="3" y="2.5" width="3.5" height="11" rx="1" />
                <rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />
              </svg>
            ) : (
              <svg
                width="11"
                height="11"
                viewBox="0 0 16 16"
                fill="currentColor"
                aria-hidden="true"
                className="translate-x-[0.5px]"
              >
                <path d="M4.2 2.8a.9.9 0 0 1 1.36-.77l8.2 5.2a.9.9 0 0 1 0 1.54l-8.2 5.2A.9.9 0 0 1 4.2 13.2V2.8Z" />
              </svg>
            )}
            <span className="whitespace-nowrap">
              {mode === "riwayat" ? "Riwayat" : "Riwayat"}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Ubah ke tema ${nextThemeLabel}`}
            title={`Ubah ke tema ${nextThemeLabel}`}
            className="sn-pressable sn-hover-surface flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
          >
            <ThemeIcon theme={theme} />
          </button>
        </div>
      </div>

      {/* Desktop category filter & utility tools: never wraps behind drawers */}
      <div className="sn-no-scrollbar pointer-events-none mx-auto mt-2 hidden max-w-[1400px] flex-nowrap items-center justify-between gap-2 overflow-x-auto lg:mt-2.5 lg:flex">
        <div className="flex shrink-0 items-center gap-2">
          <RegionSwitch
            region={region}
            onChange={onRegionChange}
            className="sn-hud-glass pointer-events-auto rounded-[12px] p-1"
          />
          <div
            role="group"
            aria-label="Filter kategori penerbangan"
            className="sn-hud-glass pointer-events-auto flex items-center gap-0.5 rounded-[12px] p-1"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onFilterChange(option.value)}
                  aria-pressed={active}
                  style={active ? getFilterActiveStyle(option.value) : undefined}
                  className={`sn-pressable whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[11px] font-medium xl:px-3 xl:text-[12px] ${
                    active ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
                  }`}
                >
                  {getLabel(option.value)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Utility Pill: Weather, Airports, Spotter Tools */}
        <div
          role="group"
          aria-label="Lapisan peta dan alat spotter"
          className="sn-hud-glass pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-[12px] p-1"
        >
          <button
            type="button"
            onClick={onToggleWeather}
            aria-pressed={weatherEnabled}
            title={
              weatherEnabled && weatherLabel
                ? `Radar hujan RainViewer (${weatherLabel})`
                : "Tampilkan radar hujan RainViewer"
            }
            style={
              weatherEnabled
                ? { backgroundColor: "var(--sn-accent-intl-soft)", color: "var(--sn-accent-intl)" }
                : undefined
            }
            className={`sn-pressable min-h-[32px] whitespace-nowrap rounded-[8px] px-2 text-[11px] font-medium xl:px-2.5 xl:text-[12px] ${
              weatherEnabled ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
            }`}
          >
            <span>Cuaca</span>
            {weatherEnabled && weatherLabel && (
              <span className="hidden xl:inline"> • {weatherLabel}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAirports}
            aria-pressed={showAirports}
            style={
              showAirports
                ? { backgroundColor: "var(--sn-surface-active)", color: "var(--sn-text-primary)" }
                : undefined
            }
            className={`sn-pressable min-h-[32px] whitespace-nowrap rounded-[8px] px-2 text-[11px] font-medium xl:px-2.5 xl:text-[12px] ${
              showAirports ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
            }`}
          >
            Bandara
          </button>

          <span className="mx-0.5 h-4 w-px bg-[var(--sn-border-hairline)]" aria-hidden="true" />

          {(
            [
              ["nearby", "Sekitar", 0],
              ["logbook", "Logbook", logbookCount],
              ["watch", "Pantau", watchCount]
            ] as const
          ).map(([tabId, label, count]) => {
            const active = spotterOpen && spotterTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onOpenSpotterTab(tabId)}
                aria-pressed={active}
                style={
                  active
                    ? {
                        backgroundColor: "var(--sn-accent-domestic-soft)",
                        color: "var(--sn-accent-domestic)"
                      }
                    : undefined
                }
                className={`sn-pressable flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-[8px] px-2 text-[11px] font-medium xl:px-2.5 xl:text-[12px] ${
                  active ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
                }`}
              >
                <span>{label}</span>
                {count > 0 && (
                  <span className="font-mono-tabular text-[10px] opacity-80">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile & Tablet Portrait Compact Floating Header (< 1024px) */}
      <div className="pointer-events-auto flex flex-col gap-2 lg:hidden">
        <div className="sn-hud-glass flex min-h-[54px] items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5 sm:gap-2 sm:px-3">
          <div className="flex min-w-0 items-center">
            <SkyNusaLogo compact />
          </div>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Cari penerbangan"
              className="sn-pressable sn-hover-surface flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--sn-text-secondary)] sm:h-11 sm:w-11"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Ubah ke tema ${nextThemeLabel}`}
              className="sn-pressable sn-hover-surface flex h-10 w-10 items-center justify-center rounded-[10px] text-[var(--sn-text-secondary)] sm:h-11 sm:w-11"
            >
              <ThemeIcon theme={theme} />
            </button>

            <button
              type="button"
              onClick={onToggleMode}
              aria-pressed={mode === "riwayat"}
              aria-label={mode === "riwayat" ? "Matikan mode riwayat" : "Aktifkan mode riwayat"}
              style={
                mode === "riwayat"
                  ? {
                      backgroundColor: "var(--sn-accent-domestic-soft)",
                      color: "var(--sn-accent-domestic)"
                    }
                  : undefined
              }
              className={`sn-pressable flex h-10 w-10 items-center justify-center rounded-[10px] sm:h-11 sm:w-11 ${
                mode === "riwayat" ? "" : "sn-hover-surface text-[var(--sn-text-secondary)]"
              }`}
            >
              {mode === "riwayat" ? (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <rect x="3" y="2.5" width="3.5" height="11" rx="1" />
                  <rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M4.2 2.8a.9.9 0 0 1 1.36-.77l8.2 5.2a.9.9 0 0 1 0 1.54l-8.2 5.2A.9.9 0 0 1 4.2 13.2V2.8Z" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Quick Filter Row (horizontally scrollable, zero page overflow) */}
        <div
          role="group"
          aria-label="Filter kategori penerbangan"
          className="sn-hud-glass sn-no-scrollbar flex items-center gap-1 overflow-x-auto rounded-[14px] p-1"
        >
          <RegionSwitch region={region} onChange={onRegionChange} className="shrink-0" />
          <span className="mx-1 h-5 w-px shrink-0 bg-[var(--sn-border-hairline)]" aria-hidden="true" />
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onFilterChange(option.value)}
                aria-pressed={active}
                style={active ? getFilterActiveStyle(option.value) : undefined}
                className={`sn-pressable min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-3 text-[12px] font-medium ${
                  active ? "" : "text-[var(--sn-text-muted)]"
                }`}
              >
                {getLabel(option.value)}
              </button>
            );
          })}
          <span className="mx-1 h-5 w-px shrink-0 bg-[var(--sn-border-hairline)]" aria-hidden="true" />
          <button
            type="button"
            onClick={onToggleWeather}
            aria-pressed={weatherEnabled}
            style={
              weatherEnabled
                ? { backgroundColor: "var(--sn-accent-intl-soft)", color: "var(--sn-accent-intl)" }
                : undefined
            }
            className={`sn-pressable min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-3 text-[12px] font-medium ${
              weatherEnabled ? "" : "text-[var(--sn-text-muted)]"
            }`}
          >
            Cuaca
          </button>
          <button
            type="button"
            onClick={onToggleAirports}
            aria-pressed={showAirports}
            style={
              showAirports
                ? { backgroundColor: "var(--sn-surface-active)", color: "var(--sn-text-primary)" }
                : undefined
            }
            className={`sn-pressable min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-3 text-[12px] font-medium ${
              showAirports ? "" : "text-[var(--sn-text-muted)]"
            }`}
          >
            Bandara
          </button>
          {(
            [
              ["nearby", "Sekitar"],
              ["logbook", "Logbook"],
              ["watch", "Pantau"]
            ] as const
          ).map(([tabId, label]) => {
            const active = spotterOpen && spotterTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onOpenSpotterTab(tabId)}
                aria-pressed={active}
                style={
                  active
                    ? {
                        backgroundColor: "var(--sn-accent-domestic-soft)",
                        color: "var(--sn-accent-domestic)"
                      }
                    : undefined
                }
                className={`sn-pressable min-h-[40px] shrink-0 whitespace-nowrap rounded-[10px] px-3 text-[12px] font-medium ${
                  active ? "" : "text-[var(--sn-text-muted)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
});
