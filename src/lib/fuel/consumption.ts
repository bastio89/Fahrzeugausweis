export const FUEL_UNITS = ["l", "kwh", "kg"] as const;
export type FuelUnit = (typeof FUEL_UNITS)[number];

/** Unit suggested for a new entry, from the vehicle's fuel type. */
export function defaultFuelUnit(fuelType: string | null): FuelUnit {
  if (fuelType === "elektrisch") return "kwh";
  if (fuelType === "gas" || fuelType === "wasserstoff") return "kg";
  return "l";
}

export type FuelPoint = {
  id: string;
  date: string;
  odometerKm: number;
  quantity: number;
  unit: FuelUnit;
  totalChf: number;
  fullTank: boolean;
};

export type ConsumptionSegment = {
  /** The full-tank entry that closes the segment. */
  id: string;
  date: string;
  unit: FuelUnit;
  km: number;
  quantity: number;
  totalChf: number;
  /** Litres or kWh per 100 km. */
  per100: number;
};

function byOdometer(a: FuelPoint, b: FuelPoint) {
  return a.odometerKm - b.odometerKm || a.date.localeCompare(b.date);
}

/**
 * Full-tank method: everything filled after one full tank, up to and including the
 * next full tank, was used on the distance between the two. Partial fills are added to
 * the next full tank; fills before the first full tank cannot be attributed.
 * Each unit (litres, kWh, kg) is calculated separately, e.g. for plug-in hybrids.
 */
export function consumptionSegments(entries: FuelPoint[]): ConsumptionSegment[] {
  const out: ConsumptionSegment[] = [];
  for (const unit of FUEL_UNITS) {
    let lastFullKm: number | null = null;
    let qty = 0;
    let chf = 0;
    for (const e of entries.filter((x) => x.unit === unit).sort(byOdometer)) {
      if (lastFullKm === null) {
        if (e.fullTank) lastFullKm = e.odometerKm;
        continue;
      }
      qty += e.quantity;
      chf += e.totalChf;
      if (!e.fullTank) continue;
      const km = e.odometerKm - lastFullKm;
      if (km > 0) {
        out.push({ id: e.id, date: e.date, unit, km, quantity: qty, totalChf: chf, per100: (qty / km) * 100 });
      }
      lastFullKm = e.odometerKm;
      qty = 0;
      chf = 0;
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export type FuelStats = {
  unit: FuelUnit;
  /** Distance-weighted average over all complete segments. */
  avgPer100: number | null;
  lastPer100: number | null;
  /** Average price per litre / kWh over all entries. */
  pricePerUnit: number | null;
  /** Energy cost per 100 km over all complete segments. */
  costPer100Km: number | null;
  totalChf: number;
  totalQuantity: number;
  entries: number;
};

export function fuelStats(entries: FuelPoint[], segments = consumptionSegments(entries)): FuelStats[] {
  const stats: FuelStats[] = [];
  for (const unit of FUEL_UNITS) {
    const es = entries.filter((e) => e.unit === unit);
    if (!es.length) continue;
    const segs = segments.filter((s) => s.unit === unit);
    const km = segs.reduce((n, s) => n + s.km, 0);
    const segQty = segs.reduce((n, s) => n + s.quantity, 0);
    const segChf = segs.reduce((n, s) => n + s.totalChf, 0);
    const totalQuantity = es.reduce((n, e) => n + e.quantity, 0);
    const totalChf = es.reduce((n, e) => n + e.totalChf, 0);
    stats.push({
      unit,
      avgPer100: km > 0 ? (segQty / km) * 100 : null,
      lastPer100: segs.length ? segs[segs.length - 1].per100 : null,
      pricePerUnit: totalQuantity > 0 ? totalChf / totalQuantity : null,
      costPer100Km: km > 0 ? (segChf / km) * 100 : null,
      totalChf,
      totalQuantity,
      entries: es.length,
    });
  }
  return stats;
}
