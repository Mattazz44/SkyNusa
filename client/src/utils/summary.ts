import type { AirspaceSummary, FlightRecord } from "../types/flight";

export function computeSummary(flights: FlightRecord[]): AirspaceSummary {
  const total = flights.length;
  let domesticCount = 0;
  let cargoCount = 0;
  let privateCount = 0;
  let altSum = 0;
  const corridors = new Map<string, number>();

  for (const f of flights) {
    if (f.category === "domestik") domesticCount += 1;
    if (f.flightKind === "kargo") cargoCount += 1;
    if (f.flightKind === "privat") privateCount += 1;
    altSum += f.altitudeFt;
    if (f.originIata && f.destinationIata) {
      const pair = [f.originIata, f.destinationIata].sort().join(" → ");
      corridors.set(pair, (corridors.get(pair) ?? 0) + 1);
    }
  }

  let busiestRoute = "";
  let busiestCount = 0;
  for (const [route, count] of corridors) {
    if (count > busiestCount) {
      busiestRoute = route;
      busiestCount = count;
    }
  }

  const domesticPercent = total > 0 ? Math.round((domesticCount / total) * 100) : 0;
  return {
    total,
    domesticCount,
    internationalCount: total - domesticCount,
    cargoCount,
    privateCount,
    domesticPercent,
    internationalPercent: total > 0 ? 100 - domesticPercent : 0,
    averageAltitudeFt: total > 0 ? Math.round(altSum / total / 100) * 100 : 0,
    busiestCorridor: { route: busiestRoute, count: busiestCount }
  };
}
