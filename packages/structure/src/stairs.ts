import { MeshBuilder, type MeshData } from '@aethervtt/shard-mesh'

// Parametric stairs: straight, L-shaped and U-shaped flights with a landing, and spirals. One
// layout (the treads, the flights, the footprint) drives the mesh, the walking height and the
// railings, so what's drawn is what a token climbs. Local frame: the first step's front edge is
// centred on the origin, the stairs climb along +x, width across z, up y. Turning left is toward
// −z (facing +x with y up).

export const STAIR_KINDS = ['straight', 'L', 'U', 'spiral'] as const
export type StairKind = (typeof STAIR_KINDS)[number]
/** Which sides get a rail. 'auto' (the default): every open side, none where a wall is (the host says
 * where, `RailOptions.blocked`). The rest force it: both sides, one, or none. A U's solid core and a
 * spiral's column never get one. */
export const RAILINGS = ['auto', 'both', 'left', 'right', 'none'] as const
export type Railings = (typeof RAILINGS)[number]
/** A handrail's top over the stairs' pitch line (the line through the nosings), and over landings. */
export const RAIL_HEIGHT = 0.9
/** How far a rail's centre sits in from the stair's edge. */
export const RAIL_INSET = 0.05
/** A U's gap between flights below this is no well: the core is solid. */
export const MIN_WELL = 0.1

export interface StairsSpec {
  kind: StairKind
  /** Clear width of a flight (spiral: from the column to the outer edge). */
  width: number
  /** Total height climbed. */
  rise: number
  /** Total tread length along the flights, landings excluded (spiral: ignored). */
  run: number
  /** Which way an L, U or spiral turns. Default 'left'. */
  turn?: 'left' | 'right'
  /** Default 'auto'. */
  railings?: Railings
  /** U: the gap between the two flights (an open well), metres. Default 0: a solid core. */
  well?: number
  /** Target height of one step; the count rounds to it. Default 0.18 m. */
  stepRise?: number
  /** Spiral: how far round it goes, degrees. Default 270. */
  sweep?: number
}

/** A rectangular tread (or landing), axis-aligned in the local frame, its top at `top`. */
export interface RectTread {
  x0: number
  x1: number
  z0: number
  z1: number
  top: number
}

/** A spiral tread: a ring sector from angle a0 to a1 (radians, about +y from +x), radii r0 to r1. */
export interface WedgeTread {
  a0: number
  a1: number
  r0: number
  r1: number
  top: number
}

/** A straight flight: where it starts, its direction, length, and heights at each end. */
export interface Flight {
  x: number
  z: number
  dx: number
  dz: number
  length: number
  h0: number
  h1: number
  width: number
}

export interface StairsLayout {
  steps: number
  stepRise: number
  /** Depth of one tread along its flight. */
  tread: number
  rects: RectTread[]
  wedges: WedgeTread[]
  flights: Flight[]
  /** Local bounds [minX, minY, minZ, maxX, maxY, maxZ]. */
  bounds: Float64Array
  /** Where you step off at the top (local x, z), and which way you're facing then. */
  top: { x: number; z: number; dx: number; dz: number }
}

const COLUMN = 0.12

/** How many steps a rise takes at a target step height (at least 2). */
export function stepCount(rise: number, stepRise = 0.18): number {
  return Math.max(2, Math.round(Math.max(0, rise) / Math.max(0.05, stepRise)))
}

/** The treads, flights and footprint of a stair. */
export function stairsLayout(spec: StairsSpec): StairsLayout {
  const steps = stepCount(spec.rise, spec.stepRise)
  const r = spec.rise / steps
  const w = Math.max(0.3, spec.width)
  const side = spec.turn === 'right' ? 1 : -1
  const rects: RectTread[] = []
  const wedges: WedgeTread[] = []
  const flights: Flight[] = []
  let top = { x: 0, z: 0, dx: 1, dz: 0 }
  let tread = 0
  if (spec.kind === 'spiral') {
    const sweep = ((spec.sweep ?? 270) * Math.PI) / 180
    const step = sweep / steps
    const R = COLUMN + w
    for (let i = 0; i < steps; i++) {
      // A left turn keeps the column on your left: the angle grows (x toward −z) for a left turn.
      const a0 = -side * i * step
      const a1 = -side * (i + 1) * step
      wedges.push({
        a0: Math.min(a0, a1),
        a1: Math.max(a0, a1),
        r0: COLUMN,
        r1: R,
        top: (i + 1) * r,
      })
    }
    tread = step * (COLUMN + w / 2)
    const end = -side * sweep
    const mid = COLUMN + w / 2
    // Travel is d/dθ of (cos θ, −sin θ), θ growing by −side.
    top = {
      x: Math.cos(end) * mid,
      z: -Math.sin(end) * mid,
      dx: Math.sin(end) * side,
      dz: Math.cos(end) * side,
    }
  } else {
    // Steps per flight, and the landings between them.
    const flightsN = spec.kind === 'straight' ? 1 : 2
    const n1 = flightsN === 1 ? steps : Math.ceil((steps - 1) / 2)
    const n2 = flightsN === 1 ? 0 : steps - 1 - n1
    const treadsN = n1 + n2
    tread = Math.max(0.15, spec.run / Math.max(1, treadsN))
    const half = w / 2
    // Flight 1 along +x from the origin.
    for (let i = 0; i < n1; i++)
      rects.push({ x0: i * tread, x1: (i + 1) * tread, z0: -half, z1: half, top: (i + 1) * r })
    flights.push({ x: 0, z: 0, dx: 1, dz: 0, length: n1 * tread, h0: 0, h1: n1 * r, width: w })
    const L1 = n1 * tread
    if (flightsN === 1) top = { x: L1, z: 0, dx: 1, dz: 0 }
    else {
      const hl = (n1 + 1) * r
      if (spec.kind === 'L') {
        // A square landing, then flight 2 to the side.
        rects.push({ x0: L1, x1: L1 + w, z0: -half, z1: half, top: hl })
        const zStart = side * half
        for (let i = 0; i < n2; i++) {
          const a = zStart + side * i * tread
          const b = zStart + side * (i + 1) * tread
          rects.push({
            x0: L1,
            x1: L1 + w,
            z0: Math.min(a, b),
            z1: Math.max(a, b),
            top: hl + (i + 1) * r,
          })
        }
        flights.push({
          x: L1 + half,
          z: zStart,
          dx: 0,
          dz: side,
          length: n2 * tread,
          h0: hl,
          h1: hl + n2 * r,
          width: w,
        })
        top = { x: L1 + half, z: zStart + side * n2 * tread, dx: 0, dz: side }
      } else {
        // A landing across both flights (and the well between), then flight 2 back alongside flight 1.
        const zFar = side * (w + Math.max(0, spec.well ?? 0))
        rects.push({
          x0: L1,
          x1: L1 + w,
          z0: Math.min(-side * half, zFar + side * half),
          z1: Math.max(-side * half, zFar + side * half),
          top: hl,
        })
        for (let i = 0; i < n2; i++) {
          const x1 = L1 - i * tread
          const x0 = L1 - (i + 1) * tread
          rects.push({ x0, x1, z0: zFar - half, z1: zFar + half, top: hl + (i + 1) * r })
        }
        flights.push({
          x: L1,
          z: zFar,
          dx: -1,
          dz: 0,
          length: n2 * tread,
          h0: hl,
          h1: hl + n2 * r,
          width: w,
        })
        top = { x: L1 - n2 * tread, z: zFar, dx: -1, dz: 0 }
      }
    }
  }
  const bounds = new Float64Array([Infinity, 0, Infinity, -Infinity, spec.rise, -Infinity])
  for (const t of rects) {
    bounds[0] = Math.min(bounds[0]!, t.x0)
    bounds[2] = Math.min(bounds[2]!, t.z0)
    bounds[3] = Math.max(bounds[3]!, t.x1)
    bounds[5] = Math.max(bounds[5]!, t.z1)
  }
  for (const t of wedges) {
    bounds[0] = Math.min(bounds[0]!, -t.r1)
    bounds[2] = Math.min(bounds[2]!, -t.r1)
    bounds[3] = Math.max(bounds[3]!, t.r1)
    bounds[5] = Math.max(bounds[5]!, t.r1)
  }
  return { steps, stepRise: r, tread, rects, wedges, flights, bounds, top }
}

/** The walking surface's height at a local point, or undefined off the stair. */
export function stairsHeightAt(layout: StairsLayout, x: number, z: number): number | undefined {
  let h: number | undefined
  for (const t of layout.rects)
    if (x >= t.x0 - 1e-9 && x <= t.x1 + 1e-9 && z >= t.z0 - 1e-9 && z <= t.z1 + 1e-9)
      h = Math.max(h ?? 0, t.top)
  if (layout.wedges.length) {
    const rad = Math.hypot(x, z)
    // Angles about +y: x → −z is positive (counter-clockwise seen from above).
    const a = Math.atan2(-z, x)
    for (const t of layout.wedges) {
      if (rad < t.r0 - 1e-9 || rad > t.r1 + 1e-9) continue
      for (const k of [-2, -1, 0, 1, 2]) {
        const aa = a + k * Math.PI * 2
        if (aa >= t.a0 - 1e-9 && aa <= t.a1 + 1e-9) h = Math.max(h ?? 0, t.top)
      }
    }
  }
  return h
}

/** A box between two corners into a builder. */
function block(
  b: MeshBuilder,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): void {
  const first = b.vertexCount
  b.box({ x: x1 - x0, y: y1 - y0, z: z1 - z0 })
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, first)
}

/**
 * The stair as meshes: its steps (solid blocks; spiral slabs round a column; a U's solid core as a
 * wall between its flights) and its railings (`stairsRails`: one mitred rail per open run, newels,
 * balusters). `options.blocked` says which edges a wall stands along (see `stairsEdges`).
 */
export function stairsMesh(
  spec: StairsSpec,
  layout = stairsLayout(spec),
  options: RailOptions = {},
): { steps: MeshData; rails: MeshData | null } {
  const s = MeshBuilder.create()
  for (const t of layout.rects) block(s, t.x0, 0, t.z0, t.x1, t.top, t.z1)
  if (layout.wedges.length) {
    const seg = 4
    for (const t of layout.wedges) {
      // A slab ring sector, 6 cm thick, its top at the step's height.
      const y1 = t.top
      const y0 = Math.max(0, t.top - 0.06)
      const pts: number[][] = []
      for (let k = 0; k <= seg; k++) {
        const a = t.a0 + ((t.a1 - t.a0) * k) / seg
        pts.push([Math.cos(a), -Math.sin(a)])
      }
      const ring = (r: number, y: number) => pts.map(([c, sn]) => s.vertex(c! * r, y, sn! * r))
      const it = ring(t.r0, y1)
      const ot = ring(t.r1, y1)
      const ib = ring(t.r0, y0)
      const ob = ring(t.r1, y0)
      for (let k = 0; k < seg; k++) {
        wind(s, it[k]!, ot[k]!, ot[k + 1]!, 0, 1, 0)
        wind(s, it[k]!, ot[k + 1]!, it[k + 1]!, 0, 1, 0)
        wind(s, ib[k]!, ob[k + 1]!, ob[k]!, 0, -1, 0)
        wind(s, ib[k]!, ib[k + 1]!, ob[k + 1]!, 0, -1, 0)
        const [c, sn] = [(pts[k]![0]! + pts[k + 1]![0]!) / 2, (pts[k]![1]! + pts[k + 1]![1]!) / 2]
        wind(s, ot[k]!, ob[k]!, ob[k + 1]!, c, 0, sn)
        wind(s, ot[k]!, ob[k + 1]!, ot[k + 1]!, c, 0, sn)
        wind(s, it[k]!, it[k + 1]!, ib[k + 1]!, -c, 0, -sn)
        wind(s, it[k]!, ib[k + 1]!, ib[k]!, -c, 0, -sn)
      }
      // The two flat ends.
      for (const [k, sign] of [
        [0, -1],
        [seg, 1],
      ] as const) {
        const [c, sn] = pts[k]!
        const nx = -sn! * sign
        const nz = c! * sign
        const a = it[k]!
        const b = ot[k]!
        const cc = ob[k]!
        const d = ib[k]!
        // (−sin, −cos) of the angle is the tangent toward increasing angle in (x, z).
        wind(s, a, b, cc, nx, 0, -nz)
        wind(s, a, cc, d, nx, 0, -nz)
      }
    }
    // The column.
    const first = s.vertexCount
    // It stands a rail's height over the top step, where the newel would be.
    const height = layout.bounds[4]! + RAIL_HEIGHT
    s.cylinder({ radius: COLUMN, height, sides: 16, caps: true })
    s.translate(0, height / 2, 0, first)
  }
  const core = stairsCore(spec, layout)
  if (core) coreWall(s, core)
  const rails = MeshBuilder.create()
  for (const run of stairsRails(spec, layout, options)) {
    sweepRail(rails, run.points, RAIL_SIZE)
    for (const [x, z, y0, y1] of run.newels)
      block(rails, x! - 0.045, y0!, z! - 0.045, x! + 0.045, y1!, z! + 0.045)
    for (const [x, z, y0, y1] of run.balusters)
      block(rails, x! - 0.0125, y0!, z! - 0.0125, x! + 0.0125, y1!, z! + 0.0125)
  }
  return { steps: s.finish(), rails: rails.vertexCount ? rails.finish() : null }
}

function wind(
  b: MeshBuilder,
  i: number,
  j: number,
  k: number,
  nx: number,
  ny: number,
  nz: number,
): void {
  const p = b.positions
  const ax = p[j * 3]! - p[i * 3]!
  const ay = p[j * 3 + 1]! - p[i * 3 + 1]!
  const az = p[j * 3 + 2]! - p[i * 3 + 2]!
  const cx = p[k * 3]! - p[i * 3]!
  const cy = p[k * 3 + 1]! - p[i * 3 + 1]!
  const cz = p[k * 3 + 2]! - p[i * 3 + 2]!
  const x = ay * cz - az * cy
  const y = az * cx - ax * cz
  const z = ax * cy - ay * cx
  if (x * nx + y * ny + z * nz >= 0) b.triangle(i, j, k)
  else b.triangle(i, k, j)
}

// --- railings --------------------------------------------------------------------------------
//
// Each side of a stair is a chain of edges along its walking line: flights (sloped) and landings
// (level), turning at the landings' corners. A rail runs along every open stretch of a side as one
// polyline: its top RAIL_HEIGHT over the pitch line (the nosings) on flights, level across landings,
// and easing from a landing up into the next flight one tread before it (or, at an inside corner
// with no landing to ease over, steeper for the first tread). It stops at the top nosing: nothing of
// it stands over the floor the stairs arrive at. Newels at each end and turn, balusters between.

const RAIL_SIZE = 0.055
const BALUSTER_GAP = 0.12
const NEWEL_CAP = 0.06

/** One edge of a stair a rail could run along, in the local frame. */
export interface StairEdge {
  /** Left or right of someone walking up. */
  side: 'left' | 'right'
  kind: 'flight' | 'landing'
  /** The stair's edge under it, plan [x, z] at each end. */
  a: [number, number]
  b: [number, number]
  /** Unit plan normal out of the stair. */
  out: [number, number]
  /** The pitch line's height at a and b (a rail's top is RAIL_HEIGHT above it). */
  y: [number, number]
}

export interface RailOptions {
  /** Whether a wall stands along an edge (`stairsEdges`' order), so 'auto' leaves it bare. */
  blocked?: (edge: StairEdge, index: number) => boolean
}

/** A continuous rail and its posts. Points are the handrail's top centreline, [x, y, z] local. */
export interface RailRun {
  side: 'left' | 'right'
  points: number[][]
  /** Posts at the ends (capped over the rail) and turns (under it): [x, z, base y, top y]. */
  newels: number[][]
  /** [x, z, base y, top y], evenly spaced between the newels. */
  balusters: number[][]
}

/** The solid core of a U with no well: a wall between its flights, its top following the rails. */
export interface StairCore {
  x0: number
  x1: number
  /** Where its two halves meet (the line between the flights). */
  z: number
  /** Both halves together. */
  thickness: number
  /** Which way (±z) from `z` flight 1 is: that half is flight 1's balustrade, the other flight 2's. */
  toward1: number
  /**
   * [x, top on flight 1's side, top on flight 2's side]: each its own flight's pitch line plus
   * RAIL_HEIGHT (level where the flight is: past its last nosing, along the landing's edge), never
   * above the higher one there. Flight 2's eases down over its last tread to meet the landing level.
   */
  top: number[][]
}

interface Leg {
  side: 'left' | 'right'
  kind: 'flight' | 'landing'
  a: [number, number]
  b: [number, number]
  out: [number, number]
  len: number
  /** Pitch-line height `t` metres from a. */
  y: (t: number) => number
  /** A flight climbing on from a landing: its nosing height at d metres from its first nosing, and d at a. */
  ease?: { nose: (d: number) => number; da: number }
}

const sideOf = (lateral: number): 'left' | 'right' => (lateral < 0 ? 'left' : 'right')

function legsOf(spec: StairsSpec, layout: StairsLayout): Leg[] {
  const legs: Leg[] = []
  const r = layout.stepRise
  const tread = layout.tread
  const i = RAIL_INSET
  const add = (
    side: 'left' | 'right',
    kind: 'flight' | 'landing',
    a: [number, number],
    b: [number, number],
    out: [number, number],
    y: (p: [number, number]) => number,
    ease?: Leg['ease'],
  ) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1e-6) return
    const ux = (b[0] - a[0]) / len
    const uz = (b[1] - a[1]) / len
    legs.push({ side, kind, a, b, out, len, y: (t) => y([a[0] + ux * t, a[1] + uz * t]), ease })
  }
  if (layout.wedges.length) {
    // A spiral: its outer edge only (the column is the inner one), sampled twice a step.
    const w0 = layout.wedges[0]!
    const R = w0.r1 - i
    const n = layout.steps
    const dir = spec.turn === 'right' ? -1 : 1
    const step = (w0.a1 - w0.a0) * dir
    const pt = (k: number): [number, number] => {
      const th = (k / 2) * step
      return [Math.cos(th) * R, -Math.sin(th) * R]
    }
    const side = spec.turn === 'right' ? 'left' : 'right'
    for (let k = 0; k < 2 * (n - 1); k++) {
      const a = pt(k)
      const b = pt(k + 1)
      const ya = r + (k / 2) * r
      const yb = r + ((k + 1) / 2) * r
      const mx = (a[0] + b[0]) / 2
      const mz = (a[1] + b[1]) / 2
      const ml = Math.hypot(mx, mz) || 1
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      legs.push({
        side,
        kind: 'flight',
        a,
        b,
        out: [mx / ml, mz / ml],
        len,
        y: (t) => ya + ((yb - ya) * t) / len,
      })
    }
    return legs
  }
  const f1 = layout.flights[0]!
  const f2 = layout.flights[1]
  const w = f1.width
  const h = w / 2
  const s = spec.turn === 'right' ? 1 : -1
  const n1 = Math.round(f1.length / tread)
  // Nosing height d metres up a flight from its first nosing, up to its last (or the landing's).
  const nose = (h0: number, maxD: number) => (d: number) =>
    h0 + r + Math.min(maxD, Math.max(0, d)) * (r / tread)
  const along =
    (ox: number, oz: number, dx: number, dz: number, f: (d: number) => number) =>
    (p: [number, number]) =>
      f((p[0] - ox) * dx + (p[1] - oz) * dz)
  if (!f2) {
    const up = along(0, 0, 1, 0, nose(0, (n1 - 1) * tread))
    for (const lat of [-1, 1]) {
      const z = lat * (h - i)
      add(sideOf(lat), 'flight', [0, z], [(n1 - 1) * tread, z], [0, lat], up)
    }
    return legs
  }
  const L1 = f1.length
  const hl = f1.h1 + r
  const n2 = Math.round(f2.length / tread)
  const Lf2 = Math.max(0, n2 - 1) * tread
  const up1 = along(0, 0, 1, 0, nose(0, L1))
  const level = () => hl
  const nose2 = nose(hl, Lf2)
  const up2 = along(f2.x, f2.z, f2.dx, f2.dz, nose2)
  const ease = (a: [number, number]) => ({
    nose: nose2,
    da: (a[0] - f2.x) * f2.dx + (a[1] - f2.z) * f2.dz,
  })
  const outer = sideOf(-s)
  const inner = sideOf(s)
  if (spec.kind === 'L') {
    const zo = -s * (h - i)
    const xo = L1 + w - i
    const d0: [number, number] = [xo, s * h]
    add(outer, 'flight', [0, zo], [L1, zo], [0, -s], up1)
    add(outer, 'landing', [L1, zo], [xo, zo], [0, -s], level)
    add(outer, 'landing', [xo, zo], d0, [1, 0], level)
    add(outer, 'flight', d0, [xo, s * (h + Lf2)], [1, 0], up2, ease(d0))
    const zi = s * (h - i)
    const c: [number, number] = [L1 + i, zi]
    add(inner, 'flight', [0, zi], c, [0, s], up1)
    add(inner, 'flight', c, [L1 + i, s * (h + Lf2)], [-1, 0], up2, ease(c))
    return legs
  }
  // U: flight 2 comes back along −x on the far side of the landing.
  const g = Math.max(0, spec.well ?? 0)
  const zo = -s * (h - i)
  const xo = L1 + w - i
  const zo2 = s * (w + g + h - i)
  const e0: [number, number] = [L1, zo2]
  add(outer, 'flight', [0, zo], [L1, zo], [0, -s], up1)
  add(outer, 'landing', [L1, zo], [xo, zo], [0, -s], level)
  add(outer, 'landing', [xo, zo], [xo, zo2], [1, 0], level)
  add(outer, 'landing', [xo, zo2], e0, [0, s], level)
  add(outer, 'flight', e0, [L1 - Lf2, zo2], [0, s], up2, ease(e0))
  if (g >= MIN_WELL) {
    // An open well: the inner rail wraps it, across the landing's edge.
    const zi = s * (h - i)
    const zi2 = s * (h + g + i)
    const c1: [number, number] = [L1 + i, zi]
    const c2: [number, number] = [L1 + i, zi2]
    add(inner, 'flight', [0, zi], c1, [0, s], up1)
    add(inner, 'landing', c1, c2, [-1, 0], level)
    add(inner, 'flight', c2, [L1 - Lf2, zi2], [0, -s], up2, ease(c2))
  }
  return legs
}

function edgeOf(l: Leg): StairEdge {
  const i = RAIL_INSET
  return {
    side: l.side,
    kind: l.kind,
    a: [l.a[0] + l.out[0] * i, l.a[1] + l.out[1] * i],
    b: [l.b[0] + l.out[0] * i, l.b[1] + l.out[1] * i],
    out: [l.out[0], l.out[1]],
    y: [l.y(0), l.y(l.len)],
  }
}

/**
 * The edges a rail could run along, side by side, bottom to top: what a host tests against its
 * walls to answer `RailOptions.blocked` (the index is this order). A U's solid core and a spiral's
 * column have none: they never take a rail.
 */
export function stairsEdges(spec: StairsSpec, layout = stairsLayout(spec)): StairEdge[] {
  return legsOf(spec, layout).map(edgeOf)
}

/** A U with no well: the wall between its flights, or undefined. */
export function stairsCore(spec: StairsSpec, layout = stairsLayout(spec)): StairCore | undefined {
  if (spec.kind !== 'U' || (spec.well ?? 0) >= MIN_WELL) return undefined
  const f1 = layout.flights[0]!
  const f2 = layout.flights[1]
  if (!f2) return undefined
  const r = layout.stepRise
  const tread = layout.tread
  const h = f1.width / 2
  const s = spec.turn === 'right' ? 1 : -1
  const g = Math.max(0, spec.well ?? 0)
  const L1 = f1.length
  const hl = f1.h1 + r
  const n2 = Math.round(f2.length / tread)
  // From flight 1's first step to the landing; where flight 2 has ended (a shorter upper flight)
  // the core is flight 1's balustrade alone.
  const x0 = 0
  const end2 = L1 - f2.length
  // Each flight's pitch line (its nosings) at x; flight 2 eases from its second nosing down to the
  // landing over the last tread before it, as its rail does.
  const y1 = (x: number) => r + Math.min(L1, Math.max(0, x)) * (r / tread)
  const pitch2 = (d: number) => hl + r + Math.min((n2 - 1) * tread, Math.max(0, d)) * (r / tread)
  const y2 = (x: number) => {
    const d = L1 - x
    if (d >= tread || n2 < 2) return pitch2(d)
    return hl + ((pitch2(tread) - hl) * Math.max(0, d)) / tread
  }
  const xs = new Set<number>([x0, L1])
  for (let x = 0; x < L1 - 1e-9; x += tread) if (x > x0) xs.add(x)
  for (let k = 0; k <= n2; k++) xs.add(L1 - k * tread)
  // Flight 2's side drops to flight 1's where flight 2 ends: two points on that line.
  if (end2 > 1e-9) xs.add(end2 - 1e-6)
  const top = [...xs]
    .filter((x) => x >= x0 - 1e-9 && x <= L1 + 1e-9)
    .sort((a, b) => a - b)
    .map((x) => {
      const a = y1(x) + RAIL_HEIGHT
      const b = (x < end2 - 1e-9 ? y1(x) : y2(x)) + RAIL_HEIGHT
      const hi = Math.max(a, b)
      return [x, Math.min(a, hi), Math.min(b, hi)]
    })
  return { x0, x1: L1, z: s * (h + g / 2), thickness: Math.max(g, 0.12), toward1: -s, top }
}

/**
 * The rails, one run per open stretch of a side (`railings`: 'auto' leaves out every edge
 * `options.blocked` says a wall stands along). Each run is continuous: sloped on flights, level
 * across landings, mitred round corners, from the bottom nosing to the top one.
 */
export function stairsRails(
  spec: StairsSpec,
  layout = stairsLayout(spec),
  options: RailOptions = {},
): RailRun[] {
  const mode = spec.railings ?? 'auto'
  if (mode === 'none') return []
  const legs = legsOf(spec, layout)
  const on = legs.map((l, k) =>
    mode === 'both' ? true : mode === 'auto' ? !options.blocked?.(edgeOf(l), k) : l.side === mode,
  )
  const runs: RailRun[] = []
  let cur: Leg[] = []
  const flush = () => {
    if (cur.length) runs.push(railRun(layout, cur))
    cur = []
  }
  legs.forEach((l, k) => {
    const prev = cur[cur.length - 1]
    const joined =
      prev && prev.side === l.side && Math.hypot(prev.b[0] - l.a[0], prev.b[1] - l.a[1]) < 1e-6
    if (!on[k] || !joined) flush()
    if (on[k]) cur.push(l)
  })
  flush()
  return runs
}

function railRun(layout: StairsLayout, legs: Leg[]): RailRun {
  const tread = layout.tread
  // Pitch-line points [x, z, y] and their distance along the run.
  const pts: number[][] = []
  const dist: number[] = []
  const push = (x: number, z: number, y: number) => {
    const last = pts[pts.length - 1]
    if (last && Math.hypot(last[0]! - x, last[1]! - z) < 1e-6) {
      last[2] = y
      return
    }
    dist.push(last ? dist[dist.length - 1]! + Math.hypot(last[0]! - x, last[1]! - z) : 0)
    pts.push([x, z, y])
  }
  legs.forEach((l, k) => {
    const ux = (l.b[0] - l.a[0]) / l.len
    const uz = (l.b[1] - l.a[1]) / l.len
    if (k === 0) push(l.a[0], l.a[1], l.y(0))
    if (l.ease && k > 0) {
      // Ease up from the level behind: start rising `back` before this flight (a tread, if the
      // landing is that long) and meet its pitch line `tread − back` into it.
      let land = 0
      for (let j = k - 1; j >= 0 && legs[j]!.kind === 'landing'; j--) land += legs[j]!.len
      const back = Math.min(tread, land)
      const S = dist[dist.length - 1]!
      const yFrom = pts[pts.length - 1]![2]!
      const dEnd = tread - back
      const tEnd = Math.min(l.len, Math.max(0, dEnd - l.ease.da))
      const yEnd = l.ease.nose(l.ease.da + tEnd)
      if (back > 1e-6) {
        // Split the run where the rise starts.
        const at = S - back
        let j = dist.length - 1
        while (j > 0 && dist[j - 1]! > at) j--
        const p0 = pts[j - 1]!
        const p1 = pts[j]!
        const f = (at - dist[j - 1]!) / (dist[j]! - dist[j - 1]! || 1)
        if (f > 1e-6 && f < 1 - 1e-6) {
          pts.splice(j, 0, [p0[0]! + (p1[0]! - p0[0]!) * f, p0[1]! + (p1[1]! - p0[1]!) * f, yFrom])
          dist.splice(j, 0, at)
        }
      }
      const total = back + tEnd
      for (let j = 0; j < pts.length; j++) {
        const t = dist[j]! - (S - back)
        if (t > 1e-6 && total > 1e-6) pts[j]![2] = yFrom + ((yEnd - yFrom) * t) / total
      }
      if (tEnd > 1e-6) push(l.a[0] + ux * tEnd, l.a[1] + uz * tEnd, yEnd)
    }
    push(l.b[0], l.b[1], l.y(l.len))
  })
  const points = pts.map(([x, z, y]) => [x!, y! + RAIL_HEIGHT, z!])
  const ground = (x: number, z: number, y: number) => stairsHeightAt(layout, x, z) ?? Math.max(0, y)
  // Newels at the ends and where the run turns.
  const newelAt: number[] = []
  for (let j = 0; j < pts.length; j++) {
    if (j === 0 || j === pts.length - 1) {
      newelAt.push(j)
      continue
    }
    const a = pts[j - 1]!
    const b = pts[j]!
    const c = pts[j + 1]!
    const ax = b[0]! - a[0]!
    const az = b[1]! - a[1]!
    const bx = c[0]! - b[0]!
    const bz = c[1]! - b[1]!
    const cos = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1)
    if (cos < Math.cos((20 * Math.PI) / 180)) newelAt.push(j)
  }
  // End newels stand a cap over the rail; at a turn the rail runs on over its newel, unbroken.
  const newels = newelAt.map((j, k) => {
    const [x, z, y] = pts[j]!
    const end = k === 0 || k === newelAt.length - 1
    return [x!, z!, ground(x!, z!, y!), y! + RAIL_HEIGHT + (end ? NEWEL_CAP : -RAIL_SIZE)]
  })
  // Balusters, evenly spaced, clear of the newels.
  const balusters: number[][] = []
  const total = dist[dist.length - 1]!
  const count = Math.max(0, Math.ceil(total / BALUSTER_GAP) - 1)
  const newelD = newelAt.map((j) => dist[j]!)
  let j = 1
  for (let k = 1; k <= count; k++) {
    const d = (total * k) / (count + 1)
    if (newelD.some((q) => Math.abs(q - d) < 0.06)) continue
    while (j < dist.length - 1 && dist[j]! < d) j++
    const p0 = pts[j - 1]!
    const p1 = pts[j]!
    const f = (d - dist[j - 1]!) / (dist[j]! - dist[j - 1]! || 1)
    const x = p0[0]! + (p1[0]! - p0[0]!) * f
    const z = p0[1]! + (p1[1]! - p0[1]!) * f
    const y = p0[2]! + (p1[2]! - p0[2]!) * f
    balusters.push([x, z, ground(x, z, y), y + RAIL_HEIGHT - RAIL_SIZE])
  }
  return { side: legs[0]!.side, points, newels, balusters }
}

/** A square handrail along a polyline (its top centreline), mitred in plan at every joint. */
function sweepRail(b: MeshBuilder, points: number[][], size: number): void {
  const n = points.length
  if (n < 2) return
  const dirs: number[][] = []
  for (let k = 0; k + 1 < n; k++) {
    const dx = points[k + 1]![0]! - points[k]![0]!
    const dz = points[k + 1]![2]! - points[k]![2]!
    const l = Math.hypot(dx, dz) || 1
    dirs.push([dx / l, dz / l])
  }
  // Each joint's ring: four corners, the sideways offset along the plan bisector.
  const rings = points.map((p, k) => {
    const din = dirs[Math.max(0, k - 1)]!
    const dout = dirs[Math.min(dirs.length - 1, k)]!
    // Left of travel is (dz, −dx).
    const lx = din[1]! + dout[1]!
    const lz = -din[0]! - dout[0]!
    const ll = Math.hypot(lx, lz) || 1
    const mx = lx / ll
    const mz = lz / ll
    const k2 = 1 / Math.max(0.2, mx * din[1]! - mz * din[0]!)
    const ox = mx * (size / 2) * k2
    const oz = mz * (size / 2) * k2
    const [x, y, z] = p as [number, number, number]
    return [
      [x + ox, y, z + oz],
      [x - ox, y, z - oz],
      [x - ox, y - size, z - oz],
      [x + ox, y - size, z + oz],
    ]
  })
  for (let k = 0; k + 1 < n; k++) {
    const A = rings[k]!
    const B = rings[k + 1]!
    const ref = [
      (points[k]![0]! + points[k + 1]![0]!) / 2,
      (points[k]![1]! + points[k + 1]![1]!) / 2 - size / 2,
      (points[k]![2]! + points[k + 1]![2]!) / 2,
    ]
    for (let c = 0; c < 4; c++) face(b, [A[c]!, B[c]!, B[(c + 1) % 4]!, A[(c + 1) % 4]!], ref)
  }
  // End caps, facing away from the rail's next point.
  for (const [k, q] of [
    [0, 1],
    [n - 1, n - 2],
  ] as const) {
    const p = points[q]!
    face(b, rings[k]!, [p[0]!, p[1]! - size / 2, p[2]!])
  }
}

/** A flat quad facing away from `ref`, with its own normal (hard edges). */
function face(b: MeshBuilder, q: number[][], ref: number[]): void {
  const [p0, p1, p2, p3] = q as [number[], number[], number[], number[]]
  const ux = p1[0]! - p0[0]!
  const uy = p1[1]! - p0[1]!
  const uz = p1[2]! - p0[2]!
  const vx = p2[0]! - p0[0]!
  const vy = p2[1]! - p0[1]!
  const vz = p2[2]! - p0[2]!
  let nx = uy * vz - uz * vy
  let ny = uz * vx - ux * vz
  let nz = ux * vy - uy * vx
  const l = Math.hypot(nx, ny, nz)
  if (l < 1e-12) return
  nx /= l
  ny /= l
  nz /= l
  const cx = (p0[0]! + p1[0]! + p2[0]! + p3[0]!) / 4 - ref[0]!
  const cy = (p0[1]! + p1[1]! + p2[1]! + p3[1]!) / 4 - ref[1]!
  const cz = (p0[2]! + p1[2]! + p2[2]! + p3[2]!) / 4 - ref[2]!
  const flip = nx * cx + ny * cy + nz * cz < 0
  if (flip) {
    nx = -nx
    ny = -ny
    nz = -nz
  }
  const v = q.map((p) => b.vertex(p[0]!, p[1]!, p[2]!, nx, ny, nz))
  if (flip) b.triangle(v[0]!, v[2]!, v[1]!).triangle(v[0]!, v[3]!, v[2]!)
  else b.triangle(v[0]!, v[1]!, v[2]!).triangle(v[0]!, v[2]!, v[3]!)
}

const CORE_CAP = 0.04
const CORE_OVERHANG = 0.015

/** A U's solid core: two half-walls back to back, each capped, each at its own flight's height. */
function coreWall(b: MeshBuilder, core: StairCore): void {
  const t = core.thickness / 2
  for (const [k, dir] of [
    [1, core.toward1],
    [2, -core.toward1],
  ] as const) {
    const zIn = core.z
    const zOut = core.z + dir * t
    const tops = core.top.map((p) => [p[0]!, p[k]!])
    prism(b, tops, zIn, zOut, (y) => 0 * y, -CORE_CAP)
    // The cap: a thin slab along the top, standing proud of the outer face.
    prism(b, tops, zIn, zOut + dir * CORE_OVERHANG, (y) => y - CORE_CAP, 0)
  }
}

/** A solid between z0 and z1 under a profile of [x, y] (offset by `lift`), down to `bottom(y)`. */
function prism(
  b: MeshBuilder,
  top: number[][],
  z0: number,
  z1: number,
  bottom: (y: number) => number,
  lift: number,
): void {
  const zm = (z0 + z1) / 2
  const pts = top.map(([x, y]) => [x!, bottom(y!), y! + lift])
  for (let k = 0; k + 1 < pts.length; k++) {
    const [xa, ba, ya] = pts[k] as [number, number, number]
    const [xb, bb, yb] = pts[k + 1] as [number, number, number]
    const mid = [(xa + xb) / 2, (ba + ya + bb + yb) / 4, zm]
    for (const z of [z0, z1])
      face(
        b,
        [
          [xa, ba, z],
          [xb, bb, z],
          [xb, yb, z],
          [xa, ya, z],
        ],
        mid,
      )
    face(
      b,
      [
        [xa, ya, z0],
        [xb, yb, z0],
        [xb, yb, z1],
        [xa, ya, z1],
      ],
      [mid[0]!, mid[1]! - 10, zm],
    )
    face(
      b,
      [
        [xa, ba, z0],
        [xb, bb, z0],
        [xb, bb, z1],
        [xa, ba, z1],
      ],
      [mid[0]!, mid[1]! + 10, zm],
    )
  }
  for (const [k, ref] of [
    [0, 1],
    [pts.length - 1, pts.length - 2],
  ] as const) {
    const [x, bo, y] = pts[k] as [number, number, number]
    face(
      b,
      [
        [x, bo, z0],
        [x, bo, z1],
        [x, y, z1],
        [x, y, z0],
      ],
      [pts[ref]![0]!, (bo + y) / 2, zm],
    )
  }
}
