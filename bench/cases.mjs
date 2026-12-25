// Inputs for the shared performance check of aich-live/.github. The size is the number of buildings.
const buildings = size => Array.from({ length: size }, (_, i) =>
  ({ b: 11 + i % 9, d: 7 + i % 5, h: 5 + i % 10, area: 10 }))

export default [
  {
    // What a frame analysis asks for each direction: the pressure at the top and the wall zones.
    name: 'wind on the walls',
    size: 24,
    prepare: ({ basicVelocity, exposure, wallZones }, size) =>
      ({ basicVelocity, exposure, wallZones, all: buildings(size) }),
    run: ({ basicVelocity, exposure, wallZones, all }) => all.map(building =>
      [exposure(basicVelocity(24, 1, 1), building.h, 'III').qp, wallZones(building)])
  },
  {
    // A hipped roof has the most zones and load patterns of any shape.
    name: 'zones of a hipped roof',
    size: 8,
    prepare: ({ roofZones }, size) => ({ roofZones, all: buildings(size) }),
    run: ({ roofZones, all }) => all.map(building => roofZones(building, { kind: 'hip', pitch: 25, direction: 0 }))
  }
]
