import Fastify from "fastify";
import cors from "@fastify/cors";
import {
  getAirportBoard,
  getAirportsSummary,
  getFlightsSnapshot,
  getHistoryPayload
} from "./services/adsbAggregator.js";
import { getAircraftDetail } from "./services/aircraftDetailService.js";
import { flushHistory, getHistoryStats, startHistoryPersistence } from "./services/historyService.js";

const parsedPort = Number(process.env.PORT || 3001);
const PORT = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3001;
const HOST = process.env.HOST || (process.env.VERCEL ? "0.0.0.0" : "127.0.0.1");

// Restrict CORS to explicit allowlist (comma-separated CORS_ORIGINS env var) or localhost in dev
const configuredOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Bounded sliding-window per-IP rate limiters (global 120/min, expensive detail lookups 30/min)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 120;
const DETAIL_RATE_LIMIT_MAX = 30;
const RATE_LIMIT_MAX_BUCKETS = 1_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  key: string,
  maxRequests: number,
  now: number
): { allowed: boolean; retryAfterSec: number } {
  if (rateBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [k, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) rateBuckets.delete(k);
    }
    // Hard cap if still saturated under flood
    if (rateBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey) rateBuckets.delete(oldestKey);
    }
  }

  let entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateBuckets.set(key, entry);
    return { allowed: true, retryAfterSec: 0 };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function parseTrustProxy(): boolean | ((address: string, hop: number) => boolean) {
  const raw = process.env.TRUST_PROXY?.trim().toLowerCase();
  if (!raw) {
    // Vercel sits behind 1 trusted edge proxy hop
    return process.env.VERCEL ? (_addr, hop) => hop <= 1 : false;
  }
  if (raw === "false" || raw === "0") return false;
  if (raw === "true") return (_addr, hop) => hop <= 1;
  const hops = Number(raw);
  if (Number.isInteger(hops) && hops >= 1 && hops <= 5) {
    return (_addr, hop) => hop <= hops;
  }
  return false;
}

const app = Fastify({
  trustProxy: parseTrustProxy(),
  logger: {
    level: process.env.LOG_LEVEL || "info"
  },
  bodyLimit: 16_384,
  routerOptions: {
    maxParamLength: 64
  }
});

async function start(): Promise<void> {
  await app.register(cors, {
    origin: (origin, cb) => {
      // Allow non-browser / same-origin requests without an Origin header
      if (!origin) return cb(null, true);
      if (configuredOrigins.length > 0) {
        return cb(null, configuredOrigins.includes(origin));
      }
      return cb(null, LOCAL_DEV_ORIGIN_RE.test(origin));
    },
    methods: ["GET", "OPTIONS"]
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("Permissions-Policy", "camera=(), microphone=(), payment=()");
    reply.header("Cross-Origin-Resource-Policy", "same-site");
    return payload;
  });

  app.addHook("onRequest", async (request, reply) => {
    if (request.url === "/api/health") return;
    const now = Date.now();
    const ip = request.ip || "unknown";
    const globalLimit = checkRateLimit(`g:${ip}`, RATE_LIMIT_MAX, now);
    if (!globalLimit.allowed) {
      reply.header("Retry-After", String(globalLimit.retryAfterSec));
      reply.code(429);
      return reply.send({ error: "Terlalu banyak permintaan. Coba beberapa saat lagi." });
    }
    if (request.url.startsWith("/api/aircraft/")) {
      const detailLimit = checkRateLimit(`d:${ip}`, DETAIL_RATE_LIMIT_MAX, now);
      if (!detailLimit.allowed) {
        reply.header("Retry-After", String(detailLimit.retryAfterSec));
        reply.code(429);
        return reply.send({ error: "Batas permintaan detail pesawat tercapai. Tunggu sebentar." });
      }
    }
  });

  app.setErrorHandler((err, _request, reply) => {
    app.log.error(err);
    if (reply.sent) return;
    reply.code(500).send({ error: "Terjadi kesalahan internal server." });
  });

  app.get("/api/health", async () => {
    return {
      status: "ok",
      service: "skynusa-telemetry-proxy",
      timestamp: Date.now()
    };
  });

  app.get<{ Querystring: { mode?: string; region?: string } }>("/api/flights", async (request, reply) => {
    const mode = request.query.mode === "riwayat" ? "riwayat" : "live";
    const region = request.query.region === "sea" ? "sea" : "id";
    const payload = await getFlightsSnapshot(mode, region);
    reply.header("Cache-Control", mode === "live" ? "public, max-age=5" : "no-store");
    return payload;
  });

  app.get<{ Querystring: { region?: string } }>("/api/history/meta", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    return getHistoryStats();
  });

  app.get<{ Querystring: { region?: string; minutes?: string } }>(
    "/api/history",
    async (request, reply) => {
      const region = request.query.region === "sea" ? "sea" : "id";
      const parsedMin = Number(request.query.minutes);
      const minutes = Number.isFinite(parsedMin) ? Math.min(180, Math.max(1, Math.round(parsedMin))) : 30;
      reply.header("Cache-Control", "no-store");
      return getHistoryPayload(region, minutes);
    }
  );

  app.get<{ Querystring: { region?: string } }>("/api/airports", async (request, reply) => {
    const region = request.query.region === "sea" ? "sea" : "id";
    reply.header("Cache-Control", "public, max-age=10");
    return { airports: getAirportsSummary(region) };
  });

  app.get<{ Params: { iata: string }; Querystring: { region?: string } }>(
    "/api/airport/:iata",
    async (request, reply) => {
      const code = request.params.iata?.trim().toUpperCase();
      if (!code || !/^[A-Z]{3,4}$/.test(code)) {
        reply.code(400);
        return { error: "Kode bandara tidak valid." };
      }
      const region = request.query.region === "sea" ? "sea" : "id";
      const board = getAirportBoard(code, region);
      if (!board) {
        reply.code(404);
        return { error: "Bandara tidak ditemukan." };
      }
      reply.header("Cache-Control", "public, max-age=5");
      return board;
    }
  );

  app.get<{ Params: { hex: string }; Querystring: { callsign?: string } }>(
    "/api/aircraft/:hex",
    async (request, reply) => {
      const { hex } = request.params;
      if (!hex || !/^[0-9a-fA-F]{4,8}$/.test(hex.trim())) {
        reply.code(400);
        return { error: "Format kode pesawat tidak valid." };
      }
      const rawCs = typeof request.query.callsign === "string"
        ? request.query.callsign.replace(/\s+/g, "").toUpperCase()
        : "";
      const safeCallsign = /^[A-Z0-9-]{2,12}$/.test(rawCs) ? rawCs : undefined;
      const detail = await getAircraftDetail(hex, safeCallsign);
      reply.header("Cache-Control", detail.photo ? "public, max-age=300" : "no-store");
      return detail;
    }
  );

  await startHistoryPersistence();
  await app.listen({ port: PORT, host: HOST });
  app.log.info(`SkyNusa backend listening at http://${HOST}:${PORT}`);

  // Background recorder: runs on persistent servers; skipped on ephemeral serverless runtimes
  if (process.env.RECORD_HISTORY !== "off" && !process.env.VERCEL) {
    const record = () => {
      void getFlightsSnapshot("live", "sea").catch(() => undefined);
    };
    setTimeout(record, 3_000);
    setInterval(record, 20_000).unref();
  }

  // Graceful shutdown: flush recorded real ADS-B history so restart doesn't lose frames
  const shutdown = () => {
    void flushHistory().finally(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
