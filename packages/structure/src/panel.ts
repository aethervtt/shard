import { type Centerline, pointAt } from './curve'
import type { MeshBuilder, Piece, WallShape } from './geometry'

// The wall around a shaped opening (round, segmental and pointed heads): a panel piece spans the
// opening's box [s0, s1] × [y0, y1] and draws what of it isn't hole: the spandrels between the
// head and the box's top on both faces, and the reveal (the outline swept through the wall). The
// frame piece over the same box draws the band between the outline and its inset. Both come from
// the one outline on the piece (PanelShape), as does the leaf, so none of them can disagree.

/** A shaped opening's outlines, in opening space (u from the piece's s0, v from its y0). */
export interface PanelShape {
  /** Counter-clockwise from (0, 0): bottom, right jamb, head, left jamb (openingOutline). */
  outline: Float64Array
  /** The outline inset by the frame width (insetOutline), same vertex count. */
  inner: Float64Array
  /** Doors: the bottom edge is the floor, with no reveal and no frame along it. */
  open: boolean
  /** How far the frame stands out from each face. */
  frameDepth: number
  /**
   * Where the wall's top cuts the opening (v), when it's taller than the wall (a cutaway stub, or
   * an arch over a half wall): the shape is cut there, never squashed. Infinity when it fits.
   */
  clip: number
}

/** A polygon cut to v ≤ at (Sutherland–Hodgman); keeps its order, so vertex 2 stays the right jamb's top. */
export function clipTop(poly: ArrayLike<number>, at: number): Float64Array {
  if (!Number.isFinite(at)) return Float64Array.from(poly)
  const n = poly.length >> 1
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const ax = poly[i * 2]!
    const ay = poly[i * 2 + 1]!
    const bx = poly[j * 2]!
    const by = poly[j * 2 + 1]!
    const ain = ay <= at + 1e-9
    const bin = by <= at + 1e-9
    if (ain) out.push(ax, Math.min(ay, at))
    if (ain !== bin) {
      const t = (at - ay) / (by - ay)
      out.push(ax + (bx - ax) * t, at)
    }
  }
  // Drop repeats (a vertex exactly on the cut).
  const clean: number[] = []
  for (let k = 0; k < out.length; k += 2) {
    const px = clean[clean.length - 2]
    const py = clean[clean.length - 1]
    if (px !== undefined && Math.abs(px - out[k]!) < 1e-9 && Math.abs(py! - out[k + 1]!) < 1e-9)
      continue
    clean.push(out[k]!, out[k + 1]!)
  }
  if (
    clean.length >= 4 &&
    Math.abs(clean[0]! - clean[clean.length - 2]!) < 1e-9 &&
    Math.abs(clean[1]! - clean[clean.length - 1]!) < 1e-9
  )
    clean.length -= 2
  return Float64Array.from(clean)
}

/** Where a cut outline meets its top: the hole's extent [uL, uR] at v = at (or undefined). */
function holeAtTop(poly: ArrayLike<number>, at: number): [number, number] | undefined {
  let lo = Infinity
  let hi = -Infinity
  for (let k = 0; k < poly.length; k += 2)
    if (poly[k + 1]! >= at - 1e-7) {
      lo = Math.min(lo, poly[k]!)
      hi = Math.max(hi, poly[k]!)
    }
  return lo <= hi ? [lo, hi] : undefined
}

const at = new Float64Array(4)
const tri = new Float64Array(9)

/** A point in opening space on a side of the wall (side ∈ [−1, 1] of the half thickness). */
function place(
  line: Centerline,
  s0: number,
  y0: number,
  u: number,
  v: number,
  offset: number,
  out: Float64Array,
  o: number,
): void {
  pointAt(line, s0 + u, at)
  out[o] = at[0]! + at[2]! * offset
  out[o + 1] = y0 + v
  out[o + 2] = at[1]! + at[3]! * offset
}

/** Adds a triangle of `tri`'s three points wound to face (nx, ny, nz); skips slivers. */
function emitTri(
  m: MeshBuilder,
  nx: number,
  ny: number,
  nz: number,
  us: ArrayLike<number>,
  vs: ArrayLike<number>,
  tx: number,
  ty: number,
  tz: number,
): void {
  const ax = tri[3]! - tri[0]!
  const ay = tri[4]! - tri[1]!
  const az = tri[5]! - tri[2]!
  const bx = tri[6]! - tri[0]!
  const by = tri[7]! - tri[1]!
  const bz = tri[8]! - tri[2]!
  const cx = ay * bz - az * by
  const cy = az * bx - ax * bz
  const cz = ax * by - ay * bx
  const area = Math.sqrt(cx * cx + cy * cy + cz * cz)
  if (area < 1e-10) return
  const first = m.vertexCount
  for (let k = 0; k < 3; k++)
    m.vertex(
      tri[k * 3]!,
      tri[k * 3 + 1]!,
      tri[k * 3 + 2]!,
      nx,
      ny,
      nz,
      us[k]!,
      vs[k]!,
      tx,
      ty,
      tz,
      1,
    )
  if (cx * nx + cy * ny + cz * nz < 0) m.triangle(first, first + 2, first + 1)
  else m.triangle(first, first + 1, first + 2)
}

const triU = new Float64Array(3)
const triV = new Float64Array(3)

/**
 * One face of the wall (sgn +1: the +n side) over the region of the panel's box outside its
 * outline: fans from the box's top corners over the head, split at the apex. UVs follow emitWall:
 * u = sgn · (arc length + u0), v = −y.
 */
function spandrels(w: WallShape, p: Piece, shape: PanelShape, sgn: number, m: MeshBuilder): void {
  const o = clipTop(shape.outline, shape.clip)
  const n = o.length >> 1
  const H = p.y1 - p.y0
  const W = p.s1 - p.s0
  const line = w.line
  const d0x = line.nz[0]!
  const d0z = -line.nx[0]!
  const u0 = w.ax * d0x + w.az * d0z
  // The head runs from vertex 2 (right springline) to n − 1 (left); the apex is its highest point.
  let apex = 2
  for (let i = 2; i < n; i++) if (o[i * 2 + 1]! > o[apex * 2 + 1]! + 1e-9) apex = i
  const apexU = o[apex * 2]!
  const off = sgn * p.half
  const face = (ua: number, va: number, ub: number, vb: number, uc: number, vc: number) => {
    place(line, p.s0, p.y0, ua, va, off, tri, 0)
    place(line, p.s0, p.y0, ub, vb, off, tri, 3)
    place(line, p.s0, p.y0, uc, vc, off, tri, 6)
    // The face normal: the centreline's at the triangle's middle.
    pointAt(line, p.s0 + (ua + ub + uc) / 3, at)
    const fx = at[2]! * sgn
    const fz = at[3]! * sgn
    const us = [ua, ub, uc]
    const vs = [va, vb, vc]
    for (let k = 0; k < 3; k++) {
      triU[k] = sgn * (p.s0 + us[k]! + u0)
      triV[k] = -(p.y0 + vs[k]!)
    }
    emitTri(m, fx, 0, fz, triU, triV, fz, 0, -fx)
  }
  // Right: from the top-right corner over the springline … apex, then up to the top.
  for (let i = 2; i < apex; i++)
    face(W, H, o[i * 2]!, o[i * 2 + 1]!, o[(i + 1) * 2]!, o[(i + 1) * 2 + 1]!)
  face(W, H, apexU, o[apex * 2 + 1]!, apexU, H)
  // Left: from the top-left corner over the top, the apex … left springline.
  face(0, H, apexU, H, apexU, o[apex * 2 + 1]!)
  for (let i = apex; i < n - 1; i++)
    face(0, H, o[i * 2]!, o[i * 2 + 1]!, o[(i + 1) * 2]!, o[(i + 1) * 2 + 1]!)
}

/** Smooth vertex normals along a polyline loop's edges (in uv), split at corners over 30°. */
function edgeNormals(
  poly: ArrayLike<number>,
  sign: number,
): { nx: Float64Array; ny: Float64Array } {
  const n = poly.length >> 1
  const nx = new Float64Array(n)
  const ny = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const dx = poly[j * 2]! - poly[i * 2]!
    const dy = poly[j * 2 + 1]! - poly[i * 2 + 1]!
    const l = Math.sqrt(dx * dx + dy * dy) || 1
    // Left of a counter-clockwise walk is inward; `sign` −1 turns it out.
    nx[i] = (-dy / l) * sign
    ny[i] = (dx / l) * sign
  }
  return { nx, ny }
}

const COS_SMOOTH = Math.cos((30 * Math.PI) / 180)

/**
 * Quads swept along a loop's edges between two wall offsets, facing `sign` (+1 into the hole).
 * Edge e runs from vertex e to e + 1; `skip(e)` leaves one out. Normals are smooth along arcs.
 */
function sweepEdges(
  w: WallShape,
  p: Piece,
  poly: ArrayLike<number>,
  offA: number,
  offB: number,
  sign: number,
  skip: (e: number) => boolean,
  m: MeshBuilder,
): void {
  const line = w.line
  const n = poly.length >> 1
  const { nx, ny } = edgeNormals(poly, sign)
  // Vertex normals per edge end: averaged with the neighbour's when the corner is gentle.
  const endNormal = (e: number, end: 0 | 1, out: Float64Array) => {
    const other = end === 0 ? (e + n - 1) % n : (e + 1) % n
    let x = nx[e]!
    let y = ny[e]!
    if (!skip(other) && nx[e]! * nx[other]! + ny[e]! * ny[other]! > COS_SMOOTH) {
      x += nx[other]!
      y += ny[other]!
    }
    const l = Math.sqrt(x * x + y * y) || 1
    out[0] = x / l
    out[1] = y / l
  }
  const na = new Float64Array(2)
  const nb = new Float64Array(2)
  let arc = 0
  for (let e = 0; e < n; e++) {
    const f = (e + 1) % n
    const ua = poly[e * 2]!
    const va = poly[e * 2 + 1]!
    const ub = poly[f * 2]!
    const vb = poly[f * 2 + 1]!
    const len = Math.sqrt((ub - ua) ** 2 + (vb - va) ** 2)
    if (skip(e) || len < 1e-9) {
      arc += len
      continue
    }
    endNormal(e, 0, na)
    endNormal(e, 1, nb)
    // World normal of an opening-space normal (nu, nv): nu along the wall, nv up.
    const first = m.vertexCount
    const ends: [number, number, Float64Array, number][] = [
      [ua, va, na, arc],
      [ub, vb, nb, arc + len],
    ]
    for (const [u, v, nn, s] of ends) {
      pointAt(line, p.s0 + u, at)
      const tx = at[3]!
      const tz = -at[2]!
      const wx = nn[0]! * tx
      const wy = nn[1]!
      const wz = nn[0]! * tz
      // Tangent along the edge, in world.
      const ex = ((ub - ua) / len) * tx
      const ey = (vb - va) / len
      const ez = ((ub - ua) / len) * tz
      for (const off of [offA, offB]) {
        m.vertex(
          at[0]! + at[2]! * off,
          p.y0 + v,
          at[1]! + at[3]! * off,
          wx,
          wy,
          wz,
          s,
          off,
          ex,
          ey,
          ez,
          1,
        )
      }
    }
    // first: a@offA, a@offB, b@offA, b@offB. Wind to face the normal at the edge's middle.
    const p0 = first * 3
    const pos = m.positions
    const ax = pos[p0 + 3]! - pos[p0]!
    const ay = pos[p0 + 4]! - pos[p0 + 1]!
    const az = pos[p0 + 5]! - pos[p0 + 2]!
    const bx = pos[p0 + 6]! - pos[p0]!
    const by = pos[p0 + 7]! - pos[p0 + 1]!
    const bz = pos[p0 + 8]! - pos[p0 + 2]!
    const cx = ay * bz - az * by
    const cy = az * bx - ax * bz
    const cz = ax * by - ay * bx
    const nrm = m.normals
    const dot = cx * nrm[p0]! + cy * nrm[p0 + 1]! + cz * nrm[p0 + 2]!
    if (dot >= 0) {
      m.triangle(first, first + 1, first + 2)
      m.triangle(first + 1, first + 3, first + 2)
    } else {
      m.triangle(first, first + 2, first + 1)
      m.triangle(first + 1, first + 2, first + 3)
    }
    arc += len
  }
}

/**
 * The wall part of a shaped opening's panel: spandrels on both faces and the reveal through the
 * wall. The jambs' reveal is the neighbouring spans' caps, and the sill's the piece below's top,
 * so the outline's edges along u = 0, u = width and v = 0 are left to them.
 */
export function emitPanel(
  w: WallShape,
  p: Piece,
  shape: PanelShape,
  m: MeshBuilder,
  left: MeshBuilder = m,
  right: MeshBuilder = m,
): void {
  spandrels(w, p, shape, 1, left)
  spandrels(w, p, shape, -1, right)
  const o = clipTop(shape.outline, shape.clip)
  const clip = shape.clip
  const W = p.s1 - p.s0
  const n = o.length >> 1
  const onBox = (e: number) => {
    const f = (e + 1) % n
    const ua = o[e * 2]!
    const ub = o[f * 2]!
    const va = o[e * 2 + 1]!
    const vb = o[f * 2 + 1]!
    return (
      (Math.abs(ua) < 1e-9 && Math.abs(ub) < 1e-9) ||
      (Math.abs(ua - W) < 1e-9 && Math.abs(ub - W) < 1e-9) ||
      (Math.abs(va) < 1e-9 && Math.abs(vb) < 1e-9) ||
      // Where the wall's top cuts the hole, the hole is open.
      (Math.abs(va - clip) < 1e-7 && Math.abs(vb - clip) < 1e-7)
    )
  }
  sweepEdges(w, p, o, -p.half, p.half, 1, onBox, m)
  // Cut by the wall's top: the top face either side of the hole.
  const top = holeAtTop(o, clip)
  if (top) {
    flatTop(w, p, 0, top[0], clip, -p.half, p.half, m)
    flatTop(w, p, top[1], W, clip, -p.half, p.half, m)
  }
}

/** An upward face over [ua, ub] along the wall at v, between two offsets. */
function flatTop(
  w: WallShape,
  p: Piece,
  ua: number,
  ub: number,
  v: number,
  offA: number,
  offB: number,
  m: MeshBuilder,
): void {
  if (ub - ua < 1e-6) return
  const line = w.line
  const corners: [number, number][] = [
    [ua, offA],
    [ub, offA],
    [ub, offB],
    [ua, offB],
  ]
  for (const [a, b, c] of [
    [0, 1, 2],
    [0, 2, 3],
  ] as const) {
    place(line, p.s0, p.y0, corners[a]![0], v, corners[a]![1], tri, 0)
    place(line, p.s0, p.y0, corners[b]![0], v, corners[b]![1], tri, 3)
    place(line, p.s0, p.y0, corners[c]![0], v, corners[c]![1], tri, 6)
    triU[0] = tri[0]!
    triV[0] = tri[2]!
    triU[1] = tri[3]!
    triV[1] = tri[5]!
    triU[2] = tri[6]!
    triV[2] = tri[8]!
    emitTri(m, 0, 1, 0, triU, triV, 1, 0, 0)
  }
}

/**
 * A shaped opening's frame: the band between the outline and its inset on both faces (standing
 * frameDepth proud of the wall), its inner edge through the wall, and its outer edge where it
 * stands proud. A door's frame stops at the floor.
 */
export function emitPanelFrame(w: WallShape, p: Piece, shape: PanelShape, m: MeshBuilder): void {
  const o = shape.outline
  const i = shape.inner
  const clip = shape.clip
  const n = o.length >> 1
  const line = w.line
  // The wall's own half thickness: the frame piece's half includes the frame's depth.
  const face = p.half
  const wallHalf = Math.max(0, p.half - shape.frameDepth)
  const skipBottom = (e: number) => shape.open && e === 0
  const d0x = line.nz[0]!
  const d0z = -line.nx[0]!
  const u0 = w.ax * d0x + w.az * d0z
  for (const sgn of [1, -1]) {
    const off = sgn * face
    for (let e = 0; e < n; e++) {
      if (skipBottom(e)) continue
      const f = (e + 1) % n
      // The band's quad for this edge, cut by the wall's top.
      const quad = clipTop(
        [
          o[e * 2]!,
          o[e * 2 + 1]!,
          o[f * 2]!,
          o[f * 2 + 1]!,
          i[f * 2]!,
          i[f * 2 + 1]!,
          i[e * 2]!,
          i[e * 2 + 1]!,
        ],
        clip,
      )
      const qn = quad.length >> 1
      for (let k = 1; k + 1 < qn; k++) {
        const a = 0
        const b = k
        const c = k + 1
        place(line, p.s0, p.y0, quad[a * 2]!, quad[a * 2 + 1]!, off, tri, 0)
        place(line, p.s0, p.y0, quad[b * 2]!, quad[b * 2 + 1]!, off, tri, 3)
        place(line, p.s0, p.y0, quad[c * 2]!, quad[c * 2 + 1]!, off, tri, 6)
        pointAt(line, p.s0 + (quad[a * 2]! + quad[b * 2]! + quad[c * 2]!) / 3, at)
        const fx = at[2]! * sgn
        const fz = at[3]! * sgn
        const idx = [a, b, c]
        for (let t = 0; t < 3; t++) {
          triU[t] = sgn * (p.s0 + quad[idx[t]! * 2]! + u0)
          triV[t] = -(p.y0 + quad[idx[t]! * 2 + 1]!)
        }
        emitTri(m, fx, 0, fz, triU, triV, fz, 0, -fx)
      }
    }
  }
  // The inner edge, through the whole frame; the outer edge only where it stands out of the wall.
  const ci = clipTop(i, clip)
  const co = clipTop(o, clip)
  const atTop = (poly: ArrayLike<number>) => (e: number) => {
    const f = (e + 1) % (poly.length >> 1)
    return (
      (shape.open && e === 0) ||
      (Math.abs(poly[e * 2 + 1]! - clip) < 1e-7 && Math.abs(poly[f * 2 + 1]! - clip) < 1e-7)
    )
  }
  sweepEdges(w, p, ci, -face, face, 1, atTop(ci), m)
  if (shape.frameDepth > 1e-9) {
    sweepEdges(w, p, co, wallHalf, face, -1, atTop(co), m)
    sweepEdges(w, p, co, -face, -wallHalf, -1, atTop(co), m)
  }
  // Cut by the wall's top: the frame's cut ends face up.
  const ho = holeAtTop(co, clip)
  const hi = holeAtTop(ci, clip)
  if (ho && hi) {
    flatTop(w, p, ho[0], hi[0], clip, -face, face, m)
    flatTop(w, p, hi[1], ho[1], clip, -face, face, m)
  }
}
