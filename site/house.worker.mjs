// Time the four wind cases separately from worker startup and drawing.
// Return plain coordinates so the browser can switch views without recalculation.
import { sweep } from "./house.mjs"

self.onmessage = ({ data }) => {
  const start = performance.now()
  const cases = sweep(data)
  self.postMessage({ cases, ms: performance.now() - start })
}
