import type { HistoryPlayback } from "../hooks/useHistoryPlayback";
import { HISTORY_WINDOWS, PLAYBACK_SPEEDS } from "../hooks/useHistoryPlayback";

interface PlaybackBarProps {
  playback: HistoryPlayback;
  hideOnMobile: boolean;
  onBackToLive: () => void;
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

export function PlaybackBar({ playback, hideOnMobile, onBackToLive }: PlaybackBarProps) {
  const {
    loading,
    error,
    ready,
    from,
    to,
    playhead,
    playing,
    speed,
    minutesRecorded,
    windowMinutes
  } = playback;
  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed as (typeof PLAYBACK_SPEEDS)[number]);
    playback.setSpeed(PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length]);
  };
  const diffSec = Math.max(0, Math.round((to - playhead) / 1000));
  const agoLabel =
    diffSec === 0
      ? "Terbaru"
      : diffSec < 60
        ? `${diffSec} dtk lalu`
        : `${Math.round(diffSec / 60)} mnt lalu`;

  return (
    <section
      aria-label="Pemutar rekaman penerbangan"
      className={`sn-hud-glass sn-panel-in pointer-events-auto fixed inset-x-3 bottom-3 z-20 rounded-2xl px-4 py-3 lg:right-[388px] lg:bottom-4 lg:left-4 xl:right-[400px] xl:bottom-5 xl:left-[336px] ${
        hideOnMobile ? "hidden lg:block" : ""
      }`}
    >
      {loading ? (
        <p className="text-[13px] text-[var(--sn-text-secondary)]" role="status">
          Memuat rekaman…
        </p>
      ) : error ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-[var(--sn-text-secondary)]">Rekaman tidak bisa dimuat.</p>
          <button
            type="button"
            onClick={playback.reload}
            className="sn-pressable min-h-[40px] shrink-0 rounded-[10px] border border-[var(--sn-border-control)] px-3 text-[12px] font-medium text-[var(--sn-text-primary)]"
          >
            Muat Ulang Data
          </button>
        </div>
      ) : !ready ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[var(--sn-text-primary)]">
              Rekaman baru dimulai
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--sn-text-muted)]">
              Server merekam data Live asli tiap 20 detik.{" "}
              {minutesRecorded > 0
                ? `Terkumpul ${minutesRecorded} menit.`
                : "Menunggu dua frame pertama agar bisa diputar otomatis."}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToLive}
            className="sn-pressable min-h-[40px] shrink-0 rounded-[10px] border border-[var(--sn-border-control)] px-3 text-[12px] font-medium text-[var(--sn-accent-domestic)]"
          >
            Ke Live
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={playback.togglePlay}
              aria-label={playing ? "Jeda rekaman" : "Putar rekaman"}
              className="sn-pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--sn-border-control)] bg-[var(--sn-surface-subtle)] text-[var(--sn-text-primary)]"
            >
              {playing ? (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <rect x="3" y="2.5" width="3.5" height="11" rx="1" />
                  <rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />
                </svg>
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden="true"
                  className="translate-x-[1px]"
                >
                  <path d="M4.2 2.8a.9.9 0 0 1 1.36-.77l8.2 5.2a.9.9 0 0 1 0 1.54l-8.2 5.2A.9.9 0 0 1 4.2 13.2V2.8Z" />
                </svg>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <input
                type="range"
                min={from}
                max={to}
                step={1000}
                value={playhead}
                onChange={(e) => playback.seek(Number(e.target.value))}
                aria-label="Posisi waktu rekaman"
                className="h-6 w-full cursor-pointer"
                style={{ accentColor: "var(--sn-accent-domestic)" }}
              />
              <div className="font-mono-tabular flex items-center justify-between text-[11px] text-[var(--sn-text-muted)]">
                <span>{formatClock(playhead)}</span>
                <span>{agoLabel}</span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Rentang waktu rekaman"
              className="hidden shrink-0 items-center gap-0.5 border-r border-[var(--sn-border-hairline)] pr-2 xl:flex"
            >
              {HISTORY_WINDOWS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => playback.setWindowMinutes(m)}
                  aria-pressed={windowMinutes === m}
                  style={
                    windowMinutes === m
                      ? { backgroundColor: "var(--sn-surface-active)", color: "var(--sn-text-primary)" }
                      : undefined
                  }
                  className={`sn-pressable font-mono-tabular min-h-[32px] rounded-[8px] px-2 text-[11px] font-medium ${
                    windowMinutes === m ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
                  }`}
                >
                  {m >= 60 ? `${m / 60}j` : `${m}m`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={cycleSpeed}
              aria-label={`Ubah kecepatan putar (${speed}x)`}
              className="sn-pressable font-mono-tabular min-h-[36px] shrink-0 rounded-[8px] border border-[var(--sn-border-hairline)] bg-[var(--sn-surface-subtle)] px-2 text-[11px] font-medium text-[var(--sn-text-secondary)] sm:hidden"
            >
              {speed}×
            </button>

            <div
              role="group"
              aria-label="Kecepatan putar"
              className="hidden shrink-0 items-center gap-0.5 sm:flex"
            >
              {PLAYBACK_SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => playback.setSpeed(s)}
                  aria-pressed={speed === s}
                  style={
                    speed === s
                      ? { backgroundColor: "var(--sn-surface-active)", color: "var(--sn-text-primary)" }
                      : undefined
                  }
                  className={`sn-pressable font-mono-tabular min-h-[32px] rounded-[8px] px-2 text-[11px] font-medium ${
                    speed === s ? "" : "sn-hover-surface text-[var(--sn-text-muted)]"
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onBackToLive}
              className="sn-pressable min-h-[40px] shrink-0 rounded-[10px] border border-[var(--sn-border-control)] px-3 text-[12px] font-medium text-[var(--sn-accent-domestic)]"
            >
              Live
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
