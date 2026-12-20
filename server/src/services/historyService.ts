import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FlightRecord, TrackPoint } from "../types.js";

/** [hex, lat, lon, altitudeFt, groundSpeedKts, track, verticalRateFpm] */
export type HistoryTuple = [string, number, number, number, number, number, number];

export interface HistoryFrame {
  t: number;
  f: HistoryTuple[];
}

const RETENTION_MS = 3 * 60 * 60 * 1000;
export const FRAME_INTERVAL_MS = 20_000;
const SAVE_INTERVAL_MS = 60_000;
const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "skynusa-data")
  : path.resolve(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "history.json");

let frames: HistoryFrame[] = [];
const metaByHex = new Map<string, FlightRecord>();
let lastFrameAt = 0;
let dirty = false;

/** Stores one compact snapshot of real (never simulated) traffic. Returns true if a frame was kept. */
export function recordFrame(flights: FlightRecord[], nowMs: number): boolean {
  if (flights.length === 0) return false;
  if (nowMs - lastFrameAt < FRAME_INTERVAL_MS - 2_000) return false;
  lastFrameAt = nowMs;

  frames.push({
    t: nowMs,
    f: flights.map((x) => [
      x.hex,
      x.lat,
      x.lon,
      x.altitudeFt,
      x.groundSpeedKts,
      x.track,
      x.verticalRateFpm
    ])
  });
  for (const x of flights) metaByHex.set(x.hex, x);

  const cutoff = nowMs - RETENTION_MS;
  while (frames.length > 0 && frames[0].t < cutoff) frames.shift();
  dirty = true;
  if (frames.length === 2) {
    void saveHistory();
  }
  return true;
}

export function sliceHistory(
  minutes: number,
  inside: (lat: number, lon: number) => boolean
): { from: number; to: number; frames: HistoryFrame[]; hexes: Set<string> } {
  if (frames.length === 0) return { from: 0, to: 0, frames: [], hexes: new Set() };
  const to = frames[frames.length - 1].t;
  const from = Math.max(frames[0].t, to - minutes * 60_000);
  const out: HistoryFrame[] = [];
  const hexes = new Set<string>();
  for (const fr of frames) {
    if (fr.t < from) continue;
    const f = fr.f.filter((tuple) => inside(tuple[1], tuple[2]));
    for (const tuple of f) hexes.add(tuple[0]);
    out.push({ t: fr.t, f });
  }
  return { from, to, frames: out, hexes };
}

export function getHistoryMeta(hex: string): FlightRecord | undefined {
  return metaByHex.get(hex);
}

export function updateHistoryMeta(hex: string, partial: Partial<FlightRecord>): void {
  const existing = metaByHex.get(hex);
  if (existing) {
    metaByHex.set(hex, { ...existing, ...partial });
    dirty = true;
  }
}

export function getAircraftTrack(hex: string, maxMinutes = 180): TrackPoint[] {
  const key = hex.trim().toUpperCase();
  if (frames.length === 0) return [];
  const latest = frames[frames.length - 1].t;
  const cutoff = latest - maxMinutes * 60_000;
  const out: TrackPoint[] = [];
  for (const fr of frames) {
    if (fr.t < cutoff) continue;
    for (const tuple of fr.f) {
      if (tuple[0] === key) {
        out.push({
          ts: fr.t,
          lat: tuple[1],
          lon: tuple[2],
          altitudeFt: tuple[3],
          speedKts: tuple[4],
          track: tuple[5]
        });
        break;
      }
    }
  }
  return out;
}

export function getHistoryStats(): { frames: number; from: number; to: number; intervalMs: number } {
  return {
    frames: frames.length,
    from: frames[0]?.t ?? 0,
    to: frames[frames.length - 1]?.t ?? 0,
    intervalMs: FRAME_INTERVAL_MS
  };
}

async function saveHistory(): Promise<void> {
  if (!dirty) return;
  dirty = false;
  const used = new Set<string>();
  for (const fr of frames) for (const tuple of fr.f) used.add(tuple[0]);
  for (const hex of metaByHex.keys()) if (!used.has(hex)) metaByHex.delete(hex);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${DATA_FILE}.tmp`;
    await writeFile(tmpFile, JSON.stringify({ frames, meta: [...metaByHex.values()] }), {
      encoding: "utf8",
      mode: 0o600
    });
    await rename(tmpFile, DATA_FILE);
  } catch {
    dirty = true;
  }
}

async function loadHistory(): Promise<void> {
  try {
    const raw = JSON.parse(await readFile(DATA_FILE, "utf8")) as {
      frames?: unknown;
      meta?: unknown;
    };
    const cutoff = Date.now() - RETENTION_MS;
    const rawFrames = Array.isArray(raw.frames) ? (raw.frames as HistoryFrame[]) : [];
    const rawMeta = Array.isArray(raw.meta) ? (raw.meta as FlightRecord[]) : [];
    frames = rawFrames.filter(
      (fr) => fr && typeof fr.t === "number" && fr.t >= cutoff && Array.isArray(fr.f)
    );
    for (const m of rawMeta) {
      if (m && typeof m.hex === "string") metaByHex.set(m.hex, m);
    }
    lastFrameAt = frames[frames.length - 1]?.t ?? 0;
  } catch {
    // No saved history yet
  }
}

export async function flushHistory(): Promise<void> {
  await saveHistory();
}

export async function startHistoryPersistence(): Promise<void> {
  await loadHistory();
  setInterval(() => {
    void saveHistory();
  }, SAVE_INTERVAL_MS).unref();
}
