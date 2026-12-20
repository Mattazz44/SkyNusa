import { useId, useState } from "react";
import type { AltitudePoint, FlightCategory, FlightKind, ThemeMode } from "../types/flight";
import { formatNumber } from "../utils/geo";

interface AltitudeSparklineProps {
  points: AltitudePoint[];
  category: FlightCategory;
  flightKind?: FlightKind;
  theme: ThemeMode;
}

export function AltitudeSparkline({
  points,
  category,
  flightKind = "komersial",
  theme
}: AltitudeSparklineProps) {
  const gradientId = useId();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!points || points.length < 2) {
    return (
      <section aria-label="Profil ketinggian">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.07em] uppercase text-[var(--sn-text-muted)]">
            Profil Ketinggian
          </span>
        </div>
        <div className="py-1.5 text-[12px] text-[var(--sn-text-muted)]">
          Menunggu minimal 2 titik ketinggian nyata dari rekaman ADS-B…
        </div>
      </section>
    );
  }

  const accent =
    flightKind === "kargo"
      ? theme === "dark"
        ? "#10B981"
        : "#059669"
      : flightKind === "privat"
        ? theme === "dark"
          ? "#A78BFA"
          : "#7C3AED"
        : category === "domestik"
          ? theme === "dark"
            ? "#F59E0B"
            : "#D97706"
          : theme === "dark"
            ? "#38BDF8"
            : "#0284C7";
  const baselineColor =
    theme === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.09)";
  const crosshairColor =
    theme === "dark" ? "rgba(255, 255, 255, 0.18)" : "rgba(15, 23, 42, 0.18)";
  const dotBorder = theme === "dark" ? "#0B0F17" : "#FFFFFF";

  const width = 312;
  const height = 80;
  const padX = 8;
  const padTop = 14;
  const padBottom = 10;

  const altitudes = points.map((p) => p.altitudeFt);
  const rawMin = Math.min(...altitudes);
  const rawMax = Math.max(...altitudes);
  const span = Math.max(2500, rawMax - rawMin);
  const minVal = Math.max(0, rawMin - span * 0.18);
  const maxVal = rawMax + span * 0.15;

  const coords = points.map((point, index) => {
    const x = padX + (index / (points.length - 1)) * (width - padX * 2);
    const ratio = (point.altitudeFt - minVal) / Math.max(1, maxVal - minVal);
    const y = height - padBottom - ratio * (height - padTop - padBottom);
    return { x, y, point };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(
    height - padBottom
  ).toFixed(1)} L${coords[0].x.toFixed(1)},${(height - padBottom).toFixed(1)} Z`;

  const activeIdx = hoverIndex ?? coords.length - 1;
  const activeCoord = coords[activeIdx];

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * width;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const d = Math.abs(coords[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        closest = i;
      }
    }
    setHoverIndex(closest);
  };

  return (
    <section aria-label="Profil ketinggian 15 menit terakhir">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.07em] uppercase text-[var(--sn-text-muted)]">
          Profil Ketinggian
        </span>
        <span className="font-mono-tabular text-[11px] text-[var(--sn-text-muted)]">
          {hoverIndex !== null ? (
            <span className="text-[var(--sn-text-primary)]">
              {formatNumber(activeCoord.point.altitudeFt)}{" "}
              <span className="text-[var(--sn-text-unit)]">FT</span> •{" "}
              {formatNumber(activeCoord.point.speedKts)}{" "}
              <span className="text-[var(--sn-text-unit)]">KTS</span> ({activeCoord.point.label})
            </span>
          ) : (
            "15 menit terakhir"
          )}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[80px] w-full overflow-visible select-none touch-none"
          role="img"
          tabIndex={0}
          aria-label={`Grafik profil ketinggian dari ${formatNumber(
            points[0].altitudeFt
          )} kaki hingga ${formatNumber(points[points.length - 1].altitudeFt)} kaki`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIndex(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setHoverIndex((prev) =>
                prev === null ? points.length - 2 : Math.max(0, prev - 1)
              );
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setHoverIndex((prev) =>
                prev === null
                  ? points.length - 1
                  : Math.min(points.length - 1, prev + 1)
              );
            } else if (e.key === "Escape") {
              setHoverIndex(null);
            }
          }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity={theme === "dark" ? "0.24" : "0.18"} />
              <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          <line
            x1={padX}
            y1={height - padBottom}
            x2={width - padX}
            y2={height - padBottom}
            stroke={baselineColor}
            strokeWidth="1"
          />

          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={accent}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {hoverIndex !== null && (
            <line
              x1={activeCoord.x}
              y1={padTop - 4}
              x2={activeCoord.x}
              y2={height - padBottom}
              stroke={crosshairColor}
              strokeWidth="1"
            />
          )}

          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r={hoverIndex !== null ? 4.5 : 3.4}
            fill={accent}
            stroke={dotBorder}
            strokeWidth="2"
          />
        </svg>

        <div className="font-mono-tabular mt-1 flex items-center justify-between text-[10px] text-[var(--sn-text-unit)]">
          <span>{points[0].label}</span>
          <span>{points[Math.floor(points.length / 2)].label}</span>
          <span>{points[points.length - 1].label}</span>
        </div>
      </div>
    </section>
  );
}
