import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnalyticsPill } from "./components/AnalyticsPill";
import { InspectorDrawer } from "./components/InspectorDrawer";
import { MobileBottomSheet } from "./components/MobileBottomSheet";
import { RadarMap } from "./components/RadarMap";
import type { SpotterTab } from "./components/SpotterPanel";
import { TopTelemetryBar } from "./components/TopTelemetryBar";

const AirportBoardPanel = lazy(() =>
  import("./components/AirportBoardPanel").then((m) => ({ default: m.AirportBoardPanel }))
);
const CommandSearchModal = lazy(() =>
  import("./components/CommandSearchModal").then((m) => ({ default: m.CommandSearchModal }))
);
const PlaybackBar = lazy(() =>
  import("./components/PlaybackBar").then((m) => ({ default: m.PlaybackBar }))
);
const SpotterPanel = lazy(() =>
  import("./components/SpotterPanel").then((m) => ({ default: m.SpotterPanel }))
);
import { useHistoryPlayback } from "./hooks/useHistoryPlayback";
import { useSpotterStore } from "./hooks/useSpotterStore";
import { useWatchlistAlerts } from "./hooks/useWatchlistAlerts";
import { useWeatherRadar } from "./hooks/useWeatherRadar";
import type {
  AircraftDetailResponse,
  AirportSummaryItem,
  AirspaceSummary,
  FilterCategory,
  FlightRecord,
  RadarMode,
  Region,
  ThemeMode
} from "./types/flight";
import { fetchAircraftDetail, fetchAirports, fetchFlights } from "./utils/api";
import { computeSummary } from "./utils/summary";

const POLL_INTERVAL_MS = 10_000;
const THEME_STORAGE_KEY = "skynusa-theme";
const REGION_STORAGE_KEY = "skynusa-region";

function getInitialRegion(): Region {
  if (typeof window === "undefined") return "id";
  const params = new URLSearchParams(window.location.search);
  const qRegion = params.get("region");
  if (qRegion === "id" || qRegion === "sea") return qRegion;
  try {
    const saved = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (saved === "id" || saved === "sea") return saved;
  } catch {
    // Ignore storage restriction
  }
  return "id";
}

function getInitialDeepLink(): { hex?: string; flight?: string } | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const hex = params.get("hex")?.trim().toUpperCase();
  const flight = params.get("flight")?.replace(/\s+/g, "").toUpperCase();
  if (!hex && !flight) return null;
  return { hex: hex || undefined, flight: flight || undefined };
}

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage restriction
  }
  return "dark";
}

export function App() {
  const [liveFlights, setFlights] = useState<FlightRecord[]>([]);
  const [liveSummary, setSummary] = useState<AirspaceSummary | null>(null);
  const [liveSnapshotAt, setSnapshotReceivedAt] = useState<number>(() => Date.now());
  const [mode, setMode] = useState<RadarMode>("live");
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [region, setRegion] = useState<Region>(getInitialRegion);

  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<AircraftDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [hasConnectionError, setHasConnectionError] = useState(false);
  const [followMode, setFollowMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [focusRequestId, setFocusRequestId] = useState(0);
  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [showAirports, setShowAirports] = useState(false);
  const [airports, setAirports] = useState<AirportSummaryItem[]>([]);
  const [selectedAirport, setSelectedAirport] = useState<string | null>(null);
  const [spotterOpen, setSpotterOpen] = useState(false);
  const [spotterTab, setSpotterTab] = useState<SpotterTab>("nearby");

  const hasAutoSelectedRef = useRef(false);
  const deepLinkRef = useRef(getInitialDeepLink());
  const pollAbortRef = useRef<AbortController | null>(null);

  const weather = useWeatherRadar(weatherEnabled);
  const spotter = useSpotterStore();

  // Riwayat = replay of real recorded ADS-B frames (never simulated data)
  const isReplay = mode === "riwayat";
  const playback = useHistoryPlayback(isReplay, region);
  const flights = isReplay ? playback.flights : liveFlights;
  const summary = useMemo(
    () => (isReplay ? computeSummary(playback.flights) : liveSummary),
    [isReplay, playback.flights, liveSummary]
  );
  const snapshotReceivedAt = isReplay ? playback.snapshotAt : liveSnapshotAt;
  const timeScale = isReplay ? playback.timeScale : 1;
  const initialLoading = isReplay ? playback.loading : isInitialLoading;
  const connectionError = isReplay ? playback.error : hasConnectionError;

  const { toast: alertToast, dismissToast } = useWatchlistAlerts({
    flights: liveFlights,
    active: !isReplay,
    selectedHex,
    location: spotter.location,
    rules: spotter.watch.rules,
    presets: spotter.watch.presets,
    radiusKm: spotter.watch.radiusKm,
    notifPermission: spotter.notifPermission
  });

  // Load airport markers whenever Airports layer is active or region changes
  useEffect(() => {
    if (!showAirports) return;
    const controller = new AbortController();
    fetchAirports(region, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setAirports(list);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAirports([]);
      });
    const id = window.setInterval(() => {
      fetchAirports(region)
        .then((list) => setAirports(list))
        .catch(() => undefined);
    }, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(id);
    };
  }, [showAirports, region]);

  // Sync <html data-theme>, color-scheme, <meta name="theme-color">, and localStorage
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#06080C" : "#E4ECF5");
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage restriction
    }
  }, [theme]);

  const loadFlights = useCallback(async (targetMode: RadarMode, targetRegion: Region, isManualRetry = false) => {
    pollAbortRef.current?.abort();
    const controller = new AbortController();
    pollAbortRef.current = controller;

    if (isManualRetry) {
      setIsInitialLoading(true);
      setHasConnectionError(false);
    }

    try {
      const payload = await fetchFlights(targetMode, targetRegion, controller.signal);
      if (controller.signal.aborted) return;

      setFlights(payload.flights);
      setSummary(payload.summary);
      setSnapshotReceivedAt(Date.now());
      setHasConnectionError(false);
      setIsInitialLoading(false);

      if (!hasAutoSelectedRef.current && payload.flights.length > 0) {
        hasAutoSelectedRef.current = true;
        const dl = deepLinkRef.current;
        if (dl) {
          deepLinkRef.current = null;
          const match = payload.flights.find(
            (f) =>
              (dl.hex && f.hex.toUpperCase() === dl.hex) ||
              (dl.flight &&
                (f.rawCallsign.toUpperCase() === dl.flight ||
                  (f.flightNumber?.replace(/\s+/g, "").toUpperCase() === dl.flight)))
          );
          if (match) {
            setSelectedHex(match.hex);
            setFollowMode(true);
            setFocusRequestId((n) => n + 1);
            return;
          }
        }
        const flagship =
          payload.flights.find((f) => f.hex.toUpperCase() === "8A04F2") ??
          payload.flights.find(
            (f) =>
              f.category === "domestik" &&
              /^(GIA|GA|LNI|BTK|CTV|AWQ|PAS|SJV)/i.test(f.rawCallsign)
          ) ??
          payload.flights.find((f) => f.category === "domestik" && f.originIata && f.destinationIata) ??
          payload.flights[0];
        setSelectedHex(flagship.hex);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error("Failed to fetch flights:", err);
      setHasConnectionError(true);
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== "live") return;
    void loadFlights(mode, region);
    const interval = window.setInterval(() => {
      void loadFlights(mode, region);
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      pollAbortRef.current?.abort();
    };
  }, [mode, region, loadFlights]);

  const handleRegionChange = useCallback((next: Region) => {
    setRegion(next);
    setSelectedHex(null);
    setSelectedAirport(null);
    setFollowMode(false);
    setFlights([]);
    setIsInitialLoading(true);
    try {
      window.localStorage.setItem(REGION_STORAGE_KEY, next);
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const handleOpenSpotterTab = useCallback(
    (tab: SpotterTab) => {
      setSelectedAirport(null);
      if (spotterOpen && spotterTab === tab) {
        setSpotterOpen(false);
      } else {
        setSpotterTab(tab);
        setSpotterOpen(true);
        if (window.innerWidth < 1024) {
          setSelectedHex(null);
        }
      }
    },
    [spotterOpen, spotterTab]
  );

  const handleSelectAirport = useCallback((iata: string) => {
    setSpotterOpen(false);
    setSelectedAirport(iata);
    if (window.innerWidth < 1024) {
      setSelectedHex(null);
    }
  }, []);

  const visibleFlights = useMemo(() => {
    if (filter === "all") return flights;
    if (filter === "kargo" || filter === "privat") {
      return flights.filter((flight) => flight.flightKind === filter);
    }
    return flights.filter((flight) => flight.category === filter);
  }, [flights, filter]);

  const selectedFlight = useMemo(() => {
    if (!selectedHex) return null;
    const upper = selectedHex.toUpperCase();
    return flights.find((f) => f.hex.toUpperCase() === upper) ?? null;
  }, [flights, selectedHex]);

  const handleLogCurrentFlight = useCallback(() => {
    if (!selectedFlight) return;
    const matched =
      selectedDetail && selectedDetail.hex.toUpperCase() === selectedFlight.hex.toUpperCase()
        ? selectedDetail
        : null;
    const route = matched?.route
      ? `${matched.route.origin.iata} → ${matched.route.destination.iata}`
      : selectedFlight.originIata && selectedFlight.destinationIata
        ? `${selectedFlight.originIata} → ${selectedFlight.destinationIata}`
        : null;
    spotter.addSighting(
      selectedFlight,
      route,
      matched?.aircraftType ?? selectedFlight.aircraftType,
      matched?.airline ?? selectedFlight.airline,
      matched?.registration ?? selectedFlight.registration
    );
  }, [selectedFlight, selectedDetail, spotter]);

  const handleToggleWatchCurrent = useCallback(() => {
    if (!selectedFlight) return;
    const matched =
      selectedDetail && selectedDetail.hex.toUpperCase() === selectedFlight.hex.toUpperCase()
        ? selectedDetail
        : null;
    const reg = matched?.registration ?? selectedFlight.registration;
    const label = reg || matched?.flightNumber || selectedFlight.flightNumber || selectedFlight.callsign;
    spotter.toggleWatchAircraft(selectedFlight.hex, reg, label);
  }, [selectedFlight, selectedDetail, spotter]);

  const currentSightingCount = useMemo(() => {
    if (!selectedFlight) return 0;
    const reg =
      (selectedDetail && selectedDetail.hex.toUpperCase() === selectedFlight.hex.toUpperCase()
        ? selectedDetail.registration
        : null) ?? selectedFlight.registration;
    return spotter.getSightingCount(selectedFlight.hex, reg);
  }, [selectedFlight, selectedDetail, spotter]);

  const currentIsWatching = useMemo(() => {
    if (!selectedFlight) return false;
    const reg =
      (selectedDetail && selectedDetail.hex.toUpperCase() === selectedFlight.hex.toUpperCase()
        ? selectedDetail.registration
        : null) ?? selectedFlight.registration;
    return spotter.isWatchingQuery(selectedFlight.hex, reg);
  }, [selectedFlight, selectedDetail, spotter]);

  useEffect(() => {
    if (!selectedHex) {
      setSelectedDetail(null);
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);

    const callsign = selectedFlight?.rawCallsign || selectedFlight?.callsign;
    fetchAircraftDetail(selectedHex, callsign, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setSelectedDetail(detail);
          setDetailLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch aircraft detail:", err);
          setSelectedDetail(null);
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedHex, selectedFlight?.rawCallsign]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape" && !searchOpen && selectedHex) {
        setSelectedHex(null);
        setFollowMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, selectedHex]);

  const handleSelectFlightByHex = useCallback((hex: string) => {
    setSelectedHex(hex);
    setFollowMode(false);
  }, []);

  const handleSelectFromSearch = useCallback(
    (flight: FlightRecord) => {
      const hiddenByFilter =
        (filter === "domestik" && flight.category !== "domestik") ||
        (filter === "internasional" && flight.category !== "internasional") ||
        (filter === "kargo" && flight.flightKind !== "kargo") ||
        (filter === "privat" && flight.flightKind !== "privat");
      if (hiddenByFilter) {
        setFilter("all");
      }
      setSelectedHex(flight.hex);
      setFollowMode(true);
      setFocusRequestId((n) => n + 1);
    },
    [filter]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedHex(null);
    setFollowMode(false);
  }, []);

  const handleToggleFollow = useCallback(() => {
    setFollowMode((prev) => {
      const next = !prev;
      if (next) {
        setFocusRequestId((n) => n + 1);
      }
      return next;
    });
  }, []);

  const handleToggleMode = useCallback(() => {
    setMode((prev) => (prev === "live" ? "riwayat" : "live"));
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const handleFilterChange = useCallback((nextFilter: FilterCategory) => {
    setFilter(nextFilter);
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[var(--sn-canvas-ocean)] text-[var(--sn-text-primary)]">
      <h1 className="sr-only">SkyNusa: Indonesian Airspace Telemetry</h1>

      <RadarMap
        flights={visibleFlights}
        snapshotReceivedAt={snapshotReceivedAt}
        selectedHex={selectedHex}
        selectedDetail={selectedDetail}
        followMode={followMode}
        mode={mode}
        theme={theme}
        region={region}
        timeScale={timeScale}
        focusRequestId={focusRequestId}
        weatherTileUrl={weatherEnabled ? weather.tileUrl : null}
        airports={airports}
        showAirports={showAirports}
        userLocation={spotter.location}
        onSelectFlight={handleSelectFlightByHex}
        onSelectAirport={handleSelectAirport}
        onClearSelection={handleClearSelection}
        onDisableFollow={() => setFollowMode(false)}
      />

      <div className="sn-map-vignette" aria-hidden="true" />

      <TopTelemetryBar
        filter={filter}
        mode={mode}
        theme={theme}
        region={region}
        weatherEnabled={weatherEnabled}
        weatherLabel={weather.updatedLabel}
        showAirports={showAirports}
        spotterOpen={spotterOpen}
        spotterTab={spotterTab}
        logbookCount={spotter.logbook.length}
        watchCount={spotter.watch.rules.length}
        onRegionChange={handleRegionChange}
        onFilterChange={handleFilterChange}
        onToggleMode={handleToggleMode}
        onToggleTheme={handleToggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleWeather={() => setWeatherEnabled((v) => !v)}
        onToggleAirports={() => {
          setShowAirports((prev) => {
            if (prev) setSelectedAirport(null);
            return !prev;
          });
        }}
        onOpenSpotterTab={handleOpenSpotterTab}
      />

      {!spotterOpen && !selectedAirport && (
        <AnalyticsPill
          summary={summary}
          mode={mode}
          filter={filter}
          region={region}
          onFilterChange={handleFilterChange}
          onToggleMode={handleToggleMode}
          hideOnMobile
        />
      )}

      <Suspense fallback={null}>
        {spotterOpen && (
          <SpotterPanel
            isOpen={spotterOpen}
            tab={spotterTab}
            flights={flights}
            location={spotter.location}
            locLoading={spotter.locLoading}
            locError={spotter.locError}
            logbook={spotter.logbook}
            rules={spotter.watch.rules}
            presets={spotter.watch.presets}
            radiusKm={spotter.watch.radiusKm}
            notifPermission={spotter.notifPermission}
            onTabChange={setSpotterTab}
            onClose={() => setSpotterOpen(false)}
            onSelectFlight={(f) => {
              handleSelectFromSearch(f);
              if (window.innerWidth < 1024) setSpotterOpen(false);
            }}
            onRequestLocation={spotter.requestLocation}
            onClearLocation={spotter.clearLocation}
            onRemoveSighting={spotter.removeSighting}
            onExportCsv={spotter.exportLogbookCsv}
            onExportJson={spotter.exportLogbookJson}
            onAddRule={spotter.addWatchRule}
            onRemoveRule={spotter.removeWatchRule}
            onTogglePreset={spotter.togglePreset}
            onSetRadiusKm={spotter.setRadiusKm}
            onRequestNotifPermission={() => void spotter.requestNotificationPermission()}
          />
        )}

        {selectedAirport && (
          <AirportBoardPanel
            iata={selectedAirport}
            region={region}
            onClose={() => setSelectedAirport(null)}
            onSelectFlight={(f) => {
              handleSelectFromSearch(f);
              if (window.innerWidth < 1024) setSelectedAirport(null);
            }}
          />
        )}
      </Suspense>

      {alertToast && !spotterOpen && !selectedAirport && (
        <div
          role="status"
          aria-live="polite"
          className="sn-hud-glass sn-toast-in pointer-events-auto fixed top-[122px] inset-x-3 z-50 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 lg:top-[130px] lg:right-auto lg:left-4 lg:w-auto lg:max-w-[360px] xl:top-[138px] xl:left-5"
        >
          <div className="min-w-0">
            <div className="font-mono-tabular truncate text-[12px] font-semibold text-[var(--sn-text-primary)]">
              {alertToast.title}
            </div>
            <div className="truncate text-[11px] text-[var(--sn-text-muted)]">
              {alertToast.subtitle}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const match = liveFlights.find((f) => f.hex === alertToast.hex);
                if (match) handleSelectFromSearch(match);
                dismissToast();
              }}
              style={{
                backgroundColor: "var(--sn-accent-domestic-soft)",
                color: "var(--sn-accent-domestic)"
              }}
              className="sn-pressable rounded-lg px-2.5 py-1 text-[11px] font-semibold"
            >
              Lihat
            </button>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Tutup peringatan"
              className="sn-pressable rounded-lg px-1.5 py-1 text-[12px] text-[var(--sn-text-muted)] hover:text-[var(--sn-text-primary)]"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <InspectorDrawer
        flight={selectedFlight}
        detail={selectedDetail}
        detailLoading={detailLoading}
        isInitialLoading={initialLoading}
        hasConnectionError={connectionError}
        followMode={followMode}
        theme={theme}
        region={region}
        sightingCount={currentSightingCount}
        isWatching={currentIsWatching}
        onRetryConnection={() => (isReplay ? playback.reload() : void loadFlights(mode, region, true))}
        onToggleFollow={handleToggleFollow}
        onCloseSelection={handleClearSelection}
        onLogSighting={handleLogCurrentFlight}
        onToggleWatch={handleToggleWatchCurrent}
      />

      {(!isReplay || Boolean(selectedFlight)) && !spotterOpen && !selectedAirport && (
        <MobileBottomSheet
          flight={selectedFlight}
          detail={selectedDetail}
          detailLoading={detailLoading}
          isInitialLoading={initialLoading}
          hasConnectionError={connectionError}
          followMode={followMode}
          theme={theme}
          region={region}
          sightingCount={currentSightingCount}
          isWatching={currentIsWatching}
          onRetryConnection={() => (isReplay ? playback.reload() : void loadFlights(mode, region, true))}
          onToggleFollow={handleToggleFollow}
          onCloseSelection={handleClearSelection}
          onLogSighting={handleLogCurrentFlight}
          onToggleWatch={handleToggleWatchCurrent}
        />
      )}

      <Suspense fallback={null}>
        {isReplay && !spotterOpen && !selectedAirport && (
          <PlaybackBar
            playback={playback}
            hideOnMobile={Boolean(selectedFlight)}
            onBackToLive={handleToggleMode}
          />
        )}

        {searchOpen && (
          <CommandSearchModal
            isOpen={searchOpen}
            flights={flights}
            onSelect={handleSelectFromSearch}
            onClose={() => setSearchOpen(false)}
          />
        )}
      </Suspense>
    </main>
  );
}

export default App;
