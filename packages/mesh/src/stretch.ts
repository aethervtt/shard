import { ShardError } from '@aethervtt/shard-core'
import type { MeshData } from './mesh'

// Stretchable meshes: a 3D nine-slice (Paralives' model). Per axis, two cut planes in mesh space
// split the mesh into a start cap, a middle and an end cap. Resizing keeps the caps rigid and
// changes only the middle: `stretch` scales it, `tile` repeats it a whole number of times (the size
// snaps to fit), `tileStretch` repeats it floor(room / middle) times and stretches the copies to
// fill what's left. A table's legs stay legs while its top grows; a bookshelf grows by shelves.
//
// The mesh's origin keeps its place relative to the bounds: a mesh centred on x grows both ways, one
// standing on y = 0 grows upward. Triangles that cross a cut are split along it first, so the remap
// is exact whatever the modeller put there. Normals in a stretched band follow the
// inverse-transpose of its scale; tangents follow the scale.

export const STRETCH_MODES = ['stretch', 'tile', 'tileStretch'] as const
export type StretchMode = (typeof STRETCH_MODES)[number]

/** One axis of a sliced mesh. */
export interface StretchAxis {
  /** Mesh-space cut planes, a ≤ b: below a and above b stay rigid. */
  cut: readonly [number, number]
  /** How the middle grows. Default 'stretch'. */
  mode?: StretchMode
  /** Smallest size along the axis. Default: the caps plus a tenth of the middle (one copy when tiled). */
  min?: number
  /** Largest size along the axis. Default: unbounded. */
  max?: number
}

/**
 * How a mesh resizes. `slice`: per axis, a StretchAxis or nothing (that axis keeps its native
 * size). `scale`: only a uniform scale, `min` to `max` times its native size (a rug, a plant).
 */
export type StretchSpec =
  | { kind: 'slice'; x?: StretchAxis; y?: StretchAxis; z?: StretchAxis }
  | { kind: 'scale'; min?: number; max?: number }

/** One axis resolved for a size: where the caps go and how the middle is laid out. */
export interface AxisLayout {
  /** Native bounds and cuts. */
  lo: number
  hi: number
  a: number
  b: number
  /** New bounds. */
  newLo: number
  newHi: number
  /** Copies of the middle (1 for stretch). */
  copies: number
  /** Scale of each copy of the middle (and of the whole axis for a `scale` spec). */
  k: number
  /** True when the whole axis scales uniformly (a `scale` spec), not sliced. */
  uniform: boolean
}

const AXES = ['x', 'y', 'z'] as const
const EPS = 1e-6

/** Native bounds of a mesh: [minX, minY, minZ, maxX, maxY, maxZ]. */
export function meshBounds(mesh: MeshData): Float64Array {
  const p = mesh.positions
  const out = new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity])
  for (let i = 0; i < p.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      const v = p[i + c]!
      if (v < out[c]!) out[c] = v
      if (v > out[c + 3]!) out[c + 3] = v
    }
  }
  if (p.length === 0) out.fill(0)
  return out
}

function badSpec(message: string, hint: string): ShardError {
  return new ShardError('mesh/bad-stretch', message, { hint })
}

/** The size an axis really takes for `size`: clamped to min/max, whole copies for `tile`. */
function axisSize(ax: StretchAxis, c: number, lo: number, hi: number, size: number): number {
  if (ax.cut[0] > ax.cut[1]) {
    throw badSpec(
      `Stretch cut on ${AXES[c]} runs backwards: [${ax.cut[0]}, ${ax.cut[1]}]`,
      'cut: [a, b] with a ≤ b, in mesh space.',
    )
  }
  const a = Math.max(lo, Math.min(hi, ax.cut[0]))
  const b = Math.max(a, Math.min(hi, ax.cut[1]))
  const caps = a - lo + (hi - b)
  const middle = b - a
  const mode = ax.mode ?? 'stretch'
  const min = ax.min ?? (mode === 'stretch' ? caps + middle * 0.1 : caps + middle)
  let s = Math.max(min, Math.min(ax.max ?? Infinity, size))
  if (!(s > caps)) s = caps
  if (mode === 'tile' && middle > EPS) {
    const n = Math.max(1, Math.round((s - caps) / middle))
    s = caps + n * middle
    // Whole copies may overshoot max: step back down while that leaves at least one.
    const max = ax.max ?? Infinity
    let k = n
    while (s > max + EPS && k > 1) {
      k--
      s = caps + k * middle
    }
  }
  return s
}

/**
 * The size a mesh really takes when asked for `size` (xyz): each sliced axis clamped to its
 * min/max (and to whole copies when tiled), fixed axes at their native size, a `scale` spec's
 * largest ratio clamped and applied to every axis. What an editor shows in its size chip.
 */
export function stretchSize(
  bounds: ArrayLike<number>,
  spec: StretchSpec,
  size: ArrayLike<number>,
  out: Float64Array = new Float64Array(3),
): Float64Array {
  if (spec.kind === 'scale') {
    const k = scaleFactor(bounds, spec, size)
    for (let c = 0; c < 3; c++) out[c] = (bounds[c + 3]! - bounds[c]!) * k
    return out
  }
  for (let c = 0; c < 3; c++) {
    const lo = bounds[c]!
    const hi = bounds[c + 3]!
    const ax = spec[AXES[c]!]
    out[c] = ax ? axisSize(ax, c, lo, hi, size[c]!) : hi - lo
  }
  return out
}

/** A `scale` spec's factor for a requested size: its largest axis ratio, clamped. */
function scaleFactor(
  bounds: ArrayLike<number>,
  spec: { min?: number; max?: number },
  size: ArrayLike<number>,
): number {
  let k = 0
  for (let c = 0; c < 3; c++) {
    const n = bounds[c + 3]! - bounds[c]!
    if (n > EPS) k = Math.max(k, size[c]! / n)
  }
  if (!(k > 0)) k = 1
  return Math.max(spec.min ?? 0.1, Math.min(spec.max ?? Infinity, k))
}

/** Resolves every axis of a spec for a size (after `stretchSize`). */
export function stretchLayout(
  bounds: ArrayLike<number>,
  spec: StretchSpec,
  size: ArrayLike<number>,
): [AxisLayout, AxisLayout, AxisLayout] {
  const real = stretchSize(bounds, spec, size)
  const out: AxisLayout[] = []
  const k = spec.kind === 'scale' ? scaleFactor(bounds, spec, size) : 1
  for (let c = 0; c < 3; c++) {
    const lo = bounds[c]!
    const hi = bounds[c + 3]!
    const n = hi - lo
    // The origin keeps its place relative to the bounds.
    const f = n > EPS ? -lo / n : 0.5
    const s = real[c]!
    const newLo = n > EPS ? -f * s : lo
    const ax = spec.kind === 'slice' ? spec[AXES[c]!] : undefined
    if (spec.kind === 'scale') {
      out.push({ lo, hi, a: lo, b: hi, newLo: lo * k, newHi: hi * k, copies: 1, k, uniform: true })
      continue
    }
    if (!ax) {
      out.push({ lo, hi, a: lo, b: hi, newLo: lo, newHi: hi, copies: 1, k: 1, uniform: false })
      continue
    }
    const a = Math.max(lo, Math.min(hi, ax.cut[0]))
    const b = Math.max(a, Math.min(hi, ax.cut[1]))
    const middle = b - a
    const room = Math.max(0, s - (a - lo) - (hi - b))
    const mode = ax.mode ?? 'stretch'
    let copies = 1
    if (middle > EPS && mode !== 'stretch') copies = Math.max(1, Math.floor(room / middle + 1e-6))
    const kk = middle > EPS ? room / (copies * middle) : 1
    out.push({ lo, hi, a, b, newLo, newHi: newLo + s, copies, k: kk, uniform: false })
  }
  return out as [AxisLayout, AxisLayout, AxisLayout]
}

/** Which band a coordinate is in: 0 start cap, 1 middle, 2 end cap. */
function bandOf(L: AxisLayout, v: number): number {
  if (L.uniform) return 1
  if (v < L.a - EPS) return 0
  if (v > L.b + EPS) return 2
  return 1
}

/** Remaps one coordinate on one axis, in `copy` of the middle (when tiled). */
function remap(L: AxisLayout, v: number, band: number, copy: number): number {
  if (L.uniform) return v * L.k
  if (band === 0) return L.newLo + (v - L.lo)
  if (band === 2) return L.newHi - (L.hi - v)
  const middle = L.b - L.a
  return L.newLo + (L.a - L.lo) + (copy * middle + (v - L.a)) * L.k
}

/** The scale a band applies along an axis (1 for caps); never 0, so normals stay finite. */
function bandScale(L: AxisLayout, band: number): number {
  return L.uniform || band === 1 ? Math.max(L.k, EPS) : 1
}

/**
 * Where a mesh-space point lands when the mesh is stretched to `size` (pure): caps move rigidly,
 * the middle scales. For tiled axes, `copy` picks which repeat of the middle (default the first).
 * Points in the middle band count as middle, including the cut planes themselves.
 */
export function stretchPoint(
  p: ArrayLike<number>,
  bounds: ArrayLike<number>,
  spec: StretchSpec,
  size: ArrayLike<number>,
  out: Float64Array = new Float64Array(3),
  copy: ArrayLike<number> = ZERO3,
): Float64Array {
  const L = stretchLayout(bounds, spec, size)
  for (let c = 0; c < 3; c++) {
    const v = p[c]!
    out[c] = remap(L[c]!, v, bandOf(L[c]!, v), Math.min(copy[c] ?? 0, L[c]!.copies - 1))
  }
  return out
}

const ZERO3 = [0, 0, 0]

// --- mesh rebuild ---------------------------------------------------------------------------------

/** A growable vertex list with every attribute a MeshData can carry (skinning and morphs dropped). */
class Verts {
  pos: number[] = []
  nrm: number[] | undefined
  uv: number[] | undefined
  col: number[] | undefined
  tan: number[] | undefined
  uv1: number[] | undefined
  count = 0

  constructor(m: MeshData) {
    if (m.normals) this.nrm = []
    if (m.uvs) this.uv = []
    if (m.colors) this.col = []
    if (m.tangents) this.tan = []
    if (m.uvs1) this.uv1 = []
  }

  /** Copies vertex i of `m`. */
  copy(m: MeshData, i: number): number {
    push(this.pos, m.positions, i, 3)
    if (this.nrm) push(this.nrm, m.normals!, i, 3)
    if (this.uv) push(this.uv, m.uvs!, i, 2)
    if (this.col) push(this.col, m.colors!, i, 4)
    if (this.tan) push(this.tan, m.tangents!, i, 4)
    if (this.uv1) push(this.uv1, m.uvs1!, i, 2)
    return this.count++
  }

  /** A vertex between i and j (own indices) at t. */
  lerp(i: number, j: number, t: number): number {
    lerpInto(this.pos, i, j, t, 3)
    if (this.nrm) lerpInto(this.nrm, i, j, t, 3)
    if (this.uv) lerpInto(this.uv, i, j, t, 2)
    if (this.col) lerpInto(this.col, i, j, t, 4)
    if (this.tan) lerpInto(this.tan, i, j, t, 4)
    if (this.uv1) lerpInto(this.uv1, i, j, t, 2)
    return this.count++
  }
}

function push(dst: number[], src: ArrayLike<number>, i: number, w: number): void {
  for (let c = 0; c < w; c++) dst.push(src[i * w + c]!)
}

function lerpInto(a: number[], i: number, j: number, t: number, w: number): void {
  for (let c = 0; c < w; c++) a.push(a[i * w + c]! + (a[j * w + c]! - a[i * w + c]!) * t)
}

/** Splits every triangle crossing the plane `axis = at` in two or three. */
function splitAt(v: Verts, tris: number[], axis: number, at: number): number[] {
  const out: number[] = []
  const side = (i: number) => {
    const d = v.pos[i * 3 + axis]! - at
    return d > EPS ? 1 : d < -EPS ? -1 : 0
  }
  const cut = (i: number, j: number) => {
    const a = v.pos[i * 3 + axis]!
    const b = v.pos[j * 3 + axis]!
    return v.lerp(i, j, (at - a) / (b - a))
  }
  for (let t = 0; t < tris.length; t += 3) {
    const ids = [tris[t]!, tris[t + 1]!, tris[t + 2]!]
    const s = ids.map(side)
    const pos = s.filter((x) => x > 0).length
    const neg = s.filter((x) => x < 0).length
    if (pos === 0 || neg === 0) {
      out.push(ids[0]!, ids[1]!, ids[2]!)
      continue
    }
    // Rotate so the lone vertex (or the one on the plane) comes first, keeping the winding.
    let r = 0
    if (pos + neg === 2) {
      // One vertex on the plane: it goes first, the edge opposite it is cut.
      r = s.indexOf(0)
      const [a, b, c] = [ids[r]!, ids[(r + 1) % 3]!, ids[(r + 2) % 3]!]
      const m = cut(b, c)
      out.push(a, b, m, a, m, c)
      continue
    }
    const lone = pos === 1 ? 1 : -1
    r = s.indexOf(lone)
    const [a, b, c] = [ids[r]!, ids[(r + 1) % 3]!, ids[(r + 2) % 3]!]
    const ab = cut(a, b)
    const ac = cut(a, c)
    out.push(a, ab, ac, ab, b, c, ab, c, ac)
  }
  return out
}

/** The unit normal of triangle (a, b, c) if it is axis-flat, else zeros on the other axes. */
function faceNormal(pos: number[], a: number, b: number, c: number, out: number[]): void {
  const ux = pos[b * 3]! - pos[a * 3]!
  const uy = pos[b * 3 + 1]! - pos[a * 3 + 1]!
  const uz = pos[b * 3 + 2]! - pos[a * 3 + 2]!
  const vx = pos[c * 3]! - pos[a * 3]!
  const vy = pos[c * 3 + 1]! - pos[a * 3 + 1]!
  const vz = pos[c * 3 + 2]! - pos[a * 3 + 2]!
  const nx = uy * vz - uz * vy
  const ny = uz * vx - ux * vz
  const nz = ux * vy - uy * vx
  const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
  // Only faces lying flat in a plane of an axis count (the others straddle no cut once split).
  out[0] = Math.abs(nx / l) > 0.999 ? Math.sign(nx) : 0
  out[1] = Math.abs(ny / l) > 0.999 ? Math.sign(ny) : 0
  out[2] = Math.abs(nz / l) > 0.999 ? Math.sign(nz) : 0
}

function normalize3(a: number[], i: number): void {
  const x = a[i]!
  const y = a[i + 1]!
  const z = a[i + 2]!
  const l = Math.sqrt(x * x + y * y + z * z)
  if (l > 0) {
    a[i] = x / l
    a[i + 1] = y / l
    a[i + 2] = z / l
  }
}

/**
 * The mesh resized to `size` (xyz): see the file comment. A new MeshData every call (the source is
 * untouched); use a StretchCache to share results between same-size instances. Skinning and morph
 * targets aren't carried over. `bounds` is the frame the cuts and the size refer to (default the
 * mesh's own): parts of one asset drawn apart (a table's top and its legs, in two materials) pass
 * the whole asset's, so they stretch as one.
 */
export function stretchMesh(
  mesh: MeshData,
  spec: StretchSpec,
  size: ArrayLike<number>,
  bounds: ArrayLike<number> = meshBounds(mesh),
): MeshData {
  const L = stretchLayout(bounds, spec, size)
  const v = new Verts(mesh)
  const n = mesh.positions.length / 3
  for (let i = 0; i < n; i++) v.copy(mesh, i)
  let tris: number[] = mesh.indices
    ? Array.from(mesh.indices)
    : Array.from({ length: n }, (_, i) => i)
  // Split along every cut that isn't a bound, so no triangle spans two bands.
  for (let c = 0; c < 3; c++) {
    const l = L[c]!
    if (l.uniform) continue
    if (spec.kind === 'slice' && !spec[AXES[c]!]) continue
    if (l.a > l.lo + EPS) tris = splitAt(v, tris, c, l.a)
    if (l.b < l.hi - EPS) tris = splitAt(v, tris, c, l.b)
  }
  // Emit: each triangle in its bands, once per copy of every tiled middle it sits in.
  const out = {
    pos: [] as number[],
    nrm: v.nrm ? ([] as number[]) : undefined,
    uv: v.uv ? ([] as number[]) : undefined,
    col: v.col ? ([] as number[]) : undefined,
    tan: v.tan ? ([] as number[]) : undefined,
    uv1: v.uv1 ? ([] as number[]) : undefined,
    idx: [] as number[],
  }
  const remapped = new Map<string, number>()
  const bands = [0, 0, 0]
  const centroid = [0, 0, 0]
  const fn = [0, 0, 0]
  const copy = [0, 0, 0]
  const sc = [0, 0, 0]
  for (let t = 0; t < tris.length; t += 3) {
    faceNormal(v.pos, tris[t]!, tris[t + 1]!, tris[t + 2]!, fn)
    for (let c = 0; c < 3; c++) {
      centroid[c] =
        (v.pos[tris[t]! * 3 + c]! + v.pos[tris[t + 1]! * 3 + c]! + v.pos[tris[t + 2]! * 3 + c]!) / 3
      bands[c] = bandOf(L[c]!, centroid[c]!)
      // A face lying in a cut plane belongs to the side its solid is on (behind the face): the
      // top of a cap's board at a faces into the middle but is the cap's.
      const l = L[c]!
      if (!l.uniform && fn[c]! !== 0) {
        if (Math.abs(centroid[c]! - l.a) <= EPS && l.a > l.lo + EPS && fn[c]! > 0) bands[c] = 0
        else if (Math.abs(centroid[c]! - l.b) <= EPS && l.b < l.hi - EPS && fn[c]! < 0) bands[c] = 2
      }
    }
    const cx = bands[0] === 1 ? L[0].copies : 1
    const cy = bands[1] === 1 ? L[1].copies : 1
    const cz = bands[2] === 1 ? L[2].copies : 1
    for (let ix = 0; ix < cx; ix++)
      for (let iy = 0; iy < cy; iy++)
        for (let iz = 0; iz < cz; iz++) {
          for (let k = 0; k < 3; k++) {
            const src = tris[t + k]!
            const key = `${src}|${bands[0]}${bands[1]}${bands[2]}|${ix},${iy},${iz}`
            let id = remapped.get(key)
            if (id === undefined) {
              id = out.pos.length / 3
              remapped.set(key, id)
              copy[0] = ix
              copy[1] = iy
              copy[2] = iz
              for (let c = 0; c < 3; c++) {
                out.pos.push(remap(L[c]!, v.pos[src * 3 + c]!, bands[c]!, copy[c]!))
                sc[c] = bandScale(L[c]!, bands[c]!)
              }
              if (out.nrm) {
                const o = out.nrm.length
                for (let c = 0; c < 3; c++) out.nrm.push(v.nrm![src * 3 + c]! / sc[c]!)
                normalize3(out.nrm, o)
              }
              if (out.tan) {
                const o = out.tan.length
                for (let c = 0; c < 3; c++) out.tan.push(v.tan![src * 4 + c]! * sc[c]!)
                out.tan.push(v.tan![src * 4 + 3]!)
                normalize3(out.tan, o)
              }
              if (out.uv) out.uv.push(v.uv![src * 2]!, v.uv![src * 2 + 1]!)
              if (out.uv1) out.uv1.push(v.uv1![src * 2]!, v.uv1![src * 2 + 1]!)
              if (out.col) for (let c = 0; c < 4; c++) out.col.push(v.col![src * 4 + c]!)
            }
            out.idx.push(id)
          }
        }
  }
  const count = out.pos.length / 3
  const data: MeshData = {
    positions: Float32Array.from(out.pos),
    indices: count > 65535 ? Uint32Array.from(out.idx) : Uint16Array.from(out.idx),
  }
  if (out.nrm) data.normals = Float32Array.from(out.nrm)
  if (out.uv) data.uvs = Float32Array.from(out.uv)
  if (out.col) data.colors = Float32Array.from(out.col)
  if (out.tan) data.tangents = Float32Array.from(out.tan)
  if (out.uv1) data.uvs1 = Float32Array.from(out.uv1)
  return data
}

/**
 * Stretched meshes by source and size, so every instance at one size shares one mesh. `id` names
 * the source: one mesh with one spec and one bounds (a new spec needs a new id). Sizes are
 * keyed at `step` (1 mm by default) after `stretchSize`, so asking for 2.0004 m and 2.0001 m is
 * one entry; the oldest entries go past `limit`.
 */
export class StretchCache<T = MeshData> {
  private readonly entries = new Map<string, T>()
  /** What to keep per entry: the MeshData itself, or e.g. an uploaded mesh asset made from it. */
  private readonly make: (data: MeshData, key: string) => T
  readonly limit: number
  readonly step: number

  constructor(
    make: (data: MeshData, key: string) => T = (d) => d as unknown as T,
    limit = 256,
    step = 0.001,
  ) {
    this.make = make
    this.limit = limit
    this.step = step
  }

  get size(): number {
    return this.entries.size
  }

  /** The key a source and requested size share an entry under. */
  key(
    id: string,
    mesh: MeshData,
    spec: StretchSpec,
    size: ArrayLike<number>,
    bounds: ArrayLike<number> = meshBounds(mesh),
  ): string {
    const real = stretchSize(bounds, spec, size)
    const q = (v: number) => Math.round(v / this.step)
    return `${id}|${q(real[0]!)},${q(real[1]!)},${q(real[2]!)}`
  }

  /** The stretched mesh for (source `id`, size), built on first use. */
  get(
    id: string,
    mesh: MeshData,
    spec: StretchSpec,
    size: ArrayLike<number>,
    bounds: ArrayLike<number> = meshBounds(mesh),
  ): T {
    const key = this.key(id, mesh, spec, size, bounds)
    const hit = this.entries.get(key)
    if (hit !== undefined) {
      // Most recently used goes last.
      this.entries.delete(key)
      this.entries.set(key, hit)
      return hit
    }
    const made = this.make(stretchMesh(mesh, spec, size, bounds), key)
    this.entries.set(key, made)
    while (this.entries.size > this.limit) {
      const oldest = this.entries.keys().next().value as string
      this.entries.delete(oldest)
    }
    return made
  }

  clear(): void {
    this.entries.clear()
  }
}
