import { useEffect, useMemo, useState } from "react";
import type { FlightRecord, HistoryResponse, HistoryTuple, Region } from "../types/flight";
import { fetchHistory } from "../utils/api";

export const PLAYBACK_SPEEDS = [10, 30, 60] as const;
export const HISTORY_WINDOWS = [30, 60, 180] as const;
export type HistoryWindowMinutes = (typeof HISTORY_WINDOWS)[number];

export interface HistoryPlayback {
  loading: boolean;
  error: boolean;
  ready: boolean;
  minutesRecorded: number;
  windowMinutes: HistoryWindowMinutes;
  from: number;
  to: number;
  playhead: number;
  playing: boolean;
  speed: number;
  flights: FlightRecord[];
  /** Real-clock anchor (unused while timeScale is 0 because positions interpolate directly). */
  snapshotAt: number;
  timeScale: number;
  seek: (t: number) => void;
  togglePlay: () => void;
  setSpeed: (speed: number) => void;
  setWindowMinutes: (minutes: HistoryWindowMinutes) => void;
  reload: () => void;
}

const EMPTY: FlightRecord[] = [];

function interpolateTrack(degA: number, degB: number, frac: number): number {
  const diff = ((((degB - degA) % 360) + 540) % 360) - 180;
  return Math.round((((degA + diff * frac) % 360) + 360) % 360);
}

const TICK_MS = 250;
const AUTO_POLL_EMPTY_MS = 15_000;

export function useHistoryPlayback(active: boolean, region: Region): HistoryPlayback {
  const [windowMinutes, setWindowMinutes] = useState<HistoryWindowMinutes>(30);
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(30);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetchHistory(region, windowMinutes, controller.signal)
      .then((d) => {
        setData(d);
        setPlayhead(d.from);
        setPlaying(d.frames.length >= 2);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [active, region, windowMinutes, reloadKey]);

  const ready = Boolean(data && data.frames.length >= 2);

  // Automatically check again while waiting for the first 2 recorded ADS-B frames
  useEffect(() => {
    if (!active || loading || error || ready) return;
    const id = window.setTimeout(() => {
      setReloadKey((k) => k + 1);
    }, AUTO_POLL_EMPTY_MS);
    return () => window.clearTimeout(id);
  }, [active, loading, error, ready]);

  useEffect(() => {
    if (!active || !playing || !data || !ready) return;
    const id = window.setInterval(() => {
      setPlayhead((p) => Math.min(data.to, p + TICK_MS * speed));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, playing, data, ready, speed]);

  useEffect(() => {
    if (data && ready && playhead >= data.to) setPlaying(false);
  }, [playhead, data, ready]);

  const frameIdx = useMemo(() => {
    if (!data || !ready) return -1;
    let idx = 0;
    for (let i = 0; i < data.frames.length; i += 1) {
      if (data.frames[i].t <= playhead) idx = i;
      else break;
    }
    return idx;
  }, [data, ready, playhead]);

  // Index the next frame once per frame transition so 250ms ticks stay O(N)
  const nextFrameMap = useMemo(() => {
    if (!data || frameIdx < 0 || frameIdx + 1 >= data.frames.length) return null;
    const map = new Map<string, HistoryTuple>();
    for (const tuple of data.frames[frameIdx + 1].f) {
      map.set(tuple[0], tuple);
    }
    return map;
  }, [data, frameIdx]);

  const flights = useMemo(() => {
    if (!data || frameIdx < 0) return EMPTY;
    const frame = data.frames[frameIdx];
    const nextFrame = frameIdx + 1 < data.frames.length ? data.frames[frameIdx + 1] : null;
    const rawFrac =
      nextFrame && nextFrame.t > frame.t
        ? (playhead - frame.t) / (nextFrame.t - frame.t)
        : 0;
    const frac = Math.max(0, Math.min(1, rawFrac));
    const frameTime = nextFrame ? Math.round(frame.t + (nextFrame.t - frame.t) * frac) : frame.t;

    const out: FlightRecord[] = [];
    for (const [hex, lat, lon, altitudeFt, groundSpeedKts, track, verticalRateFpm] of frame.f) {
      const meta = data.meta[hex];
      if (!meta) continue;
      const next = nextFrameMap?.get(hex);
      const canLerp =
        next !== undefined &&
        frac > 0 &&
        Math.abs(next[1] - lat) < 1.5 &&
        Math.abs(next[2] - lon) < 1.5;

      out.push({
        ...meta,
        lat: canLerp ? Math.round((lat + (next[1] - lat) * frac) * 10000) / 10000 : lat,
        lon: canLerp ? Math.round((lon + (next[2] - lon) * frac) * 10000) / 10000 : lon,
        altitudeFt: canLerp ? Math.round(altitudeFt + (next[3] - altitudeFt) * frac) : altitudeFt,
        groundSpeedKts: canLerp
          ? Math.round(groundSpeedKts + (next[4] - groundSpeedKts) * frac)
          : groundSpeedKts,
        track: canLerp ? interpolateTrack(track, next[5], frac) : track,
        verticalRateFpm: canLerp
          ? Math.round(verticalRateFpm + (next[6] - verticalRateFpm) * frac)
          : verticalRateFpm,
        updatedAt: frameTime
      });
    }
    return out;
  }, [data, frameIdx, nextFrameMap, playhead]);

  return {
    loading,
    error,
    ready,
    minutesRecorded: data && data.to > data.from ? Math.round((data.to - data.from) / 60_000) : 0,
    windowMinutes,
    from: data?.from ?? 0,
    to: data?.to ?? 0,
    playhead,
    playing,
    speed,
    flights,
    snapshotAt: playhead,
    timeScale: 0,
    seek: (t) => {
      setPlayhead(t);
    },
    togglePlay: () => {
      if (!data) return;
      if (playhead >= data.to) setPlayhead(data.from);
      setPlaying((p) => !p);
    },
    setSpeed,
    setWindowMinutes,
    reload: () => setReloadKey((k) => k + 1)
  };
}
