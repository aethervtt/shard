// Handle shapes (0140): each one a unit 2D outline in its local x–z plane (x is the handle's
// direction, z = x × normal), which the meshes extrude and hit testing projects. An arrow runs from
// 0 to 1 along x; the others are centred and fit a circle of diameter 1.

export const HANDLE_SHAPES = ['arrow', 'double', 'cross', 'button', 'ring'] as const
export type HandleShape = (typeof HANDLE_SHAPES)[number]

/** Points of an arc from a0 to a1 about (cx, cz), both ends included, as x, z pairs. */
function arc(out: number[], cx: number, cz: number, r: number, a0: number, a1: number, n: number) {
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    out.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r)
  }
}

/** Drops repeated points (and a last point equal to the first). */
function dedupe(pts: number[]): Float64Array {
  const out: number[] = []
  for (let i = 0; i < pts.length; i += 2) {
    const n = out.length
    if (n === 0 || Math.hypot(pts[i]! - out[n - 2]!, pts[i + 1]! - out[n - 1]!) > 1e-4)
      out.push(pts[i]!, pts[i + 1]!)
  }
  if (Math.hypot(out[0]! - out[out.length - 2]!, out[1]! - out[out.length - 1]!) < 1e-4) {
    out.length -= 2
  }
  return new Float64Array(out)
}

/** A fat arrow along +x from 0 to 1: a round tail, a broad head with a softened tip. */
function arrow(): Float64Array {
  const w = 0.15
  const hw = 0.37
  const neck = 0.5
  const pts: number[] = []
  arc(pts, w, 0, w, Math.PI * 0.5, Math.PI * 1.5, 12)
  pts.push(neck, -w, neck - 0.03, -hw, neck + 0.02, -hw - 0.005)
  arc(pts, 0.94, 0, 0.06, -Math.PI * 0.32, Math.PI * 0.32, 6)
  pts.push(neck + 0.02, hw + 0.005, neck - 0.03, hw, neck, w)
  return dedupe(pts)
}

/** Two heads, from −0.5 to 0.5 along x: slide along. */
function double(): Float64Array {
  const w = 0.1
  const hw = 0.26
  const neck = 0.22
  const tip = 0.5
  return new Float64Array([
    -tip,
    0,
    -neck,
    -hw,
    -neck,
    -w,
    neck,
    -w,
    neck,
    -hw,
    tip,
    0,
    neck,
    hw,
    neck,
    w,
    -neck,
    w,
    -neck,
    hw,
  ])
}

/** Four arrows from the centre, tips at ±0.5 on x and z: move. */
function cross(): Float64Array {
  const k = 0.5 / 0.66
  const w = 0.09 * k
  const s = 0.4 * k
  const hw = 0.2 * k
  const tip = 0.5
  const arm = [w, -w, s, -w, s, -hw, tip, 0, s, hw, s, w]
  const out: number[] = []
  for (let q = 0; q < 4; q++) {
    const c = Math.round(Math.cos((q * Math.PI) / 2))
    const sn = Math.round(Math.sin((q * Math.PI) / 2))
    for (let i = 0; i < arm.length; i += 2) {
      const x = arm[i]!
      const z = arm[i + 1]!
      out.push(x * c - z * sn, x * sn + z * c)
    }
  }
  return new Float64Array(out)
}

/** A circle of diameter 1 (the button, and the ring's centreline). */
function circle(n: number): Float64Array {
  const out = new Float64Array(n * 2)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    out[i * 2] = Math.cos(a) * 0.5
    out[i * 2 + 1] = Math.sin(a) * 0.5
  }
  return out
}

const OUTLINES: Record<HandleShape, Float64Array> = {
  arrow: arrow(),
  double: double(),
  cross: cross(),
  button: circle(32),
  ring: circle(64),
}

/**
 * A shape's unit outline in its local x–z plane, as x, z pairs: what its mesh extrudes and what
 * hit testing projects. A ring's is its centreline. Shared: don't write to it.
 */
export function handleOutline(shape: HandleShape): Float64Array {
  return OUTLINES[shape]
}

/** Extrusion depth (along the normal) of each flat shape, relative to its size, and its bevel. */
export const SHAPE_THICKNESS: Record<HandleShape, readonly [number, number]> = {
  arrow: [0.16, 0.05],
  double: [0.13, 0.04],
  cross: [0.12 * (0.5 / 0.66), 0.035 * (0.5 / 0.66)],
  button: [0.16, 0.04],
  ring: [0, 0],
}

/** Half the side of a cross's middle: a grab inside it moves freely, outside it takes an arm. */
export const CROSS_CENTER = 0.12
