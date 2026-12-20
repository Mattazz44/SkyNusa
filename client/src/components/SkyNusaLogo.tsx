export function SkyNusaLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none" translate="no">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#0B0F17] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
        <svg
          width={compact ? 20 : 22}
          height={compact ? 20 : 22}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 23.2C10.8 18.9 21.2 18.9 27.5 23.2"
            stroke="#38BDF8"
            strokeOpacity="0.55"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7.5 25.8C12.6 22.8 19.4 22.8 24.5 25.8"
            stroke="#F59E0B"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M25.4 6.6L15.1 20.1L13.1 15.6L6.6 13.5L25.4 6.6Z"
            fill="#F59E0B"
          />
          <path
            d="M25.4 6.6L15.1 20.1L14.1 17.8L25.4 6.6Z"
            fill="#FDE68A"
            fillOpacity="0.65"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`font-semibold tracking-[-0.025em] text-[var(--sn-text-primary)] ${
            compact ? "text-[15px]" : "text-[16px]"
          }`}
        >
          SkyNusa
        </span>
        {!compact && (
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.06em] uppercase text-[var(--sn-text-muted)]">
            Airspace Telemetry
          </span>
        )}
      </div>
    </div>
  );
}
