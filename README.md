# aich-wind

Calculate wind pressures and forces on rectangular buildings up to 15 m high.

[![CI](https://github.com/aich-live/aich-wind/actions/workflows/ci.yml/badge.svg)][ci]
[![npm](https://img.shields.io/npm/v/aich-wind)](https://www.npmjs.com/package/aich-wind)
[![License](https://img.shields.io/badge/license-MIT_OR_Apache--2.0-blue)](#license)

[![Duo-pitch house with wind pressure zones and the resulting forces](https://raw.githubusercontent.com/aich-live/aich-wind/main/docs/demo.webp)](https://wind.aich.live)

**[Live demo](https://wind.aich.live)** · [Guide](https://wind.aich.live/guide) · [Examples](https://wind.aich.live/examples) · [API](https://wind.aich.live/api) · [Validation](https://wind.aich.live/validation)

**Speed:** zone forces for four wind directions in 0.074 ms. [Conditions and more figures](#performance)

## Why use it
<!-- #region why -->
- Trace peak pressure back to mean speed, roughness and turbulence under EN 1991-1-4 §§4.2–4.5.
- Draw wall bands and flat, mono-pitch, duo-pitch or hip roof zones from polygons in metres.
- Change the loaded area to compare cladding and fastener pressures in the same zone.
- Keep simultaneous roof patterns separate and apply one internal pressure to each pattern.

The library does not select national annex values or apply load factors.
<!-- #endregion why -->

## Performance
<!-- #region performance -->
Each sweep sums zone forces for four winds on a 16 × 10 m house with an 8 m ridge,
25° pitch, terrain III and 24 m/s basic speed.

| Measure | Result |
| --- | ---: |
| Sweeps per second | 13,519 |
| Milliseconds per sweep | 0.074 |
| [Structural Basics checks][actions] within tolerance | 13 of 13 |

Medians of eleven five-second runs after five seconds of warm-up on Intel Xeon Platinum 8255C at 2.50 GHz (Linux x64) with Node.js v22.23.3.
Timing excludes drawing. Checks cover [ridge][pitched], [office][flat] and [wall][walls] examples only.
<!-- #endregion performance -->

## Install

Run `npm install aich-wind`. Use ES modules on Node.js 22+ on Linux, macOS or Windows.

## Quick start
<!-- #region quick -->
Estimate peak pressure at a 6 m ridge in terrain III. Round to two significant figures.

```js
import { basicVelocity, exposure } from "aich-wind";

const vb0 = 24;
const direction = 1;
const season = 1;
const vb = basicVelocity(vb0, direction, season);
const height = 6;
const terrain = "III";
const { qp } = exposure(vb, height, terrain);
console.log(Number(qp.toPrecision(2)), "Pa");
```

```text
500 Pa
```
<!-- #endregion quick -->

## API
<!-- #region api -->
Use finite numbers. Range violations below throw `RangeError`.
**Wind profile**

### basicVelocity
    basicVelocity(vb0, cdir, cseason): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| vb0 | m/s | Fundamental basic wind velocity |
| cdir | — | Direction factor |
| cseason | — | Season factor |

Returns their product in m/s. Each input must be positive.

### exposure
    exposure(vb, z, category: Terrain, co = 1, kI = 1, rho = 1.25): Exposure

| Parameter | Unit | Meaning |
| --- | --- | --- |
| vb | m/s | Positive basic velocity |
| z | m | Reference height from 0 to 200 |
| category | — | `Terrain` string, one of `"0"`, `"I"`, `"II"`, `"III"`, `"IV"` |
| co | — | Positive orography factor |
| kI | — | Positive turbulence factor |
| rho | kg/m³ | Positive air density |

Unknown terrain is rejected. The profile uses at least `zmin`. `Exposure` contains these fields.

| Field | Unit | Meaning |
| --- | --- | --- |
| z0, zmin | m | Roughness length and minimum height |
| kr, cr | — | Terrain factor and roughness factor |
| Iv, ce | — | Turbulence intensity and exposure factor |
| vm | m/s | Mean speed |
| qp | Pa | Peak velocity pressure |

**Surface zones**

### areaCoefficient
    areaCoefficient(cpe1, cpe10, area): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| cpe1, cpe10 | — | External coefficients at 1 and 10 m² |
| area | m² | Positive loaded area |

Returns the coefficient interpolated on log₁₀(area). Holds the nearest endpoint outside 1–10 m².

### wallZones
    wallZones(building: Building): Zone[]

| Parameter | Unit | Meaning |
| --- | --- | --- |
| building.b | m | Width across wind |
| building.d | m | Depth along wind |
| building.h | m | Height including ridge, at most 15 |
| building.area | m² | Loaded area for the effect studied |

All `Building` fields must be positive. Reorient b and d for each wind direction.
Rejects h/d above 5 or more than 100,000 windward bands.

Returns side zones A–C where present, front bands D and rear E. Each `Zone` has a `name`, `face`,
`polygon` of `Point` pairs, reference height `ze` (m), and external coefficients `cpe1`, `cpe10`
and `cpe` for the requested area. A wall point is [horizontal distance, elevation] in metres.
Measure sides from the upwind edge. Clip elevations to gables and eaves.

### roofZones
    roofZones(building: Building, roof: Roof): Zone[][]

| Parameter | Unit | Meaning |
| --- | --- | --- |
| building | m, m² | Same positive dimensions and area as above, h ≤ 15 m |
| roof.kind | — | `flat`, `mono`, `duo` or `hip` |
| roof.parapet | m | Flat only, defaults to zero, maximum 0.1h |
| roof.pitch | degrees | Pitched only, 5–75 or −45 to −5 for duo troughs |
| roof.direction | degrees | Pitched only, 0 or 90, also 180 for mono |

`Roof` selects one of these shapes. Invalid kinds, table ranges and directions are rejected.
At 0° wind crosses the ridge or starts at the low mono eave. At 90° it follows the ridge
or eaves (mono high edge at y=b). At 180° it starts at the high eave.
Equal-pitch hips require b ≥ d at 0° and d ≥ b at 90°.

Each inner array is a simultaneous pattern. Roof points are [downwind, crosswind] metres
from a windward corner. Polygons close implicitly. Repeated names identify pieces.
Reference height is h plus any parapet height. Apply loads normal to the actual surface.

The coefficients cover the top side only. The underside of a roof overhang takes the pressure of the
wall zone beside it (§7.2.1(3)), so pass that wall's coefficient to `netPressure` as `cpi`. In zone F
of a 10° duo-pitch roof the net coefficient at the windward eave is −2.0 to −2.1, not −1.5.

**Pressures and forces**

### internalPressure
    internalPressure(): [number, number]

Returns `[0.2, -0.3]`. §7.2.9(6) Note 2 allows this pair for a building without a dominant face
where the distribution of its openings cannot be estimated. If the openings are known, take the
coefficient from Figure 7.13, which this library does not calculate. It can be more severe: without
an opening to windward it is −0.5 at h/d = 1, and the net coefficient on wall D is 1.3 instead of 1.1.
Apply one internal coefficient across each complete pattern. `governingNetPressure` uses this pair.
It covers neither the underside of a roof overhang (see `roofZones`) nor friction (see `overallForce`).

### netPressure
    netPressure(qp, cpe, cpi): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| qp | Pa | Nonnegative common peak pressure |
| cpe, cpi | — | External and internal coefficients |

Returns qp × (cpe − cpi) in Pa. Positive acts inward. For different reference pressures,
evaluate the two terms separately at their respective heights under §7.2.9(7).

### governingNetPressure
    governingNetPressure(qp, cpe): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| qp | Pa | Nonnegative common peak pressure |
| cpe | — | External coefficient |

Returns the signed pressure in Pa with greater magnitude, taking the first internal case on ties.
Local extrema cannot be combined into a simultaneous pattern.

### openingDifference
    openingDifference(qp, cp1, cp2): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| qp | Pa | Nonnegative common peak pressure |
| cp1, cp2 | — | Supplied facade coefficients |

Alias of `netPressure`. Returns pressure at opening one minus pressure at opening two in Pa.

### wallCorrelation
    wallCorrelation(hOverD): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| hOverD | — | Positive height to depth ratio |

Returns 0.85 through 1, rising linearly to 1 at 5 and constant thereafter.
Use only for the simultaneous D/E resultant under §7.2.2(3).

### overallForce
    overallForce(qp, cf, area, cscd = 1, correlation = 1): number

| Parameter | Unit | Meaning |
| --- | --- | --- |
| qp | Pa | Nonnegative peak pressure |
| cf | — | Force coefficient |
| area | m² | Positive projected area |
| cscd | — | Positive structural factor |
| correlation | — | Reduction greater than zero and at most 1 |

Returns the signed product in N. For D/E with common qp use cf = cpeD − cpeE.
With varying qp sum band forces before applying the reduction.

The result has no friction. §5.3(4) allows that only while the surfaces parallel to the wind have at
most four times the area of the windward and leeward surfaces together. Beyond that add
cfr × qp × Afr (§7.5), where Afr is the parallel surface farther from the upwind edge than the
smaller of 2b and 4h.
<!-- #endregion api -->

## Worked examples
<!-- #region worked -->
### Flat roof suction

The [office example][flat] gives 746 Pa at 17.1 m. Use its rounded 750 Pa for the
external pressure check. Halve the office dimensions for zoning to preserve ratios within 15 m.

```js
import { exposure, roofZones, netPressure } from "aich-wind";

const office = { b: 24.875, d: 10.1, h: 8.55, area: 10 };
const [zones] = roofZones(office, { kind: "flat", parapet: 0.25 });
const zone = zones.find(z => z.name === "I");
console.log(Math.round(exposure(24, 17.1, "III").qp), "Pa");
console.log(netPressure(750, zone.cpe, 0), "Pa");
```

```text
746 Pa
-150 Pa
```

### Wall cladding

Compare 10 m² and 1 m² in the same scaled office using the [wall calculation][walls].
Zero internal pressure isolates the external contribution. Round each result to the nearest pascal.

```js
import { wallZones, netPressure } from "aich-wind";

const [a, b] = wallZones({ b: 24.875, d: 10.1, h: 8.55, area: 10 });
for (const zone of [a, b]) {
  const at10m2 = Math.round(netPressure(750, zone.cpe, 0));
  const at1m2 = Math.round(netPressure(750, zone.cpe1, 0));
  console.log(zone.name, at10m2, at1m2, "Pa");
}
```

```text
A -900 -1050 Pa
B -600 -825 Pa
```
<!-- #endregion worked -->

## Validation
<!-- #region validation -->
[Action tests][actions] compare intermediate values with Structural Basics.
The [pitched roof][pitched] gives kr 0.215, Iv 0.334, cr 0.65, vm 15.5 m/s and qp about 500 Pa.
The [flat roof][flat] gives vm 20.9 m/s and qp 746 Pa. The [walls][walls] check both area endpoints.
The suite has 12 action tests, 13 [regression tests][regressions] and three executable examples.
It checks polygon areas and input bounds. Full independent verification of the tables,
geometry and simultaneous patterns remains outstanding.
<!-- #endregion validation -->

## Limits
<!-- #region limits -->
Check site inputs, the national annex and load combinations independently. No load factors are applied.
Figure 7.13 and the Figure 7.9 hip J/K layout remain unverified. Both J and K use the stronger
suction at each area endpoint. Excludes dominant openings, unequal hip pitches, parapet face loads,
canopies, free-standing walls, ASCE 7 and Thai DPT 1311-50.

Three parts of EN 1991-1-4 are left to the caller:

- **Friction** (§§5.3, 7.5) counts when the surfaces parallel to the wind exceed four times the area
  of the windward and leeward surfaces together. On a gabled house 6 m wide, 24 m long, 3 m to the
  eaves and 5 m to the ridge, friction from wind along the ridge adds 16 to 31% to the D/E wall
  force for coefficients of 0.02 to 0.04.
- **Roof overhangs** (§7.2.1) take the pressure of the adjacent wall on the underside, not the
  internal pressure. The net uplift on the strip along the windward eave can be 33 to 40% higher.
- **Internal pressure** (§7.2.9) is the fixed pair +0.2 and −0.3. It holds only where the
  distribution of the openings cannot be estimated. Known openings can give a more severe value.
<!-- #endregion limits -->

## Determinism and platforms

Calculations use JavaScript numbers and fixed tables without network access or random inputs.
CI runs on Linux x64 and ARM64, macOS and Windows.

## Development

Run `npm ci` and `npm test` for lint, build and tests. After `npm run build`, run
`node --test test/examples.mjs` for the examples alone. Use `npm run site:dev` to preview
the docs and `npm run site:build` for static output.

## License

MIT OR Apache-2.0. See LICENSE-MIT, LICENSE-APACHE and NOTICE.
CEN retains rights in the standard. Worked checks credit Structural Basics.

[ci]: https://github.com/aich-live/aich-wind/actions/workflows/ci.yml
<!-- #region sources -->
[actions]: https://github.com/aich-live/aich-wind/blob/main/test/actions.mjs
[regressions]: https://github.com/aich-live/aich-wind/blob/main/test/regressions.mjs
[pitched]: https://www.structuralbasics.com/how-to-calculate-the-wind-load-of-a-pitched-roof/
[flat]: https://www.structuralbasics.com/how-to-calculate-the-wind-loads-of-a-flat-roof/
[walls]: https://www.structuralbasics.com/wind-load-calculation-on-walls/
<!-- #endregion sources -->
