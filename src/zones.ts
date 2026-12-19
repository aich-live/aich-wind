// Rectangular buildings in wind-relative coordinates, EN 1991-1-4:2005+A1:2010.
// area is the loaded area of the element under consideration, independent of zoning.
import * as data from "./data.js";
import { hips, rect, type Patch, type Zone } from "./geometry.js";
import { positive, row } from "./math.js";

export type Building = { b: number; d: number; h: number; area: number };
export type Roof =
  | { kind: "flat"; parapet?: number }
  | { kind: "mono"; pitch: number; direction: 0 | 90 | 180 }
  | { kind: "duo" | "hip"; pitch: number; direction: 0 | 90 };

function edge({ b, d, h, area }: Building) {
  positive(area);
  positive(d);
  return Math.min(positive(b), 2 * positive(h));
}

// §7.2.2 Figures 7.4 and 7.5. Windward intermediate strips are at most b high.
export function wallZones(building: Building): Zone[] {
  const { b, d, h, area } = building;
  const e = edge(building);
  const c = row(data.walls, Math.max(0.25, h / d), area);
  const zones: Zone[] = [];
  function add(name: string, face: string, x: number, X: number, z = 0, ze = h) {
    if (X > x) zones.push({ name, face, ze, polygon: rect(x, z, X, ze), ...c["ABCDE".indexOf(name)]! });
  }
  for (const face of ["left", "right"]) {
    add("A", face, 0, Math.min(d, e / 5));
    add("B", face, e / 5, Math.min(d, e));
    add("C", face, e, d);
  }
  let z = 0;
  if (h / b > 10000) throw new RangeError("outside low-rise geometry");
  while (z < h) {
    const top = h - z <= b ? h : Math.min(z + b, h - b > z && z > 0 ? h - b : z + b);
    add("D", "front", 0, b, z, top);
    z = top;
  }
  add("E", "rear", 0, b);
  return zones;
}

// §§7.2.3–5 Figures 7.6–8
function patches({ b, d }: Building, roof: Roof, e: number): Patch[] {
  const result: Patch[] = [];
  const mono = roof.kind === "mono";
  const across = roof.kind !== "flat" && roof.direction === 0 && !mono;
  const split = roof.kind === "duo" && roof.direction === 90;
  const side = mono && roof.direction === 90;
  const end = across ? d / 2 : d;
  const s = Math.min(end, e / 10);
  const t = across || (mono && !side) ? end : Math.min(d, e / 2);
  function add(name: string, x: number, X: number, y = 0, Y = b, face = "front") {
    if (X <= x) return;
    if (split && y < b / 2 && Y > b / 2) {
      add(name, x, X, y, b / 2);
      add(name, x, X, b / 2, Y, "rear");
      return;
    }
    const panel = split && y >= b / 2 ? "rear" : face;
    result.push({ name, face: panel, polygon: rect(x, y, X, Y) });
  }
  add(side ? "Flow" : "F", 0, s, 0, e / 4);
  add(side ? "Fup" : "F", 0, s, b - e / 4, b);
  add("G", 0, s, e / 4, b - e / 4);
  add("H", s, t);
  if (across) {
    const j = Math.min(d, d / 2 + s);
    add("J", d / 2, j, 0, b, "rear");
    add("I", j, d, 0, b, "rear");
  } else add("I", t, d);
  return result;
}

type Coefficients = ReturnType<typeof row>;
function cases(roof: Roof, h: number, a: number): [string[], Coefficients[]] {
  const names = ["F", "G", "H", "I"];
  if (roof.kind === "flat") {
    const c = row(data.flat, (roof.parapet ?? 0) / h, a);
    return [names, [c.slice(0, 4), [...c.slice(0, 3), c[4]!]]];
  }
  const { pitch: p, direction: w, kind: k } = roof;
  if (w !== 0 && w !== 90 && !(k === "mono" && w === 180)) throw new RangeError("direction");
  if (k === "mono" && w === 180) return [names, [row(data.back, p, a)]];
  if (k === "mono" && w === 90) return [["Fup", "Flow", "G", "H", "I"], [row(data.monoSide, p, a)]];
  if (k === "duo" && Math.abs(p) < 5) throw new RangeError("use flat roof");
  if (k === "duo" && w === 90) return [names, [row(data.duoSide, p, a)]];
  if (k === "duo" && p < 0) {
    const c = row(data.trough, p, a);
    return [
      [...names, "J"],
      [c.slice(0, 5), [...c.slice(0, 3), ...c.slice(5)]],
    ];
  }
  const c = row(k === "hip" ? data.hipFront : data.front, p, a);
  const fronts = p <= 45 ? [c.slice(0, 3), c.slice(3)] : [c.slice(3)];
  if (k === "mono") return [names, fronts];
  if (k === "hip") {
    const rest = row(data.hip, p, a);
    return [[...names, "J", "K", "L", "M", "N"], fronts.map((f) => f.concat(rest))];
  }
  const r = row(data.lee, p, a);
  const rears = p <= 45 ? [r.slice(0, 2), r.slice(2)] : [r.slice(0, 2)];
  return [[...names, "J"], fronts.flatMap((f) => rears.map((v) => f.concat(v)))];
}

// Return complete simultaneous patterns, including both signs where tabulated.
export function roofZones(building: Building, roof: Roof): Zone[][] {
  const e = edge(building);
  const { b, d, h, area } = building;
  const [names, patterns] = cases(roof, h, area);
  const ze = roof.kind === "flat" ? h + (roof.parapet ?? 0) : h;
  const parts = roof.kind === "hip" ? hips(b, d, e, roof.direction === 90) : patches(building, roof, e);
  return patterns.map((c) => parts.map((part) => ({ ...part, ze, ...c[names.indexOf(part.name)]! })));
}
