# aich-wind 0.1.0

Wind pressures for rectangular low-rise buildings (h ≤ 15 m) using the recommended
values in EN 1991-1-4:2005+A1:2010. ESM, TypeScript declarations, Node 22+. MIT OR Apache-2.0.
Run `npm ci` and `npm test` to lint numerical calls, build and run the Node tests.

```js
import { basicVelocity, exposure, internalPressure, roofZones, netPressure } from "aich-wind";

const building = { b: 20, d: 12, h: 6, area: 10 };
const vb = basicVelocity(24, 1, 1);
const patterns = roofZones(building, { kind: "duo", pitch: 15, direction: 0 });
const loads = patterns.flatMap(pattern =>
  internalPressure().map(cpi =>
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
  D can have multiple height bands (at most 100,000 to bound memory use). ze is the reference height.
  Clip rectangular elevations to actual gables or eaves in the structural model.
- `roofZones(building, roof)` returns an array of zone arrays. Each polygon lists [downwind,
  crosswind] metres from a windward corner with implicit closure. Repeated names identify pieces.
  F–I cover flat roofs (`{kind:"flat", parapet:0}`, parapet height through 0.1h, ze = h + parapet).
  For 0 < hp/h < 0.025, each area endpoint takes the larger magnitude of the 0.025 row and
  linear interpolation from sharp eaves to that row. Zero height uses sharp eaves.
- Use pitch in degrees, 5–75, with kind `mono`, `duo` or `hip`. Duo also accepts −45 through −5
  for troughs. Direction 0 crosses the ridge or starts at the low mono eave. Direction 90 follows
  the ridge or eaves (mono high edge at y=b). Mono 180 starts at the high eave. Duo uses J behind
  the ridge. Equal-pitch hips require b ≥ d at 0 and d ≥ b at 90. Zones include K–N where relevant.
  Hip bands follow Figure 7.9 with e/10 measured along plan axes and diagonal boundaries parallel
  to the hips. Check unusual proportions separately. Pitches and aspect ratios interpolate linearly.
  The Figure 7.9 J/K layout awaits a licensed check. Both regions use the stronger suction
  of J and K at the requested pitch, separately for cpe,1 and cpe,10 before area interpolation.
- At direction 0, positive coefficients act downward and negative coefficients give uplift.
  Between 45° and 60° the windward zero branch becomes positive and the duo rear zero branch
  becomes negative. Between −15° and −5° on troughs, the upper I/J branch crosses from suction
  to pressure. In both open intervals the interpolated cases come first, followed by complete
  patterns from both bounding pitches. Apply these coefficients to the actual roof geometry.
- `internalPressure()` always returns the §7.2.9(6) alternatives +0.2 and −0.3 for distributed
  openings without a dominant face. Figure 7.13 remains unverified.
  `governingNetPressure(qp, cpe)` returns the signed net pressure with greater absolute value
  for one zone (first case on ties). Do not combine local extrema into a simultaneous case.
  `netPressure(qp,cpe,cpi)` and the helper assume common qp. If reference heights differ,
  subtract the internal pressure evaluated at zi separately per §7.2.9(7).
- `overallForce(qp,cf,area,cscd=1,correlation=1)` returns N for a supplied force coefficient and
  projected area. Use `wallCorrelation(hOverD)` only for the simultaneous D/E resultant with
  effective cf = cpeD − cpeE and common qp. For varying qp sum the band forces before reduction.
  `openingDifference(qp,cp1,cp2)` gives signed Pa using caller-supplied facade Cp values.

## Evidence and limits

[Tests](test/actions.mjs) compare these steps with public Structural Basics examples.
The office exposure uses the published 17.1 m reference height. For zoning, all office
dimensions are halved to preserve ratios within the building height limit.

- [Pitched roof](https://www.structuralbasics.com/how-to-calculate-the-wind-load-of-a-pitched-roof/)
  at 6 m in terrain III with 24 m/s gives kr 0.215, Iv 0.334, cr 0.65, vm 15.5 m/s and qp 500 Pa.
- [Flat roof](https://www.structuralbasics.com/how-to-calculate-the-wind-loads-of-a-flat-roof/)
  gives vm 20.9 m/s and qp 746 Pa. Zone I at −0.2 gives −150 Pa using the rounded 750 Pa.
- [Wall loads](https://www.structuralbasics.com/wind-load-calculation-on-walls/)
  give A (−1.2, −1.4) and B (−0.8, −1.1) for 10 and 1 m² respectively. At 750 Pa these
  give A (−900, −1050 Pa) and B (−600, −825 Pa).

Other [coefficient tests](test/audit.mjs) are regression checks. Independent verification of
the full tables, geometry and simultaneous cases remains outstanding.

Later work includes a verified μ-based Figure 7.13 calculation, ASCE 7, Thai DPT 1311-50,
canopies, free-standing walls, dominant openings, unequal hip pitches and parapet face loads.
