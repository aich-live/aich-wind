// Interpolate loaded area and table rows separately.
// Table inputs outside the published range are rejected.
import log10 from "@stdlib/math-base-special-log10";
import type { Cell, Table } from "./data.js";

export function positive(x: number): number {
  if (!Number.isFinite(x) || x <= 0) throw new RangeError("expected positive finite number");
  return x;
}

export function mix(a: number, b: number, t: number): number {
  return t <= 0 ? a : t >= 1 ? b : a + (b - a) * t;
}

// §7.2.1 Figure 7.2
export function areaCoefficient(cpe1: number, cpe10: number, area: number): number {
  if (![cpe1, cpe10].every(Number.isFinite)) throw new RangeError("cpe");
  return mix(cpe1, cpe10, log10(positive(area)));
}

function pair(cell: Cell): readonly [number, number] {
  return typeof cell === "number" ? [cell, cell] : cell;
}

export type Coefficient = { cpe1: number; cpe10: number; cpe: number };

export function row(table: Table, x: number, area: number): Coefficient[] {
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
  const lo = keys.filter((k) => k <= x).pop();
  const hi = keys.find((k) => k >= x);
  if (lo === undefined || hi === undefined) throw new RangeError("outside coefficient table");
  const t = hi === lo ? 0 : (x - lo) / (hi - lo);
  return table[lo]!.map((v, i) => {
    const [a, b] = pair(v);
    const [c, d] = pair(table[hi]![i]!);
    const cpe1 = mix(b, d, t);
    const cpe10 = mix(a, c, t);
    return { cpe1, cpe10, cpe: areaCoefficient(cpe1, cpe10, area) };
  });
}
