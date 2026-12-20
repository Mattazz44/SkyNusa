import { useEffect, useState } from "react";

interface RainViewerMapsResponse {
  host?: string;
  radar?: {
    past?: Array<{ time: number; path: string }>;
  };
}

export interface WeatherRadarState {
  tileUrl: string | null;
  updatedLabel: string | null;
  loading: boolean;
  error: boolean;
}

const REFRESH_MS = 5 * 60_000;

export function useWeatherRadar(enabled: boolean): WeatherRadarState {
  const [state, setState] = useState<WeatherRadarState>({
    tileUrl: null,
    updatedLabel: null,
    loading: false,
    error: false
  });

  useEffect(() => {
    if (!enabled) {
      setState((prev) => ({ ...prev, loading: false, error: false }));
      return;
    }

    let cancelled = false;
    const load = async () => {
      setState((prev) => ({ ...prev, loading: prev.tileUrl === null, error: false }));
      try {
        const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RainViewerMapsResponse;
        const past = data.radar?.past;
        const host = data.host;
        const latest = Array.isArray(past) && past.length > 0 ? past[past.length - 1] : null;
        if (!host || !latest?.path) throw new Error("No radar frame");

        // Universal Blue color scheme (2), smooth + snow (1_1)
        const tileUrl = `${host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`;
        const updatedLabel = new Date(latest.time * 1000).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit"
        });
        if (!cancelled) {
          setState({ tileUrl, updatedLabel, loading: false, error: false });
        }
      } catch {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: true
          }));
        }
      }
    };

    void load();
    const id = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [enabled]);

  return state;
}
