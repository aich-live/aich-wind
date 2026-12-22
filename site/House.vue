<script setup lang="ts">
// Project the visible faces of the house and index the pressure key by zone.
// The compass selects a cached result from the latest four-bearing sweep.
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue"
import { bearings, defaults, type sweep } from "./house.mjs"

type Cases = ReturnType<typeof sweep>
type Panel = Cases[number]["surfaces"][number]
const settings = reactive({ ...defaults })
const selected = ref(2)
const reverse = ref(false)
const highlight = ref("")
const result = ref<{ cases: Cases, ms: number }>()
const failed = ref(false)
let worker: Worker | undefined

watch(selected, () => { highlight.value = "" })

function calculate() {
  worker?.postMessage({ ...settings })
}

onMounted(() => {
  worker = new Worker(new URL("./house.worker.mjs", import.meta.url), { type: "module" })
  worker.onmessage = event => {
    result.value = event.data
  }
  worker.onerror = () => {
    failed.value = true
  }
  calculate()
})
watch(settings, calculate)
onBeforeUnmount(() => worker?.terminate())

const current = computed(() => result.value?.cases[selected.value])
const zones = computed(() => {
  const unique = new Map<string, Panel>()
  for (const panel of current.value?.surfaces ?? []) unique.set(panel.name, panel)
  return [...unique.values()]
})
const limit = computed(() => {
  const loads = result.value?.cases.flatMap(c => [c.shear, c.uplift]) ?? []
  return Math.ceil(Math.max(1, ...loads) / 10) * 10
})

function colour(p: number) {
  const light = 89 - 54 * Math.min(Math.abs(p) / 1500, 1)
  return `hsl(${p < 0 ? 210 : 22} 78% ${light}%)`
}

function project([x, y, z]: number[]) {
  const sign = reverse.value ? -1 : 1
  const u = (x - 8) * sign
  const v = (y - 5) * sign
  return [200 + 20 * (.866 * u - .5 * v), 190 + 20 * (.375 * u + .65 * v - .66 * z)]
}

function visible(panel: Panel) {
  const side = reverse.value ? 0 : 1
  const points = panel.points
  return points.every(p => p[2] > 0) || points.every(p => p[0] === side * 16)
    || points.every(p => p[1] === side * 10)
}

const faces = computed(() => current.value?.surfaces.filter(visible).map(panel => {
  const xy = panel.points.map(project)
  const centre = (axis: number) => xy.reduce((sum, p) => sum + p[axis], 0) / xy.length
  return { ...panel, path: xy.join(" "), x: centre(0), y: centre(1) }
}))

function label(panel: Panel) {
  return panel.name + " " + Math.round(panel.pressure) + " Pa"
}
</script>

<template>
  <section class="wind" aria-label="House wind loads">
    <div class="controls">
      <label>Terrain
        <select v-model="settings.terrain">
          <option v-for="t in ['0','I','II','III','IV']" :key="t">{{ t }}</option>
        </select>
      </label>
      <label>Ridge {{ settings.height }} m
        <input v-model.number="settings.height" type="range" min="7" max="10" step="0.5">
      </label>
      <label>Pitch {{ settings.pitch }}°
        <input v-model.number="settings.pitch" type="range" min="10" max="35">
      </label>
    </div>
    <div v-if="failed" role="alert">Could not calculate wind loads.</div>
    <div v-else-if="!current" role="status">Calculating wind loads…</div>
    <template v-else>
      <div class="scene">
        <div>
          <svg viewBox="0 -30 400 360" role="img" :aria-label="'House with wind from ' + current.from">
            <polygon :points="[[0,0,0],[16,0,0],[16,10,0],[0,10,0]].map(project).join(' ')"
              fill="var(--vp-c-divider)" transform="translate(0 5)" />
            <polygon v-for="(f,i) in faces" :key="i" :points="f.path" :fill="colour(f.pressure)"
              stroke="#163450" stroke-width="1.2" stroke-linejoin="round"
              :opacity="highlight && highlight !== f.name ? .25 : 1">
              <title>{{ label(f) }}</title>
            </polygon>
            <text v-for="(f,i) in faces" :key="'t'+i" :x="f.x" :y="f.y" class="zone">{{ f.name }}</text>
          </svg>
          <button class="flip" @click="reverse = !reverse">
            View from {{ reverse ? 'NW' : 'SE' }} · Turn 180°
          </button>
        </div>
        <div>
          <strong>Wind from {{ current.from }}</strong>
          <div class="compass" role="group" aria-label="Wind from">
            <svg viewBox="-110 -110 220 220" role="img" aria-label="Forces by wind direction in kN">
              <g fill="none" stroke="currentColor" opacity=".32">
                <circle v-for="r in [18,36,54,72]" :key="r" :r="r" />
                <path d="M-72 0H72M0 -72V72" />
              </g>
              <g v-for="(c,i) in result?.cases" :key="c.from" :transform="'rotate('+i*90+')'">
                <path v-if="selected === i" d="M0 0V-72" stroke="currentColor" stroke-width="2" />
                <circle :cy="-72*c.uplift/limit" r="5" fill="var(--lift)" />
                <rect x="-4" :y="-72*c.shear/limit-4" width="8" height="8" fill="none"
                  stroke="var(--drag)" stroke-width="2.5" />
              </g>
            </svg>
            <button v-for="(b,i) in bearings" :key="b" :class="b" :aria-pressed="selected === i"
              @click="selected = i">{{ b }}</button>
          </div>
          <small>Outer ring {{ limit }} kN</small>
          <div aria-live="polite">
            <div class="lift">● Net uplift {{ current.uplift.toFixed(1) }} kN</div>
            <div class="drag">□ Base shear {{ current.shear.toFixed(1) }} kN</div>
          </div>
        </div>
      </div>
      <div class="key">
        <button v-for="z in zones" :key="z.name" :aria-pressed="highlight === z.name"
          @click="highlight = highlight === z.name ? '' : z.name">
          <i :style="{background: colour(z.pressure)}"></i>{{ label(z) }}
        </button>
      </div>
      <small>Blue − outward · Orange + inward · Select a zone to highlight it</small>
      <small>Four directions in {{ result?.ms.toFixed(2) }} ms</small>
    </template>
  </section>
</template>

<style scoped>
.wind {
  --lift: #1466bf;
  --drag: #b0450d;
  font: 500 14px/1.6 var(--vp-font-family-base);
  font-variant-numeric: tabular-nums;
  text-align: center;
  border-block: 1px solid var(--vp-c-divider);
  padding: 16px 0;
}
html.dark .wind { --lift: #76baff; --drag: #ffab71; }
.controls, .scene, .key { display: grid; gap: 10px; align-items: center; }
.controls { grid-template-columns: .7fr 1fr 1fr; }
input, select { display: block; width: 100%; height: 34px; accent-color: var(--lift); }
select, button { background: var(--vp-c-default-soft); border-radius: 6px; color: inherit; }
select { appearance: auto; padding-inline: 10px; }
button:hover { background: var(--vp-c-divider); }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--lift); }
.scene { grid-template-columns: 1fr 230px; margin: 20px 0; }
svg { display: block; width: 100%; }
.zone {
  font: bold 15px var(--vp-font-family-base);
  fill: #102238;
  stroke: white;
  stroke-width: 3px;
  paint-order: stroke;
  text-anchor: middle;
  dominant-baseline: central;
}
.flip { padding: 6px 12px; }
.compass { position: relative; margin: auto; width: 230px; }
.compass button { position: absolute; width: 36px; height: 36px; border-radius: 50%; }
.N, .S { left: calc(50% - 18px); }
.W, .E { top: calc(50% - 18px); }
.N { top: 0; }
.E { right: 0; }
.S { bottom: 0; }
.W { left: 0; }
button[aria-pressed=true] { color: var(--vp-c-bg); background: var(--vp-c-text-1); }
.lift { color: var(--lift); }
.drag { color: var(--drag); }
.key { grid-template-columns: repeat(auto-fit,minmax(106px,1fr)); text-align: left; }
.key button { padding: 5px 0; }
i { display: inline-block; width: 12px; height: 12px; margin-right: 5px; }
small { display: block; margin: 6px auto; color: var(--vp-c-text-2); font-size: 13px; }
@media (max-width: 600px) {
  .scene { grid-template-columns: 1fr; gap: 20px; }
  .wind { font-size: 13px; }
}
</style>
