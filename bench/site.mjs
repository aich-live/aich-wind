// Run with node bench/site.mjs after compiling the package.
// Measure complete house sweeps without drawing or worker messaging.
import { arch, cpus, platform, release } from "node:os"
import { defaults, sweep } from "../site/house.mjs"
import * as wind from "../dist/index.js"

const checks = []
function compare(name, actual, expected, tolerance = 1e-9) {
  const error = Math.abs(actual - expected)
  checks.push({ name, actual, expected, tolerance, pass: error <= tolerance })
}

// Structural Basics inputs, rounding and tolerances from test/actions.mjs.
const ridge = wind.exposure(wind.basicVelocity(24, 1, 1), 6, "III")
compare("Ridge kr", ridge.kr, .215, .0005)
compare("Ridge Iv", ridge.Iv, .334, .0005)
compare("Ridge cr", ridge.cr, .65, .005)
compare("Ridge vm (m/s)", ridge.vm, 15.5, .05)
compare("Ridge qp (Pa)", ridge.qp, 500, 1)
const office = wind.exposure(24, 17.1, "III")
compare("Office vm (m/s)", office.vm, 20.9, .05)
compare("Office qp (Pa)", office.qp, 746, .5)
const scaled = { b: 24.875, d: 10.1, h: 8.55, area: 10 }
const [roof] = wind.roofZones(scaled, { kind: "flat", parapet: .25 })
compare("Office I (Pa)", wind.netPressure(750, roof.find(z => z.name === "I").cpe, 0), -150)
const [a, b] = wind.wallZones(scaled)
compare("Wall A 10 m² (Pa)", wind.netPressure(750, a.cpe, 0), -900)
compare("Wall A 1 m² (Pa)", wind.netPressure(750, a.cpe1, 0), -1050)
compare("Wall B 10 m² (Pa)", wind.netPressure(750, b.cpe, 0), -600)
compare("Wall B 1 m² (Pa)", wind.netPressure(750, b.cpe1, 0), -825)
compare("Wall correlation", wind.wallCorrelation(17.1 / 20.2), .85)

function sample(duration) {
  const start = performance.now()
  let count = 0
  let elapsed
  do {
    const cases = sweep(defaults)
    if (cases.length !== 4 || !cases.every(c => Number.isFinite(c.uplift + c.shear))) {
      throw new Error("Incomplete house sweep")
    }
    count++
    elapsed = performance.now() - start
  } while (elapsed < duration)
  return 1000 * count / elapsed
}

const machine = [cpus()[0]?.model ?? "Unknown CPU", arch(), platform(), release()].join(" · ")
console.log(`## House wind loads\n\nMACHINE — ${machine}\n\nRUNTIME — Node.js ${process.version}\n`)
console.log("| Check | Result | Reference | Tolerance | Agreement |")
console.log("| --- | ---: | ---: | ---: | --- |")
for (const { name, actual, expected, tolerance, pass } of checks) {
  console.log(`| ${name} | ${actual} | ${expected} | ${tolerance} | ${pass ? "yes" : "no"} |`)
}
const matched = checks.filter(c => c.pass).length
console.log(`\nAGREEMENT — ${matched} of ${checks.length}\n`)
if (matched !== checks.length) process.exitCode = 1

sample(5000)
const rates = Array.from({ length: 11 }, () => sample(5000)).sort((a, b) => a - b)
console.log("| Default house | Median |")
console.log("| --- | ---: |")
console.log(`| SWEEPS_PER_SECOND | ${rates[5].toFixed(1)} |`)
console.log(`| MS_PER_SWEEP | ${(1000 / rates[5]).toFixed(4)} |`)
