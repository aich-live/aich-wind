// Wind actions in SI units, EN 1991-1-4:2005+A1:2010.
// All site-specific factors are evaluated by the caller at the reference height.
import pow from "@stdlib/math-base-special-pow";
import ln from "@stdlib/math-base-special-ln";
import { terrain, openings } from "./data.js";
import { positive, mix } from "./math.js";
export { wallZones, roofZones, type Roof, type Building } from "./zones.js";
export { areaCoefficient } from "./math.js";
export type { Zone, Point } from "./geometry.js";

export type Terrain = keyof typeof terrain;

// §4.2 (4.1)
export function basicVelocity(vb0: number, cdir: number, cseason: number) {
  return positive(cdir) * positive(cseason) * positive(vb0);
}

// §§4.3–4.5, (4.3)–(4.5), (4.7)–(4.10)
export function exposure(vb: number, z: number, category: Terrain, co = 1, kI = 1, rho = 1.25) {
  if (!Object.hasOwn(terrain, category) || !(z >= 0 && z <= 200)) throw new RangeError("terrain or z");
  const [z0, zmin] = terrain[category];
  const kr = 0.19 * pow(z0 / 0.05, 0.07);
  const profile = ln(Math.max(z, zmin) / z0);
  const cr = kr * profile;
  const Iv = positive(kI) / (positive(co) * profile);
  const vm = cr * co * positive(vb);
  const ce = (1 + 7 * Iv) * cr * co * cr * co;
  const qp = ce * 0.5 * positive(rho) * vb * vb;
  return { z0, zmin, kr, cr, Iv, vm, ce, qp };
}

// §7.2.9(6), non-dominant openings only.
export function internalPressure(hOverD: number, mu?: number): number[] {
  positive(hOverD);
  if (mu === undefined) return [0.2, -0.3];
  const [[start, p], [a, q], [b, r]] = openings;
  if (!(mu >= start && mu <= 1)) throw new RangeError("mu outside Figure 7.13");
  const low = mix(p, q, (mu - start) / (a - start));
  const high = mix(p, r, (mu - start) / (b - start));
  return [mix(low, high, (hOverD - 0.25) / 0.75)];
}

// §5.2 (5.1)–(5.2), common reference pressure. Also applies between two openings.
export function netPressure(qp: number, cpe: number, cpi: number) {
  if (![qp, cpe, cpi].every(Number.isFinite) || qp < 0) throw new RangeError("pressure inputs");
  return qp * (cpe - cpi);
}
export const openingDifference = netPressure;

// §7.2.2(3), simultaneous D and E only
export function wallCorrelation(hOverD: number) {
  return mix(0.85, 1, (positive(hOverD) - 1) / 4);
}

// §5.3 (5.3). Pass the effective D minus E coefficient for the wall resultant.
export function overallForce(qp: number, cf: number, area: number, cscd = 1, correlation = 1) {
  if (!(correlation > 0 && correlation <= 1)) throw new RangeError("correlation");
  return positive(cscd) * netPressure(qp, cf, 0) * positive(area) * correlation;
}
