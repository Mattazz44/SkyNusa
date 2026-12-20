import { useCallback, useEffect, useState } from "react";
import type {
  FlightRecord,
  SpotterLocation,
  SpotterLogEntry,
  WatchPresets,
  WatchRule
} from "../types/flight";
import { buildLogbookCsv, triggerFileDownload } from "../utils/spotter";

const LOGBOOK_KEY = "skynusa-logbook-v1";
const WATCH_KEY = "skynusa-watchlist-v1";

interface WatchStorageShape {
  rules: WatchRule[];
  presets: WatchPresets;
  radiusKm: number;
}

const DEFAULT_WATCH: WatchStorageShape = {
  rules: [],
  presets: {
    privateJets: false,
    cargo: false,
    rareHeavy: true
  },
  radiusKm: 100
};

function readLogbook(): SpotterLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOGBOOK_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SpotterLogEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SpotterLogEntry).id === "string" &&
        typeof (item as SpotterLogEntry).hex === "string" &&
        typeof (item as SpotterLogEntry).seenAt === "number"
    );
  } catch {
    return [];
  }
}

function readWatch(): WatchStorageShape {
  if (typeof window === "undefined") return DEFAULT_WATCH;
  try {
    const raw = window.localStorage.getItem(WATCH_KEY);
    if (!raw) return DEFAULT_WATCH;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_WATCH;
    const obj = parsed as Partial<WatchStorageShape>;
    const rules = Array.isArray(obj.rules)
      ? obj.rules.filter(
          (r): r is WatchRule =>
            typeof r === "object" &&
            r !== null &&
            typeof r.id === "string" &&
            typeof r.query === "string" &&
            typeof r.label === "string"
        )
      : [];
    const presets: WatchPresets = {
      privateJets: Boolean(obj.presets?.privateJets),
      cargo: Boolean(obj.presets?.cargo),
      rareHeavy: obj.presets?.rareHeavy === undefined ? true : Boolean(obj.presets.rareHeavy)
    };
    const radiusKm =
      typeof obj.radiusKm === "number" && [50, 100, 150].includes(obj.radiusKm)
        ? obj.radiusKm
        : DEFAULT_WATCH.radiusKm;
    return { rules, presets, radiusKm };
  } catch {
    return DEFAULT_WATCH;
  }
}

export function useSpotterStore() {
  const [logbook, setLogbook] = useState<SpotterLogEntry[]>(readLogbook);
  const [watch, setWatch] = useState<WatchStorageShape>(readWatch);
  const [location, setLocation] = useState<SpotterLocation | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | "unsupported">(
    () =>
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported"
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(LOGBOOK_KEY, JSON.stringify(logbook));
    } catch {
      // Ignore storage quota errors
    }
  }, [logbook]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCH_KEY, JSON.stringify(watch));
    } catch {
      // Ignore storage quota errors
    }
  }, [watch]);

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocError("Perangkat tidak mendukung GPS.");
      return;
    }
    setLocLoading(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracyM: Math.round(pos.coords.accuracy)
        });
        setLocLoading(false);
      },
      (err) => {
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Aktifkan di pengaturan browser."
            : "Gagal membaca lokasi GPS saat ini."
        );
        setLocLoading(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
    );
  }, []);

  const clearLocation = useCallback(() => {
    setLocation(null);
    setLocError(null);
  }, []);

  const addSighting = useCallback(
    (
      flight: FlightRecord,
      route: string | null,
      aircraftType: string,
      airline: string,
      registration: string | null,
      note?: string
    ) => {
      const entry: SpotterLogEntry = {
        id: `${flight.hex}-${Date.now()}`,
        hex: flight.hex.toUpperCase(),
        registration,
        callsign: flight.callsign,
        flightNumber: flight.flightNumber,
        airline,
        aircraftType,
        route,
        altitudeFt: flight.altitudeFt,
        seenAt: Date.now(),
        lat: flight.lat,
        lon: flight.lon,
        note: note?.trim() || undefined
      };
      setLogbook((prev) => [entry, ...prev].slice(0, 500));
    },
    []
  );

  const removeSighting = useCallback((id: string) => {
    setLogbook((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const getSightingCount = useCallback(
    (hex: string, registration?: string | null) => {
      const h = hex.toUpperCase();
      const r = registration?.toUpperCase();
      return logbook.filter(
        (item) => item.hex === h || (r && item.registration?.toUpperCase() === r)
      ).length;
    },
    [logbook]
  );

  const addWatchRule = useCallback((rawQuery: string, customLabel?: string) => {
    const query = rawQuery.trim().toUpperCase();
    if (!query) return;
    setWatch((prev) => {
      if (prev.rules.some((r) => r.query === query)) return prev;
      return {
        ...prev,
        rules: [{ id: `w-${Date.now()}`, query, label: customLabel?.trim() || query }, ...prev.rules]
      };
    });
  }, []);

  const removeWatchRule = useCallback((id: string) => {
    setWatch((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== id)
    }));
  }, []);

  const isWatchingQuery = useCallback(
    (hex: string, registration?: string | null) => {
      const h = hex.toUpperCase();
      const r = registration?.toUpperCase();
      return watch.rules.some((rule) => rule.query === h || (r && rule.query === r));
    },
    [watch.rules]
  );

  const toggleWatchAircraft = useCallback(
    (hex: string, registration: string | null | undefined, label: string) => {
      const target = (registration || hex).trim().toUpperCase();
      setWatch((prev) => {
        const exists = prev.rules.find(
          (r) => r.query === hex.toUpperCase() || (registration && r.query === registration.toUpperCase())
        );
        if (exists) {
          return { ...prev, rules: prev.rules.filter((r) => r.id !== exists.id) };
        }
        return {
          ...prev,
          rules: [{ id: `w-${Date.now()}`, query: target, label }, ...prev.rules]
        };
      });
    },
    []
  );

  const togglePreset = useCallback((key: keyof WatchPresets) => {
    setWatch((prev) => ({
      ...prev,
      presets: { ...prev.presets, [key]: !prev.presets[key] }
    }));
  }, []);

  const setRadiusKm = useCallback((radiusKm: number) => {
    setWatch((prev) => ({ ...prev, radiusKm }));
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifPermission("unsupported");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  }, []);

  const exportLogbookCsv = useCallback(() => {
    triggerFileDownload(
      buildLogbookCsv(logbook),
      `skynusa-logbook-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8"
    );
  }, [logbook]);

  const exportLogbookJson = useCallback(() => {
    triggerFileDownload(
      JSON.stringify(logbook, null, 2),
      `skynusa-logbook-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    );
  }, [logbook]);

  return {
    logbook,
    watch,
    location,
    locLoading,
    locError,
    notifPermission,
    requestLocation,
    clearLocation,
    addSighting,
    removeSighting,
    getSightingCount,
    addWatchRule,
    removeWatchRule,
    isWatchingQuery,
    toggleWatchAircraft,
    togglePreset,
    setRadiusKm,
    requestNotificationPermission,
    exportLogbookCsv,
    exportLogbookJson
  };
}
