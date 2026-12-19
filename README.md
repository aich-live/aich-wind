# aich-wind 0.1.0

Wind pressures for rectangular low-rise buildings (roughly 15 m or lower) using the recommended
values in EN 1991-1-4:2005+A1:2010. ESM, TypeScript declarations, Node 22+. MIT OR Apache-2.0.
Run `npm ci` and `npm test` to lint numerical calls, build and run the Node tests.

```js
import { basicVelocity, exposure, internalPressure, roofZones, netPressure } from "aich-wind";

const building = { b: 20, d: 12, h: 6, area: 10 };
const vb = basicVelocity(24, 1, 1);
const patterns = roofZones(building, { kind: "duo", pitch: 15, direction: 0 });
const loads = patterns.flatMap(pattern =>
  internalPressure(building.h / building.d).map(cpi =>
    pattern.map(zone => ({
      ...zone, cpi, w: netPressure(exposure(vb, zone.ze, "III").qp, zone.cpe, cpi)
    }))
  )
);
```

Each inner list is a simultaneous load case. Preserve the pattern and the common internal case.
Positive net pressure acts inward. The structural model applies normal loads using actual surface
areas. Check site conditions, national annex choices and applicable load combinations independently.

## Inputs and outputs

- Supply national values to `basicVelocity(vb0, cdir, cseason)` in m/s and dimensionless factors.
  `exposure(vb, z, terrain, co=1, kI=1, rho=1.25)` takes metres, a string from
  `"0", "I", "II", "III", "IV"`, factors at z and kg/m³. It returns z0, zmin, kr, cr, Iv,
  mean speed vm, ce and peak pressure qp in Pa. The profile floors z at zmin and ends at 200 m.
- b is crosswind width, d downwind depth, h building height including the ridge, in metres.
  Reorient b and d for each direction. Supply the tributary area in m² for the effect studied.
  Each zone carries cpe1, cpe10 and cpe. `areaCoefficient(cpe1, cpe10, area)` interpolates
  logarithmically between 1 and 10 m² and holds the endpoints outside that interval.
- `wallZones(building)` returns A–C on each side, D on the front and E on the rear for h/d ≤ 5.
  Polygons use local horizontal distance and elevation, starting at the upwind edge on sides.
  D can have multiple height bands. ze is the reference height. Clip rectangular elevations to
  actual gables or eaves in the structural model.
- `roofZones(building, roof)` returns an array of zone arrays. Each polygon lists [downwind,
  crosswind] metres from a windward corner with implicit closure. Repeated names identify pieces.
  F–I cover flat roofs (`{kind:"flat", parapet:0}`, parapet height through 0.1h, ze = h + parapet).
  The sharp edge is the zero-height interpolation endpoint.
- Use pitch in degrees, 5–75, with kind `mono`, `duo` or `hip`. Duo also accepts −45 through −5
  for troughs. Direction 0 crosses the ridge or starts at the low mono eave. Direction 90 follows
  the ridge or eaves (mono high edge at y=b). Mono 180 starts at the high eave. Duo uses J behind
  the ridge. Equal-pitch hips require b ≥ d at 0 and d ≥ b at 90. Zones include K–N where relevant.
  Hip bands follow Figure 7.9 with e/10 measured along plan axes and diagonal boundaries parallel
  to the hips. Check unusual proportions separately. Pitches and aspect ratios interpolate linearly.
- `internalPressure(hOverD, mu)` returns an array of cpi for distributed openings without a dominant
  face. Use the area fraction with nonpositive external coefficients, 0.33–1. Omit mu for the two
  §7.2.9(6) cases +0.2 and −0.3. `netPressure(qp,cpe,cpi)` assumes common qp. If reference heights
  differ, subtract the internal pressure evaluated at zi separately per §7.2.9(7).
- `overallForce(qp,cf,area,cscd=1,correlation=1)` returns N for a supplied force coefficient and
  projected area. Use `wallCorrelation(hOverD)` only for the simultaneous D/E resultant with
  effective cf = cpeD − cpeE and common qp. For varying qp sum the band forces before reduction.
  `openingDifference(qp,cp1,cp2)` gives signed Pa using caller-supplied facade Cp values.

## Evidence and limits

Values in [the data module](src/data.ts) were visually checked against the
[consolidated standard](https://www.phd.eng.br/wp-content/uploads/2015/12/en.1991.1.4.2005.pdf).

| Clause | Verified table entries used here |
| --- | --- |
| 4.3.2 | 4.1 terrain lengths and minimum heights |
| 7.2.2–3 | 7.1 walls and 7.2 sharp and parapet rows |
| 7.2.4–6 | 7.3a/b mono, 7.4a/b duo and 7.5 hips |

Figure 7.13 is a graphical approximation. Exact breakpoints are **unverified**.
The two lines start at (0.33, 0.35) and level off at (0.90, −0.30) and (0.95, −0.50).
Table checks do not constitute independent engineering validation of the geometry or load cases.

[Tests](test/actions.mjs) reproduce selected calculations from Structural Basics, including a
17.1 m office as a comparison just beyond the intended height range.

- [Pitched roof](https://www.structuralbasics.com/how-to-calculate-the-wind-load-of-a-pitched-roof/)
  at 6 m, terrain III, 24 m/s gives 500 Pa.
- [Flat roof](https://www.structuralbasics.com/how-to-calculate-the-wind-loads-of-a-flat-roof/)
  at 17.1 m gives 746 Pa and zone I suction of 150 Pa at the example's rounded 750 Pa.
- [Wall loads](https://www.structuralbasics.com/wind-load-calculation-on-walls/)
  give A and B suctions of 900 and 600 Pa at 10 m² and a wall correlation factor of 0.85.

Later work includes ASCE 7, Thai DPT 1311-50, canopies, free-standing walls, dominant openings,
unequal hip pitches and parapet face loads.
