// Parametric openings: one outline drives the hole, the reveal, the frame and the leaf (or glass),
// so they can't disagree. An outline lives in opening space: u along the wall from the opening's
// start (0 to width), v up from its sill (0 to height), counter-clockwise from (0, 0): the bottom
// edge, the right jamb up to the springline, the head over the top (an arc or two), the left jamb
// back down. The frame is the band between the outline and the outline inset by the frame width;
// the leaf or the glass is that inset outline.

export const OPENING_SHAPES = ['rect', 'round', 'segmental', 'pointed'] as const
export type OpeningShapeKind = (typeof OPENING_SHAPES)[number]

/** Arc segments over a half circle; fewer over flatter arcs. */
export const ARC_SEGMENTS = 24

/**
 * The rise an outline really takes (the height of its head above the springline): a round head
 * is half the width; a segmental one at most that; a pointed one at least that (lower would be a
 * segmental arch); every one at most the opening's height. 0 for rect.
 */
export function effectiveRise(
  shape: OpeningShapeKind,
  width: number,
  height: number,
  rise: number,
): number {
  if (shape === 'rect' || width <= 0 || height <= 0) return 0
  const half = width / 2
  let r =
    shape === 'round' ? half : shape === 'segmental' ? Math.min(half, rise) : Math.max(half, rise)
  if (!(r > 0)) r = half * 0.4
  return Math.min(height, r)
}

/** A shape's rise when none is given: a round head, a quarter-width segment, an equilateral point. */
export function defaultRise(shape: OpeningShapeKind, width: number): number {
  if (shape === 'segmental') return width * 0.25
  if (shape === 'pointed') return width * (Math.sqrt(3) / 2)
  return shape === 'round' ? width / 2 : 0
}

/**
 * An opening's outline, flat [u0, v0, u1, v1, …], counter-clockwise from (0, 0). Vertex 0 is the
 * bottom-left corner, 1 the bottom-right, 2 the right springline; the last is the left springline.
 * Round heads put a vertex at the apex. `segments` is per half circle of arc.
 */
export function openingOutline(
  shape: OpeningShapeKind,
  width: number,
  height: number,
  rise: number,
  segments = ARC_SEGMENTS,
): Float64Array {
  const w = Math.max(0, width)
  const h = Math.max(0, height)
  const r = effectiveRise(shape, w, h, rise)
  const spring = h - r
  const pts: number[] = [0, 0, w, 0, w, spring]
  if (shape === 'rect' || r <= 1e-9) {
    pts.push(0, h)
    // Rect: (0,0) (w,0) (w,h) (0,h).
    return Float64Array.from(pts)
  }
  if (shape === 'round' || shape === 'segmental') {
    // A circle through both springlines and the apex.
    const half = w / 2
    const R = (half * half + r * r) / (2 * r)
    const cy = spring + r - R
    const t0 = Math.atan2(spring - cy, half)
    const t1 = Math.PI - t0
    // An even count, so a vertex lands on the apex.
    let n = Math.max(2, Math.ceil(((t1 - t0) / Math.PI) * segments))
    if (n % 2 === 1) n++
    for (let i = 1; i < n; i++) {
      const t = t0 + ((t1 - t0) * i) / n
      pts.push(half + Math.cos(t) * R, cy + Math.sin(t) * R)
    }
  } else {
    // Pointed: two arcs centred on the springline, meeting at the apex.
    const half = w / 2
    const cx = (half * half + r * r) / w
    const R = cx
    // Right arc: centre (w − cx, spring), from angle 0 (the right springline) to the apex.
    const ta = Math.atan2(r, cx - half)
    const n = Math.max(2, Math.ceil((ta / Math.PI) * segments))
    for (let i = 1; i < n; i++) {
      const t = (ta * i) / n
      pts.push(w - cx + Math.cos(t) * R, spring + Math.sin(t) * R)
    }
    pts.push(half, h)
    // Left arc: centre (cx, spring), from the apex down to the left springline.
    for (let i = 1; i < n; i++) {
      const t = Math.PI - ta + (ta * i) / n
      pts.push(cx + Math.cos(t) * R, spring + Math.sin(t) * R)
    }
  }
  pts.push(0, spring)
  return Float64Array.from(pts)
}

/**
 * The outline moved in by `d` on every edge, with mitred corners, keeping its vertex count (vertex
 * i of the result is vertex i moved in): the frame's inner edge, and the leaf. `bottom` is the
 * inset of edge 0 (the sill): 0 for a door, whose frame stops at the floor.
 */
export function insetOutline(outline: ArrayLike<number>, d: number, bottom = d): Float64Array {
  const n = outline.length >> 1
  const out = new Float64Array(n * 2)
  // Each edge's inward normal (left of a counter-clockwise walk) and its offset.
  const nx = new Float64Array(n)
  const ny = new Float64Array(n)
  const off = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const dx = outline[j * 2]! - outline[i * 2]!
    const dy = outline[j * 2 + 1]! - outline[i * 2 + 1]!
    const l = Math.sqrt(dx * dx + dy * dy)
    nx[i] = l > 0 ? -dy / l : 0
    ny[i] = l > 0 ? dx / l : 0
    off[i] = i === 0 ? bottom : d
  }
  for (let i = 0; i < n; i++) {
    // Vertex i joins edge i − 1 (before it) and edge i (after it).
    const p = (i + n - 1) % n
    let ex = nx[p]!
    let ey = ny[p]!
    let fx = nx[i]!
    let fy = ny[i]!
    // A zero-length edge takes its neighbour's normal.
    if (ex === 0 && ey === 0) {
      ex = fx
      ey = fy
    }
    if (fx === 0 && fy === 0) {
      fx = ex
      fy = ey
    }
    const x = outline[i * 2]!
    const y = outline[i * 2 + 1]!
    // Solve (q − x)·e = off[p] and (q − x)·f = off[i] for the offset q.
    const det = ex * fy - ey * fx
    const a = off[p]!
    const b = off[i]!
    if (Math.abs(det) < 1e-9) {
      out[i * 2] = x + fx * b
      out[i * 2 + 1] = y + fy * b
    } else {
      out[i * 2] = x + (a * fy - b * ey) / det
      out[i * 2 + 1] = y + (b * ex - a * fx) / det
    }
  }
  return out
}

/** Why an opening doesn't fit its wall, or null when it does. */
export type OpeningProblem = 'too-tall' | 'off-wall' | 'overlap' | 'too-small' | null

/** The parts of an opening the fit check reads. */
export interface OpeningSpan {
  offset: number
  width: number
  height: number
  sill: number
}

/**
 * Whether an opening fits its wall: inside its length, under its top (a hole would otherwise be cut
 * short there, its head and frame clipped), and clear of the other openings. What an editor paints
 * amber before it places one; `wallPieces` itself still clips.
 */
export function openingFit(
  o: OpeningSpan,
  wallLength: number,
  wallHeight: number,
  others: readonly OpeningSpan[] = [],
  gap = 0.05,
): OpeningProblem {
  if (o.width <= 0.05 || o.height <= 0.05) return 'too-small'
  if (o.offset < -1e-6 || o.offset + o.width > wallLength + 1e-6) return 'off-wall'
  if (o.sill + o.height > wallHeight + 1e-6) return 'too-tall'
  for (const q of others) {
    if (q === o) continue
    if (o.offset < q.offset + q.width + gap && q.offset < o.offset + o.width + gap) return 'overlap'
  }
  return null
}

/** A convex polygon clipped to u ≤ at (Sutherland–Hodgman), flat pairs. */
export function clipLeft(poly: ArrayLike<number>, at: number): Float64Array {
  const n = poly.length >> 1
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const ax = poly[i * 2]!
    const ay = poly[i * 2 + 1]!
    const bx = poly[j * 2]!
    const by = poly[j * 2 + 1]!
    const ain = ax <= at + 1e-9
    const bin = bx <= at + 1e-9
    if (ain) out.push(ax, ay)
    if (ain !== bin) {
      const t = (at - ax) / (bx - ax)
      out.push(at, ay + (by - ay) * t)
    }
  }
  return Float64Array.from(out)
}

/**
 * A leaf (or a pane) as a unit prism for `placeLeaf`'s transform: the polygon mapped so its box
 * `[u0, u1] × [v0, v1]` is x, y ∈ [0, 1], extruded over z ∈ [−½, ½]. Flat normals; uv = (x, 1 − y)
 * on the faces. `polygon` must be convex (an inset outline, or a half of one).
 */
export function leafPrism(
  polygon: ArrayLike<number>,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
): { positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint16Array } {
  const n = polygon.length >> 1
  const pos: number[] = []
  const nrm: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const su = u1 - u0 || 1
  const sv = v1 - v0 || 1
  const X = (i: number) => (polygon[i * 2]! - u0) / su
  const Y = (i: number) => (polygon[i * 2 + 1]! - v0) / sv
  const vert = (x: number, y: number, z: number, a: number, b: number, c: number) => {
    pos.push(x, y, z)
    nrm.push(a, b, c)
    uv.push(x, 1 - y)
    return pos.length / 3 - 1
  }
  // Front (+z) and back (−z) faces as fans; the polygon is counter-clockwise seen from +z.
  for (const z of [0.5, -0.5]) {
    const first = pos.length / 3
    for (let i = 0; i < n; i++) vert(X(i), Y(i), z, 0, 0, Math.sign(z))
    for (let i = 1; i + 1 < n; i++)
      if (z > 0) idx.push(first, first + i, first + i + 1)
      else idx.push(first, first + i + 1, first + i)
  }
  // Sides, one flat quad per edge, facing out.
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const dx = X(j) - X(i)
    const dy = Y(j) - Y(i)
    const l = Math.sqrt(dx * dx + dy * dy)
    if (l < 1e-9) continue
    const ox = dy / l
    const oy = -dx / l
    const a = vert(X(i), Y(i), 0.5, ox, oy, 0)
    const b = vert(X(j), Y(j), 0.5, ox, oy, 0)
    const c = vert(X(j), Y(j), -0.5, ox, oy, 0)
    const d = vert(X(i), Y(i), -0.5, ox, oy, 0)
    idx.push(a, d, c, a, c, b)
  }
  return {
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nrm),
    uvs: Float32Array.from(uv),
    indices: Uint16Array.from(idx),
  }
}
