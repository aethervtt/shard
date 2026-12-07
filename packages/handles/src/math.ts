import { mat4 } from '@aethervtt/shard-core'
import { CROSS_CENTER, type HandleShape, handleOutline } from './shapes'

// Handles (0140), headless: the description an app builds, its layout against a view (world size
// from a size in CSS pixels, and an orthonormal frame), hit testing on the projected outlines the
// meshes are extruded from, and drags projected on a handle's axis, plane or normal. No GPU, no DOM.

export type Vec3Like = ArrayLike<number>

export const HANDLE_STATES = ['idle', 'hover', 'active', 'disabled'] as const
export type HandleState = (typeof HANDLE_STATES)[number]

export const HANDLE_DRAGS = ['axis', 'plane', 'rotate', 'none'] as const
export type HandleDragKind = (typeof HANDLE_DRAGS)[number]

/**
 * What a hit landed on: a double arrow's half, a cross's middle or arm (in its own frame: x along
 * its direction, z = direction × normal), or the whole of the other shapes.
 */
export type HandlePart =
  | 'arrow'
  | 'start'
  | 'end'
  | 'center'
  | 'x+'
  | 'x-'
  | 'z+'
  | 'z-'
  | 'button'
  | 'ring'

/** One handle: plain data that both draws it and hit-tests it. */
export interface Handle {
  /** The app's key, returned by hits; a new id pops in. */
  id: string
  shape: HandleShape
  /** World anchor: an arrow's tail; the centre of the other shapes. */
  position: Vec3Like
  /** Mesh +x: where an arrow points, a double arrow's axis, a cross's first arm, a ring's zero angle. */
  direction: Vec3Like
  /**
   * Mesh +y: the normal of its flat face, and a ring's axis. Omitted: the handle turns about its
   * direction to face the camera (a vertical arrow). Made perpendicular to `direction`.
   */
  normal?: Vec3Like
  /** Size on screen, CSS px: an arrow's or double arrow's length, the other shapes' diameter. */
  size: number
  /** Size in world units instead of `size` (a ring round a piece's footprint). */
  worldSize?: number
  /** World size limits, applied after `size`: [min, max]. */
  clamp?: readonly [number, number]
  /** A ring's tube, CSS px (default 5). */
  width?: number
  /** Linear RGB(A); alpha is ignored. */
  color: ArrayLike<number>
  /** The outline drawn round it, linear RGBA. Default white at 0.9; null for none. */
  rim?: ArrayLike<number> | null
  state?: HandleState
  /** How `dragHandle` reads a drag. Default: axis for arrows, plane for crosses and buttons, rotate for rings. */
  drag?: HandleDragKind
}

/** The drag a shape takes when `Handle.drag` is unset. */
export function defaultDrag(shape: HandleShape): HandleDragKind {
  return shape === 'arrow' || shape === 'double' ? 'axis' : shape === 'ring' ? 'rotate' : 'plane'
}

/** A ring's tube when `Handle.width` is unset, CSS px. */
export const RING_WIDTH = 5

/**
 * A view to lay out and hit-test handles in: an unjittered view-projection (column-major, reversed
 * Z as Shard's cameras use) and the viewport it maps to, in CSS pixels.
 */
export class HandleView {
  readonly viewProj = new Float64Array(16)
  readonly inverse = new Float64Array(16)
  x = 0
  y = 0
  width = 1
  height = 1
  /** False until `set` is given an invertible matrix. */
  valid = false

  set(viewProj: ArrayLike<number>, x: number, y: number, width: number, height: number): this {
    for (let i = 0; i < 16; i++) this.viewProj[i] = viewProj[i]!
    this.x = x
    this.y = y
    this.width = Math.max(1e-6, width)
    this.height = Math.max(1e-6, height)
    this.valid = mat4.invert(this.inverse, this.viewProj) !== null
    return this
  }

  /**
   * CSS pixel of a world point into out[0], out[1], and its NDC depth into out[2] (reversed Z:
   * larger is nearer). False when the point is behind the camera.
   */
  project(p: Vec3Like, out: { [i: number]: number }): boolean {
    const m = this.viewProj
    const x = p[0]!
    const y = p[1]!
    const z = p[2]!
    const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!
    if (cw <= 1e-9) return false
    const nx = (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / cw
    const ny = (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / cw
    out[0] = this.x + (nx * 0.5 + 0.5) * this.width
    out[1] = this.y + (0.5 - ny * 0.5) * this.height
    out[2] = (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!) / cw
    return true
  }

  /** The world point at CSS pixel (sx, sy) and NDC depth `depth`. False when it has none. */
  unproject(sx: number, sy: number, depth: number, out: { [i: number]: number }): boolean {
    const nx = ((sx - this.x) / this.width) * 2 - 1
    const ny = 1 - ((sy - this.y) / this.height) * 2
    const m = this.inverse
    const w = m[3]! * nx + m[7]! * ny + m[11]! * depth + m[15]!
    if (Math.abs(w) < 1e-12) return false
    out[0] = (m[0]! * nx + m[4]! * ny + m[8]! * depth + m[12]!) / w
    out[1] = (m[1]! * nx + m[5]! * ny + m[9]! * depth + m[13]!) / w
    out[2] = (m[2]! * nx + m[6]! * ny + m[10]! * depth + m[14]!) / w
    return true
  }

  /** The ray under CSS pixel (sx, sy): its origin on the near plane and its unit direction. */
  ray(sx: number, sy: number, origin: { [i: number]: number }, dir: { [i: number]: number }) {
    this.unproject(sx, sy, 1, origin)
    this.unproject(sx, sy, 0.5, rayB)
    const dx = rayB[0]! - origin[0]!
    const dy = rayB[1]! - origin[1]!
    const dz = rayB[2]! - origin[2]!
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1
    dir[0] = dx / l
    dir[1] = dy / l
    dir[2] = dz / l
  }
}

const rayB = new Float64Array(3)

/** A handle laid out against a view: its world scale and orthonormal frame. */
export class HandleLayout {
  /** The anchor. */
  readonly origin = new Float64Array(3)
  /** Unit direction (mesh +x), normal (mesh +y), and x × y (mesh +z). */
  readonly x = new Float64Array(3)
  readonly y = new Float64Array(3)
  readonly z = new Float64Array(3)
  /** World size of the shape's unit outline. */
  scale = 1
  /** World units per CSS pixel at the anchor. */
  perPixel = 1
}

const proj = new Float64Array(3)
const probe = new Float64Array(3)
const toward = new Float64Array(3)

function normalize(v: Float64Array): number {
  const l = Math.sqrt(v[0]! * v[0]! + v[1]! * v[1]! + v[2]! * v[2]!)
  if (l > 1e-12) {
    v[0] = v[0]! / l
    v[1] = v[1]! / l
    v[2] = v[2]! / l
  }
  return l
}

/** v minus its part along unit u, normalized; its length before normalizing. */
function perpendicularTo(v: Float64Array, u: Float64Array): number {
  const d = v[0]! * u[0]! + v[1]! * u[1]! + v[2]! * u[2]!
  v[0] = v[0]! - u[0]! * d
  v[1] = v[1]! - u[1]! * d
  v[2] = v[2]! - u[2]! * d
  return normalize(v)
}

/**
 * Lays a handle out against a view: its world size (from `size` in CSS px at its anchor, or
 * `worldSize`, then `clamp`) and its frame. Drawing and hit testing both use it. False when the
 * anchor is behind the camera or the view isn't set.
 */
export function layoutHandle(h: Handle, view: HandleView, out: HandleLayout): boolean {
  if (!view.valid) return false
  const o = out.origin
  o[0] = h.position[0]!
  o[1] = h.position[1]!
  o[2] = h.position[2]!
  if (!view.project(o, proj)) return false
  // World units per CSS pixel: unproject one pixel to the right at the anchor's depth.
  if (!view.unproject(proj[0]! + 1, proj[1]!, proj[2]!, probe)) return false
  const px = Math.sqrt(
    (probe[0]! - o[0]!) ** 2 + (probe[1]! - o[1]!) ** 2 + (probe[2]! - o[2]!) ** 2,
  )
  out.perPixel = px
  let scale = h.worldSize ?? h.size * px
  if (h.clamp) scale = Math.min(h.clamp[1], Math.max(h.clamp[0], scale))
  out.scale = scale
  const x = out.x
  x[0] = h.direction[0]!
  x[1] = h.direction[1]!
  x[2] = h.direction[2]!
  if (normalize(x) <= 1e-12) {
    x[0] = 1
    x[1] = 0
    x[2] = 0
  }
  const y = out.y
  // Toward the camera along the anchor's pixel ray.
  view.ray(proj[0]!, proj[1]!, probe, toward)
  toward[0] = -toward[0]!
  toward[1] = -toward[1]!
  toward[2] = -toward[2]!
  if (h.normal) {
    y[0] = h.normal[0]!
    y[1] = h.normal[1]!
    y[2] = h.normal[2]!
  } else {
    y[0] = toward[0]!
    y[1] = toward[1]!
    y[2] = toward[2]!
  }
  if (perpendicularTo(y, x) <= 1e-6) {
    // Along the direction: any perpendicular, world up if it isn't parallel.
    const up = Math.abs(x[1]!) < 0.9
    y[0] = up ? 0 : 1
    y[1] = up ? 1 : 0
    y[2] = 0
    perpendicularTo(y, x)
  }
  const z = out.z
  z[0] = x[1]! * y[2]! - x[2]! * y[1]!
  z[1] = x[2]! * y[0]! - x[0]! * y[2]!
  z[2] = x[0]! * y[1]! - x[1]! * y[0]!
  return true
}

/** The world point of local outline coordinates (u along x, v along z, in unit sizes). */
function local(l: HandleLayout, u: number, v: number, out: Float64Array): void {
  const s = l.scale
  out[0] = l.origin[0]! + (l.x[0]! * u + l.z[0]! * v) * s
  out[1] = l.origin[1]! + (l.x[1]! * u + l.z[1]! * v) * s
  out[2] = l.origin[2]! + (l.x[2]! * u + l.z[2]! * v) * s
}

/** Where a hit landed. */
export interface HandleHit {
  /** Index in the list passed to `hitHandles`. */
  index: number
  id: string
  part: HandlePart
  /** CSS pixels from the handle's outline (a ring's tube); 0 inside. */
  distance: number
  /** Where the pointer meets the handle's plane (its axis when that plane is edge-on). */
  point: [number, number, number]
}

export interface HitOptions {
  /** Extra pixels round every handle. Default 4. */
  slop?: number
  /** The smallest target, CSS px across its narrower side. Default 44. */
  minTarget?: number
}

const layoutA = new HandleLayout()
let screen = new Float64Array(128)
const pa = new Float64Array(3)
const pb = new Float64Array(3)
const pc = new Float64Array(3)
const rayO = new Float64Array(3)
const rayD = new Float64Array(3)

/** Bounds of each outline in its own frame: minU, maxU, minV, maxV. */
const BOUNDS = new Map<HandleShape, Float64Array>()
function boundsOf(shape: HandleShape): Float64Array {
  let b = BOUNDS.get(shape)
  if (!b) {
    const o = handleOutline(shape)
    b = new Float64Array([Infinity, -Infinity, Infinity, -Infinity])
    for (let i = 0; i < o.length; i += 2) {
      b[0] = Math.min(b[0]!, o[i]!)
      b[1] = Math.max(b[1]!, o[i]!)
      b[2] = Math.min(b[2]!, o[i + 1]!)
      b[3] = Math.max(b[3]!, o[i + 1]!)
    }
    BOUNDS.set(shape, b)
  }
  return b
}

/** Distance from (x, y) to segment a → b. */
function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const ex = bx - ax
  const ey = by - ay
  const l2 = ex * ex + ey * ey
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2)) : 0
  const dx = x - (ax + ex * t)
  const dy = y - (ay + ey * t)
  return Math.sqrt(dx * dx + dy * dy)
}

/** Screen pixels between two local outline points (unit sizes) of a laid out handle. */
function screenSpan(
  view: HandleView,
  l: HandleLayout,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
) {
  local(l, u0, v0, pa)
  local(l, u1, v1, pb)
  if (!view.project(pa, pa) || !view.project(pb, pb)) return 0
  return Math.hypot(pb[0]! - pa[0]!, pb[1]! - pa[1]!)
}

/**
 * Which handle is under CSS pixel (x, y), and which part of it: the one the pointer is inside
 * (the nearest to the camera when several overlap), else the closest within reach. Reach is
 * `slop` pixels, widened so every target is at least `minTarget` across. Disabled handles are
 * never hit. Uses the same outlines and layout the meshes are drawn from.
 */
export function hitHandles(
  list: readonly Handle[],
  view: HandleView,
  x: number,
  y: number,
  options?: HitOptions,
): HandleHit | undefined {
  const slop = options?.slop ?? 4
  const minTarget = options?.minTarget ?? 44
  let best = -1
  let bestInside = false
  let bestDist = Infinity
  let bestDepth = -Infinity
  const l = layoutA
  for (let i = 0; i < list.length; i++) {
    const h = list[i]!
    if (h.state === 'disabled') continue
    if (!layoutHandle(h, view, l)) continue
    const outline = handleOutline(h.shape)
    const n = outline.length / 2
    if (screen.length < n * 2) screen = new Float64Array(n * 2)
    let behind = false
    for (let k = 0; k < n; k++) {
      local(l, outline[k * 2]!, outline[k * 2 + 1]!, pc)
      if (!view.project(pc, pc)) {
        behind = true
        break
      }
      screen[k * 2] = pc[0]!
      screen[k * 2 + 1] = pc[1]!
    }
    if (behind) continue
    let dist = Infinity
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      const d = segmentDistance(
        x,
        y,
        screen[k * 2]!,
        screen[k * 2 + 1]!,
        screen[j * 2]!,
        screen[j * 2 + 1]!,
      )
      if (d < dist) dist = d
    }
    let inside = false
    let reach: number
    if (h.shape === 'ring') {
      const tube = (h.width ?? RING_WIDTH) / 2
      dist = Math.max(0, dist - tube)
      reach = Math.max(slop, minTarget / 2 - tube)
    } else {
      // Even-odd: either winding, and a projection that flips it.
      for (let k = 0, j = n - 1; k < n; j = k++) {
        const yk = screen[k * 2 + 1]!
        const yj = screen[j * 2 + 1]!
        if (
          yk > y !== yj > y &&
          x < ((screen[j * 2]! - screen[k * 2]!) * (y - yk)) / (yj - yk) + screen[k * 2]!
        )
          inside = !inside
      }
      if (inside) dist = 0
      // The narrower of its two spans on screen decides how far the target must widen.
      const b = boundsOf(h.shape)
      const cu = (b[0]! + b[1]!) / 2
      const cv = (b[2]! + b[3]!) / 2
      const minor = Math.min(
        screenSpan(view, l, b[0]!, cv, b[1]!, cv),
        screenSpan(view, l, cu, b[2]!, cu, b[3]!),
      )
      reach = Math.max(slop, (minTarget - minor) / 2)
    }
    if (dist > reach) continue
    view.project(l.origin, pc)
    const depth = pc[2]!
    const better =
      best < 0 ||
      (inside && !bestInside) ||
      (inside === bestInside && (inside ? depth > bestDepth : dist < bestDist))
    if (better) {
      best = i
      bestInside = inside
      bestDist = dist
      bestDepth = depth
    }
  }
  if (best < 0) return undefined
  const h = list[best]!
  layoutHandle(h, view, l)
  const point: [number, number, number] = [0, 0, 0]
  view.ray(x, y, rayO, rayD)
  if (!planePoint(l.origin, l.y, rayO, rayD, pc, 0.05)) axisPoint(l.origin, l.x, rayO, rayD, pc)
  point[0] = pc[0]!
  point[1] = pc[1]!
  point[2] = pc[2]!
  return { index: best, id: h.id, part: partOf(h, l, pc), distance: bestDist, point }
}

function partOf(h: Handle, l: HandleLayout, p: Float64Array): HandlePart {
  if (h.shape === 'arrow') return 'arrow'
  if (h.shape === 'button') return 'button'
  if (h.shape === 'ring') return 'ring'
  const dx = p[0]! - l.origin[0]!
  const dy = p[1]! - l.origin[1]!
  const dz = p[2]! - l.origin[2]!
  const u = (dx * l.x[0]! + dy * l.x[1]! + dz * l.x[2]!) / l.scale
  const v = (dx * l.z[0]! + dy * l.z[1]! + dz * l.z[2]!) / l.scale
  if (h.shape === 'double') return u < 0 ? 'start' : 'end'
  if (Math.abs(u) <= CROSS_CENTER && Math.abs(v) <= CROSS_CENTER) return 'center'
  if (Math.abs(u) >= Math.abs(v)) return u > 0 ? 'x+' : 'x-'
  return v > 0 ? 'z+' : 'z-'
}

/**
 * Where a ray meets the plane through `o` with unit normal `n`. False when it grazes it (|cos| below
 * `grazing`) or the plane is behind the ray.
 */
function planePoint(
  o: Float64Array,
  n: Float64Array,
  ro: Float64Array,
  rd: Float64Array,
  out: Float64Array,
  grazing: number,
): boolean {
  const denom = rd[0]! * n[0]! + rd[1]! * n[1]! + rd[2]! * n[2]!
  if (Math.abs(denom) < grazing) return false
  const t = ((o[0]! - ro[0]!) * n[0]! + (o[1]! - ro[1]!) * n[1]! + (o[2]! - ro[2]!) * n[2]!) / denom
  if (t < 0) return false
  out[0] = ro[0]! + rd[0]! * t
  out[1] = ro[1]! + rd[1]! * t
  out[2] = ro[2]! + rd[2]! * t
  return true
}

/**
 * The parameter along the line o + t·d (d unit) closest to a ray, into out the point; returns t,
 * or NaN when the ray runs within about 6° of the line.
 */
function axisPoint(
  o: Float64Array,
  d: Float64Array,
  ro: Float64Array,
  rd: Float64Array,
  out: Float64Array,
): number {
  const wx = o[0]! - ro[0]!
  const wy = o[1]! - ro[1]!
  const wz = o[2]! - ro[2]!
  const b = d[0]! * rd[0]! + d[1]! * rd[1]! + d[2]! * rd[2]!
  const denom = 1 - b * b
  if (denom < STEEP) {
    out[0] = o[0]!
    out[1] = o[1]!
    out[2] = o[2]!
    return Number.NaN
  }
  const dd = d[0]! * wx + d[1]! * wy + d[2]! * wz
  const e = rd[0]! * wx + rd[1]! * wy + rd[2]! * wz
  const t = (b * e - dd) / denom
  out[0] = o[0]! + d[0]! * t
  out[1] = o[1]! + d[1]! * t
  out[2] = o[2]! + d[2]! * t
  return t
}

/** sin² of the smallest angle between an axis and the view ray the closest-point method takes. */
const STEEP = Math.sin((6 * Math.PI) / 180) ** 2

/** A drag read against a handle. */
export class HandleDrag {
  /** Axis drags: world distance moved along the direction, signed. Plane drags: offset · direction. */
  along = 0
  /** The world move: along × direction (axis), or in the handle's plane (plane). */
  readonly offset = new Float64Array(3)
  /** Rotate drags: radians about the normal, counter-clockwise seen from the side it points to. */
  angle = 0
}

const ray1O = new Float64Array(3)
const ray1D = new Float64Array(3)
const q0 = new Float64Array(3)
const q1 = new Float64Array(3)

/**
 * Reads a drag from CSS pixel (x0, y0) to (x1, y1) against `h` as it was when the drag began:
 * along its axis, in its plane, or about its normal (`Handle.drag`). False when it can't be read
 * (the plane is edge-on or behind the camera, or `drag` is 'none'); `out` is then zero.
 */
export function dragHandle(
  h: Handle,
  view: HandleView,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  out: HandleDrag,
): boolean {
  out.along = 0
  out.angle = 0
  out.offset[0] = out.offset[1] = out.offset[2] = 0
  const kind = h.drag ?? defaultDrag(h.shape)
  const l = layoutA
  if (kind === 'none' || !layoutHandle(h, view, l)) return false
  view.ray(x0, y0, rayO, rayD)
  view.ray(x1, y1, ray1O, ray1D)
  const o = l.origin
  if (kind === 'axis') {
    const t0 = axisPoint(o, l.x, rayO, rayD, q0)
    const t1 = axisPoint(o, l.x, ray1O, ray1D, q1)
    let along: number
    if (Number.isFinite(t0) && Number.isFinite(t1)) along = t1 - t0
    else {
      // Steep: the pointer's motion on the axis's screen direction.
      local(l, 0, 0, pa)
      local(l, 1, 0, pb)
      if (!view.project(pa, pa) || !view.project(pb, pb)) return false
      const ax = (pb[0]! - pa[0]!) / l.scale
      const ay = (pb[1]! - pa[1]!) / l.scale
      const a2 = ax * ax + ay * ay
      if (a2 < 1e-9) return false
      along = ((x1 - x0) * ax + (y1 - y0) * ay) / a2
    }
    out.along = along
    out.offset[0] = l.x[0]! * along
    out.offset[1] = l.x[1]! * along
    out.offset[2] = l.x[2]! * along
    return true
  }
  if (kind === 'plane') {
    if (!planePoint(o, l.y, rayO, rayD, q0, 1e-3) || !planePoint(o, l.y, ray1O, ray1D, q1, 1e-3))
      return false
    out.offset[0] = q1[0]! - q0[0]!
    out.offset[1] = q1[1]! - q0[1]!
    out.offset[2] = q1[2]! - q0[2]!
    out.along = out.offset[0]! * l.x[0]! + out.offset[1]! * l.x[1]! + out.offset[2]! * l.x[2]!
    return true
  }
  // Rotate.
  const n = l.y
  if (planePoint(o, n, rayO, rayD, q0, 0.2) && planePoint(o, n, ray1O, ray1D, q1, 0.2)) {
    const ax = q0[0]! - o[0]!
    const ay = q0[1]! - o[1]!
    const az = q0[2]! - o[2]!
    const bx = q1[0]! - o[0]!
    const by = q1[1]! - o[1]!
    const bz = q1[2]! - o[2]!
    const cx = ay * bz - az * by
    const cy = az * bx - ax * bz
    const cz = ax * by - ay * bx
    out.angle = Math.atan2(cx * n[0]! + cy * n[1]! + cz * n[2]!, ax * bx + ay * by + az * bz)
    return true
  }
  // Edge-on: the screen angle about the projected centre, signed by the side the normal faces.
  if (!view.project(o, pa)) return false
  const v0x = x0 - pa[0]!
  const v0y = y0 - pa[1]!
  const v1x = x1 - pa[0]!
  const v1y = y1 - pa[1]!
  if (v0x * v0x + v0y * v0y < 1e-6 || v1x * v1x + v1y * v1y < 1e-6) return false
  // Clockwise on screen is positive here (y runs down).
  const screenAngle = Math.atan2(v0x * v1y - v0y * v1x, v0x * v1x + v0y * v1y)
  const facing = -(rayD[0]! * n[0]! + rayD[1]! * n[1]! + rayD[2]! * n[2]!)
  out.angle = facing >= 0 ? -screenAngle : screenAngle
  return true
}
