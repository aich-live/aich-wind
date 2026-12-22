// A 16 m east–west ridge over a 10 m span. World axes point east, south and up.
// Integrate one simultaneous pressure field at a time, in Pa and metres.
import { exposure, internalPressure, netPressure, roofZones, wallZones } from "../dist/index.js"

/** @type {Settings} */
export const defaults = { terrain: "III", height: 8, pitch: 25 }
export const bearings = ["N", "E", "S", "W"]

/** @typedef {[number, number, number]} Vertex */
/** @typedef {import("../dist/index.js").Zone} Zone */
/** @typedef {{name:string, pressure:number, points:Vertex[]}} Surface */
/** @typedef {{terrain:import("../dist/index.js").Terrain, height:number, pitch:number}} Settings */

/** @param {string} from @returns {(x:number,y:number,z:number)=>Vertex} */
function orient(from) {
  switch (from) {
    case "N": return (x, y, z) => [y, x, z]
    case "E": return (x, y, z) => [16 - x, y, z]
    case "S": return (x, y, z) => [16 - y, 10 - x, z]
    default: return (x, y, z) => [x, 10 - y, z]
  }
}

/** @param {Settings} settings @param {string} from */
function direction({ terrain, height: h, pitch }, from) {
  const across = from === "N" || from === "S"
  const b = across ? 16 : 10
  const d = across ? 10 : 16
  const building = { b, d, h, area: 10 }
  const slope = Math.tan(pitch * Math.PI / 180)
  const eave = h - 5 * slope
  const point = orient(from)
  const { qp } = exposure(24, h, terrain)
  const [inside] = internalPressure()
  /** @param {Zone} zone */
  const pressure = zone => netPressure(qp, zone.cpe, inside)
  const walls = wallZones(building)
  const panels = walls.map(zone => wall(zone, point, b, d, h, eave, slope, pressure(zone)))
  // Opposite side walls cancel. The end area includes the triangle for gable winds.
  const endArea = b * (across ? eave : (h + eave) / 2)
  const front = walls.find(zone => zone.face === "front")
  const rear = walls.find(zone => zone.face === "rear")
  if (!front || !rear) throw new Error("Missing end wall")
  const drag = (pressure(front) - pressure(rear)) * endArea
  const patterns = roofZones(building, { kind: "duo", pitch, direction: across ? 0 : 90 })
  const cases = patterns.map(zones => {
    let uplift = 0
    let shear = drag
    const roof = zones.map(zone => {
      const p = pressure(zone)
      const [[x, y], , [X, Y]] = zone.polygon
      const load = p * (X - x) * (Y - y)
      uplift -= load
      if (across) shear += load * slope * (zone.face === "front" ? 1 : -1)
      const points = zone.polygon.map(([u, v]) => point(u, v, h - slope * Math.abs((across ? u : v) - 5)))
      return { name: zone.name, pressure: p, points }
    })
    return { from, uplift: uplift / 1000, shear: Math.abs(shear) / 1000, surfaces: panels.concat(roof) }
  })
  return cases.reduce((best, next) => next.uplift > best.uplift ? next : best)
}

/**
 * Clip each full-height strip to the eaves or gable, inserting the ridge where needed.
 * @param {Zone} zone
 * @param {ReturnType<typeof orient>} point
 * @param {number} b
 * @param {number} d
 * @param {number} h
 * @param {number} eave
 * @param {number} slope
 * @param {number} pressure
 * @returns {Surface}
 */
function wall({ face, polygon, name }, point, b, d, h, eave, slope, pressure) {
  const side = face === "left" || face === "right"
  const gable = (side ? d : b) === 10
  const [[a], [end]] = polygon
  /** @param {number} u @param {number} z */
  const vertex = (u, z) => side ? point(u, face === "left" ? 0 : b, z) : point(face === "front" ? 0 : d, u, z)
  /** @param {number} u */
  const top = u => vertex(u, gable ? h - slope * Math.abs(u - 5) : eave)
  const points = [vertex(a, 0), vertex(end, 0), top(end)]
  if (gable && a < 5 && end > 5) points.push(top(5))
  points.push(top(a))
  return { name, pressure, points }
}

/** @param {Settings} settings */
export function sweep(settings) {
  return bearings.map(from => direction(settings, from))
}
