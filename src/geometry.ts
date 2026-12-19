// Plan polygons with implicit closing edge. Clip in wind coordinates.
// For walls the second axis is elevation.
export type Point = [number, number];
export type Zone = {
  name: "A" | "B" | "C" | "D" | "E" | "F" | "Flow" | "Fup" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N";
  polygon: Point[];
  face: "left" | "right" | "front" | "rear" | "side" | "farSide";
  ze: number;
  cpe1: number;
  cpe10: number;
  cpe: number;
};
export type Patch = Pick<Zone, "name" | "polygon" | "face">;
export function rect(x: number, y: number, X: number, Y: number): Point[] {
  return X > x && Y > y
    ? [
        [x, y],
        [X, y],
        [X, Y],
        [x, Y],
      ]
    : [];
}

type Plane = (x: number, y: number) => number;

function clip(poly: Point[], side: Plane): Point[] {
  const result: Point[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const u = side(...a);
    const v = side(...b);
    if (u >= 0) result.push(a);
    if (u * v < 0) {
      const t = u / (u - v);
      result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  });
  return result;
}

// §7.2.6 Fig 7.9. Split one half about the wind axis, then reflect.
// For equal slopes the hip lines have unit gradient in plan.
export function hips(b: number, d: number, e: number, parallel: boolean): Patch[] {
  if (parallel ? b > d : d > b) throw new RangeError("ridge orientation");
  const patches: Patch[] = [];
  const m = b / 2;
  const r = d / 2;
  const s = e / 10;
  function add(name: Zone["name"], face: Zone["face"], ...planes: Plane[]): void {
    const poly = planes.reduce((p, f) => clip(p, f), rect(0, 0, d, m));
    if (
      poly.length < 3 ||
      !poly.some(([x, y], i) => {
        const [a, c] = poly[0]!;
        const [u, v] = poly[(i + 1) % poly.length]!;
        return (x - a) * (v - c) !== (y - c) * (u - a);
      })
    )
      return;
    patches.push({ name, face, polygon: poly });
    patches.push({
      name,
      face: face === "side" ? "farSide" : face,
      polygon: poly.map(([x, y]): Point => [x, b - y]).reverse(),
    });
  }
  const up: Plane[] = [(x, y) => y - x, (x) => r - x];
  add("F", "front", ...up, (x) => s - x, (_, y) => e / 4 - y);
  add("G", "front", ...up, (x) => s - x, (_, y) => y - e / 4);
  add("H", "front", ...up, (x) => x - s);
  const side: Plane[] = [(x, y) => x - y, (x, y) => d - x - y];
  add("L", "side", ...side, (x, y) => y + s - x);
  const rest: Plane[] = [...side, (x, y) => x - y - s];
  if (parallel) {
    add("M", "side", ...rest, (x) => e / 2 - x);
    add("N", "side", ...rest, (x) => x - e / 2);
  } else add("M", "side", ...rest);
  const down: Plane[] = [(x, y) => x + y - d, (x) => x - r];
  add("J", "rear", ...down, (x, y) => d + s - x - y, (_, y) => r - y);
  add("K", "rear", ...down, (x) => r + s - x, (_, y) => y - r);
  add("I", "rear", ...down, (x) => x - r - s, (x, y) => x + y - d - s);
  return patches;
}
