import type {
  AircraftDetailResponse,
  FlightRecord,
  Region,
  ThemeMode
} from "../types/flight";
import { InspectorContent } from "./InspectorContent";

interface InspectorDrawerProps {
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

export function InspectorDrawer({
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
}: InspectorDrawerProps) {
  return (
    <aside
      aria-label="Panel inspeksi telemetri pesawat"
      className="sn-hud-glass sn-scroll pointer-events-auto fixed top-[130px] right-4 z-20 hidden max-h-[calc(100dvh-146px)] w-[356px] flex-col overflow-x-hidden overflow-y-auto rounded-2xl lg:flex xl:top-[138px] xl:right-5 xl:max-h-[calc(100dvh-158px)] xl:w-[360px]"
    >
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
        onRetryConnection={onRetryConnection}
        onToggleFollow={onToggleFollow}
        onCloseSelection={flight ? onCloseSelection : undefined}
        onLogSighting={onLogSighting}
        onToggleWatch={onToggleWatch}
      />
    </aside>
  );
}
