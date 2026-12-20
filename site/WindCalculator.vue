<script setup lang="ts">
// Evaluate a single zone at a common reference height.
// Keep both internal cases visible for comparison.
import { computed, reactive, ref } from "vue"
import { basicVelocity, exposure, internalPressure, netPressure, type Terrain } from "../dist/index.js"

const terrain = ref<Terrain>("III")
const inputs = reactive({ vb0: 24, z: 6, cdir: 1, cseason: 1, co: 1, kI: 1, rho: 1.25, cpe: -1.2 })
const labels = {
  vb0: "Basic input vb₀ (m/s)",
  z: "Height z (m)",
  cdir: "Direction cdir",
  cseason: "Season cseason",
  co: "Orography co",
  kI: "Turbulence kI",
  rho: "Density ρ (kg/m³)",
  cpe: "External cpe",
}
const result = computed(() => {
  if (!Object.values(inputs).every(Number.isFinite)) return
  const { vb0, z, cdir, cseason, co, kI, rho, cpe } = inputs
  try {
    const vb = basicVelocity(vb0, cdir, cseason)
    const { z0, zmin, kr, cr, Iv, vm, ce, qp } = exposure(vb, z, terrain.value, co, kI, rho)
    const rows = [
      ["Basic velocity vb", vb, "m/s"],
      ["Roughness length z₀", z0, "m"],
      ["Minimum height zmin", zmin, "m"],
      ["Profile height", Math.max(z, zmin), "m"],
      ["Terrain kr", kr, ""],
      ["Roughness cr", cr, ""],
      ["Mean velocity vm", vm, "m/s"],
      ["Intensity Iv", Iv, ""],
      ["Exposure ce", ce, ""],
      ["Peak pressure qp", qp, "Pa"],
    ] as const
    const cases = internalPressure().map(cpi => ({ cpi, w: netPressure(qp, cpe, cpi) }))
    if (rows.every(row => Number.isFinite(row[1])) && cases.every(item => Number.isFinite(item.w))) {
      return { rows, cases }
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
  }
})
</script>

<template>
  <div class="fields">
    <label>Location class
      <select v-model="terrain">
        <option v-for="t in ['0', 'I', 'II', 'III', 'IV']" :key="t" :value="t">Terrain {{ t }}</option>
      </select>
    </label>
    <label v-for="(label, key) in labels" :key="key">{{ label }}
      <input v-model.number="inputs[key]" type="number" step="any" required />
    </label>
  </div>
  <div aria-live="polite">
    <template v-if="result">
      <p>Net pressure w = qp × (cpe − cpi)</p>
      <div class="fields">
        <output v-for="item in result.cases" :key="item.cpi">
          Internal cpi = {{ item.cpi }}
          <strong>{{ item.w.toFixed(1) }} Pa</strong>
        </output>
      </div>
      <table>
        <thead><tr><th>Profile factor or quantity</th><th>Value</th></tr></thead>
        <tbody>
          <tr v-for="[name, value, unit] in result.rows" :key="name">
            <td>{{ name }}</td><td>{{ Number(value.toPrecision(5)) }} {{ unit }}</td>
          </tr>
        </tbody>
      </table>
    </template>
    <p v-else>Enter a height of 0–200 m and a signed cpe. All other numbers must be positive and finite.</p>
  </div>
</template>

<style scoped>
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
  gap: 0.85rem;
  font-size: 0.9rem;
}
input, select, output {
  display: block;
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
}
input:focus, select:focus { outline: 2px solid var(--vp-c-brand-1); }
output { background: var(--vp-c-brand-soft); }
strong {
  display: block;
  font-size: 1.25rem;
  color: var(--vp-c-brand-1);
}
td:last-child { text-align: right; }
</style>
