# Guide

## From location to pressure

Start with the national basic velocity in m/s for the site. Apply the season and direction
factors under EN 1991-1-4:2005+A1:2010 §4.2. The location class in the
[calculator](./examples.md) is the upwind terrain category from Table 4.1.
It controls the roughness length and the minimum height used in the logarithmic profile.

Under §§4.3–4.5 the mean speed includes roughness and orography. Turbulence increases
peak pressure. The exposure factor ce multiplies the basic pressure ½ρvb² to give qp in Pa.
Changing the height below the terrain minimum leaves the result unchanged.

## From zones to load cases

Use §§7.2.1–7.2.6 to choose zones. Supply the tributary area in m² for the effect studied.
For example, a fastener and the entire panel can have different coefficients at the same point.
Interpolate pitch and aspect ratio linearly. For a flat roof with a parapet below 2.5% of h,
each area endpoint uses the larger magnitude of the 2.5% row and interpolation from sharp eaves.
Zero parapet height uses sharp eaves.

For hips, e/10 bands follow plan axes and diagonal boundaries run parallel to the hips.
Check unusual proportions separately. At 0° wind, pitches strictly between 45° and 60°
or trough pitches strictly between −15° and −5° can change sign. The interpolated patterns
come first, followed by both bounding pitches. Keep the actual geometry for every pattern.

For each pattern evaluate both §7.2.9 internal cases. Use one common internal case at a time.
On a roof overhang use the coefficient of the adjacent wall instead of the internal one (§7.2.1).
Under §5.2 positive pressure acts inward and negative roof pressure produces uplift.
Use actual surface areas for normal loads and projected area for §5.3 force coefficients.
Add friction for wind along a long building, under the condition named in the limits.

## Limits

<!--@include: ../README.md#limits-->
