import { memo } from "react";
import type { AirspaceSummary, FilterCategory, RadarMode, Region } from "../types/flight";
import { formatNumber } from "../utils/geo";

interface AnalyticsPillProps {
  summary: AirspaceSummary | null;
  mode: RadarMode;
  filter: FilterCategory;
  region: Region;
  onFilterChange: (filter: FilterCategory) => void;
  onToggleMode: () => void;
  hideOnMobile?: boolean;
}

export const AnalyticsPill = memo(function AnalyticsPill({
  summary,
  mode,
  filter,
  region,
  onFilterChange,
  onToggleMode,
  hideOnMobile = false
}: AnalyticsPillProps) {
  if (!summary || (mode === "riwayat" && summary.total === 0)) return null;

  const homeLabel = region === "sea" ? "Indonesia" : "Domestik";

  const cargoActive = filter === "kargo";
  const privateActive = filter === "privat";

  return (
    <aside
      aria-label="Ringkasan trafik ruang udara Nusantara"
      className={`sn-hud-glass pointer-events-auto fixed bottom-4 left-4 z-20 w-[296px] rounded-2xl p-4 xl:bottom-5 xl:left-5 ${
        hideOnMobile ? "hidden lg:block" : "hidden lg:block"
      } ${mode === "riwayat" ? "lg:hidden xl:block" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sn-text-muted)]">
          Trafik Ruang Udara
        </span>
        <span className="font-mono-tabular text-[11px] text-[var(--sn-text-muted)]">
          {formatNumber(summary.total)} aktif
        </span>
      </div>

      {/* Domestic vs International Ratio Bar */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 font-medium text-[var(--sn-text-secondary)]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--sn-accent-domestic)" }}
              aria-hidden="true"
            />
            {homeLabel}{" "}
            <span className="font-mono-tabular font-semibold text-[var(--sn-text-primary)]">
              {summary.domesticPercent}%
            </span>
          </span>
          <span className="flex items-center gap-1.5 font-medium text-[var(--sn-text-secondary)]">
            <span className="font-mono-tabular font-semibold text-[var(--sn-text-primary)]">
              {summary.internationalPercent}%
            </span>{" "}
            Internasional
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--sn-accent-intl)" }}
              aria-hidden="true"
            />
          </span>
        </div>

        <div
          className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--sn-border-hairline)]"
          role="img"
          aria-label={`${homeLabel} ${summary.domesticPercent} persen, Internasional ${summary.internationalPercent} persen`}
        >
          <div
            className="h-full transition-[width] duration-500"
            style={{
              width: `${summary.domesticPercent}%`,
              backgroundColor: "var(--sn-accent-domestic)"
            }}
          />
          <div
            className="h-full transition-[width] duration-500"
            style={{
              width: `${summary.internationalPercent}%`,
              backgroundColor: "var(--sn-accent-intl)"
            }}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onFilterChange(cargoActive ? "all" : "kargo")}
          aria-pressed={cargoActive}
          style={
            cargoActive
              ? {
                  backgroundColor: "var(--sn-accent-cargo-soft)",
                  borderColor: "var(--sn-accent-cargo-ring)",
                  color: "var(--sn-accent-cargo)"
                }
              : undefined
          }
          className={`sn-pressable flex flex-1 items-center justify-between rounded-[8px] border px-2.5 py-1.5 text-[11px] font-medium ${
            cargoActive
              ? ""
              : "sn-hover-surface border-[var(--sn-border-hairline)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
          }`}
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--sn-accent-cargo)" }}
              aria-hidden="true"
            />
            Kargo
          </span>
          <span className="font-mono-tabular font-semibold">
            {formatNumber(summary.cargoCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onFilterChange(privateActive ? "all" : "privat")}
          aria-pressed={privateActive}
          style={
            privateActive
              ? {
                  backgroundColor: "var(--sn-accent-private-soft)",
                  borderColor: "var(--sn-accent-private-ring)",
                  color: "var(--sn-accent-private)"
                }
              : undefined
          }
          className={`sn-pressable flex flex-1 items-center justify-between rounded-[8px] border px-2.5 py-1.5 text-[11px] font-medium ${
            privateActive
              ? ""
              : "sn-hover-surface border-[var(--sn-border-hairline)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-secondary)]"
          }`}
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--sn-accent-private)" }}
              aria-hidden="true"
            />
            Jet Pribadi
          </span>
          <span className="font-mono-tabular font-semibold">
            {formatNumber(summary.privateCount)}
          </span>
        </button>
      </div>

      <div className="sn-hairline my-3" aria-hidden="true" />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-[11px] text-[var(--sn-text-muted)]">Rata-rata Ketinggian</div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="font-mono-tabular text-[15px] font-semibold text-[var(--sn-text-primary)]">
              {formatNumber(summary.averageAltitudeFt)}
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--sn-text-unit)]">FT</span>
          </div>
        </div>

        <div>
          <div className="text-[11px] text-[var(--sn-text-muted)]">Rute Tersibuk</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            {summary.busiestCorridor.count > 0 ? (
              <>
                <span className="font-mono-tabular text-[15px] font-semibold text-[var(--sn-text-primary)]">
                  {summary.busiestCorridor.route}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--sn-text-unit)]">
                  ({summary.busiestCorridor.count})
                </span>
              </>
            ) : (
              <span className="font-mono-tabular text-[13px] font-medium text-[var(--sn-text-secondary)]">
                Memindai rute…
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="sn-hairline my-3" aria-hidden="true" />

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="leading-snug text-[var(--sn-text-muted)]">
          {mode === "live"
            ? region === "sea"
              ? "ADS-B gratis: Asia Tenggara"
              : "ADS-B gratis: Jawa, Sumatra & Borneo"
            : "Memutar ulang rekaman Live asli"}
        </span>
        <button
          type="button"
          onClick={onToggleMode}
          className="sn-pressable shrink-0 font-medium text-[var(--sn-accent-domestic)] hover:underline"
        >
          {mode === "live" ? "Riwayat →" : "Live"}
        </button>
      </div>
    </aside>
  );
});
