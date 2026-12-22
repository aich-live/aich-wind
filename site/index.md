<script setup>
import House from './House.vue'
</script>

# aich-wind

Calculate wind pressures and forces on rectangular buildings up to 15 m high.

[Try the pressure calculator](./examples.md) · [Read the guide](./guide.md) · [Changelog](./changelog.md)

<House />

Choose a compass point to see net pressures on a 16 × 10 m house with an east–west ridge.
Opposite winds swap the exposed faces. The dots and squares show loads for winds along
or across the ridge.

<details>
<summary>How the loads are calculated</summary>

The basic speed is 24 m/s. Each zone uses ridge exposure, a 10 m² loaded area and
an internal coefficient of +0.2. For each direction the diagram shows the roof pattern
with the greatest net uplift and the base shear in that same case.

Uplift sums outward roof pressure over plan area. Base shear combines the horizontal
roof components with windward and leeward wall forces. Side forces cancel by symmetry.
The sums omit friction, correlation reductions, gravity and load factors.

</details>

## Why use it

<!--@include: ../README.md#why-->

## Performance

<!--@include: ../README.md#performance-->
<!--@include: ../README.md#sources-->

## Install

Run `npm install aich-wind` with Node.js 22 or later. Use ES modules.

## Peak pressure at a ridge

<!--@include: ../README.md#quick-->
