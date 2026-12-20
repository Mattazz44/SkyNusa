import { useCallback, useEffect, useRef, useState } from "react";
import type {
  FlightRecord,
  SpotterLocation,
  WatchAlertItem,
  WatchPresets,
  WatchRule
} from "../types/flight";
import { haversineKm, isRareHeavy } from "../utils/spotter";

const DEDUPE_MS = 30 * 60_000;

interface UseWatchlistAlertsParams {
  flights: FlightRecord[];
  active: boolean;
  selectedHex: string | null;
  location: SpotterLocation | null;
  rules: WatchRule[];
  presets: WatchPresets;
  radiusKm: number;
  notifPermission: NotificationPermission | "unsupported";
}

export function useWatchlistAlerts({
  flights,
  active,
  selectedHex,
  location,
  rules,
  presets,
  radiusKm,
  notifPermission
}: UseWatchlistAlertsParams) {
  const [toast, setToast] = useState<WatchAlertItem | null>(null);
  const alertedMapRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback(() => setToast(null), []);

  // Auto-dismiss alert toast after 9 seconds so it never lingers over the map
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 9000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!active || flights.length === 0) return;
    const hasCustom = rules.length > 0;
    const hasPreset = Boolean(location && (presets.privateJets || presets.cargo || presets.rareHeavy));
    if (!hasCustom && !hasPreset) return;

    const activeUpper = selectedHex?.toUpperCase() ?? null;
    const now = Date.now();
    for (const flight of flights) {
      // Never pop a redundant toast for the flight the user is already inspecting
      if (activeUpper && flight.hex.toUpperCase() === activeUpper) {
        alertedMapRef.current.set(flight.hex, now);
        continue;
      }
      const last = alertedMapRef.current.get(flight.hex);
      if (last && now - last < DEDUPE_MS) continue;

      const dist = location
        ? Math.round(haversineKm(location.lat, location.lon, flight.lat, flight.lon))
        : null;

      let matchedReason: string | null = null;
      const haystack = [
        flight.hex,
        flight.registration ?? "",
        flight.rawCallsign,
        flight.callsign,
        flight.flightNumber ?? "",
        flight.aircraftIcaoType ?? "",
        flight.aircraftType,
        flight.airline
      ]
        .join(" ")
        .toUpperCase();

      for (const rule of rules) {
        if (haystack.includes(rule.query)) {
          if (!location || dist === null || dist <= radiusKm * 2) {
            matchedReason = `Pantau: ${rule.label}`;
            break;
          }
        }
      }

      if (!matchedReason && location && dist !== null && dist <= radiusKm) {
        if (presets.rareHeavy && isRareHeavy(flight)) {
          matchedReason = `Tipe langka di dekat Anda (${dist} km)`;
        } else if (presets.privateJets && flight.flightKind === "privat") {
          matchedReason = `Jet pribadi di dekat Anda (${dist} km)`;
        } else if (presets.cargo && flight.flightKind === "kargo") {
          matchedReason = `Kargo di dekat Anda (${dist} km)`;
        }
      }

      if (!matchedReason) continue;

      alertedMapRef.current.set(flight.hex, now);
      const title = `${flight.flightNumber || flight.callsign}${flight.registration ? ` • ${flight.registration}` : ""}`;
      const subtitle = `${flight.airline} — ${matchedReason}`;
      const item: WatchAlertItem = {
        id: `${flight.hex}-${now}`,
        hex: flight.hex,
        title,
        subtitle,
        distanceKm: dist,
        timestamp: now
      };
      setToast(item);

      if (notifPermission === "granted" && "Notification" in window) {
        try {
          new Notification(`SkyNusa: ${title}`, {
            body: subtitle,
            tag: `skynusa-${flight.hex}`
          });
        } catch {
          // Ignore environments blocking Notification constructor
        }
      }
      // Show at most one alert toast per polling cycle
      break;
    }
  }, [active, flights, location, rules, presets, radiusKm, notifPermission]);

  return { toast, dismissToast };
}
