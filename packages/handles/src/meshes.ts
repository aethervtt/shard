import { polygon } from '@aethervtt/shard-core'
import { cylinder, MeshBuilder, type MeshData, torus } from '@aethervtt/shard-mesh'
import { type HandleShape, handleOutline, SHAPE_THICKNESS } from './shapes'

// Handle meshes (0140): the shapes' unit outlines extruded along y with a rounded bevel, a button
// (a disc with a raised ring) and a ring (a torus in x–z). Built once per world; a ring's tube is a
// constant number of pixels, so its meshes are kept by tube ratio.

/** Winds triangle i, j, k so its face normal agrees with (nx, ny, nz). */
function wind(b: MeshBuilder, i: number, j: number, k: number, nx: number, ny: number, nz: number) {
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

/** An outline (x, z pairs) extruded over y ∈ [−t/2, t/2]: top, bottom and a rounded band. */
export function extrude(outline: Float64Array, thick: number, bevel: number): MeshData {
  const b = MeshBuilder.create()
  const n = outline.length / 2
  const s = polygon.signedArea(outline) > 0 ? 1 : -1
  // Outward vertex normals in x–z, mitred, clamped so sharp tips don't shoot out.
  const on = new Float64Array(n * 2)
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n
    const q = (i + 1) % n
    let e1x = outline[i * 2]! - outline[p * 2]!
    let e1z = outline[i * 2 + 1]! - outline[p * 2 + 1]!
    let e2x = outline[q * 2]! - outline[i * 2]!
    let e2z = outline[q * 2 + 1]! - outline[i * 2 + 1]!
    const l1 = Math.hypot(e1x, e1z) || 1
    const l2 = Math.hypot(e2x, e2z) || 1
    e1x /= l1
    e1z /= l1
    e2x /= l2
    e2z /= l2
    const n1x = e1z * s
    const n1z = -e1x * s
    const n2x = e2z * s
    const n2z = -e2x * s
    let mx = n1x + n2x
    let mz = n1z + n2z
    const ml = Math.hypot(mx, mz) || 1
    mx /= ml
    mz /= ml
    const k = Math.max(0.35, mx * n1x + mz * n1z)
    on[i * 2] = mx / k
    on[i * 2 + 1] = mz / k
  }
  const h = thick / 2
  const inset = new Float64Array(n * 2)
  for (let i = 0; i < n; i++) {
    inset[i * 2] = outline[i * 2]! - on[i * 2]! * bevel
    inset[i * 2 + 1] = outline[i * 2 + 1]! - on[i * 2 + 1]! * bevel
  }
  const tri = polygon.triangulate(inset)
  for (const [y, ny] of [
    [h, 1],
    [-h, -1],
  ] as const) {
    const first = b.vertexCount
    for (let i = 0; i < n; i++) b.vertex(inset[i * 2]!, y, inset[i * 2 + 1]!, 0, ny, 0)
    for (let i = 0; i < tri.length; i += 3)
      wind(b, first + tri[i]!, first + tri[i + 1]!, first + tri[i + 2]!, 0, ny, 0)
  }
  // The band: inset top ring, outer ring (the bevel), down the side, outer, inset bottom ring.
  const rings = [
    { pts: inset, y: h, ny: 0.75, out: 0.66 },
    { pts: outline, y: h - bevel, ny: 0.2, out: 1 },
    { pts: outline, y: -h + bevel, ny: -0.2, out: 1 },
    { pts: inset, y: -h, ny: -0.75, out: 0.66 },
  ]
  const ids: number[][] = rings.map((r) => {
    const row: number[] = []
    for (let i = 0; i < n; i++) {
      const nx = on[i * 2]! * r.out
      const nz = on[i * 2 + 1]! * r.out
      const l = Math.hypot(nx, r.ny, nz)
      row.push(b.vertex(r.pts[i * 2]!, r.y, r.pts[i * 2 + 1]!, nx / l, r.ny / l, nz / l))
    }
    return row
  })
  for (let r = 0; r + 1 < ids.length; r++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const a = ids[r]![i]!
      const c = ids[r]![j]!
      const d = ids[r + 1]![j]!
      const e = ids[r + 1]![i]!
      const ox = on[i * 2]! + on[j * 2]!
      const oz = on[i * 2 + 1]! + on[j * 2 + 1]!
      wind(b, a, c, d, ox, 0, oz)
      wind(b, a, d, e, ox, 0, oz)
    }
  return b.finish()
}

/** A disc of diameter 1 with a raised ring on top, so it reads as a button. */
function button(): MeshData {
  const [thick] = SHAPE_THICKNESS.button
  const b = MeshBuilder.create()
  b.merge(cylinder({ radius: 0.5, height: thick, segments: 40 }).data())
  const first = b.vertexCount
  b.merge(torus({ radius: 0.33, tube: 0.045, radialSegments: 10, tubularSegments: 40 }).data())
  b.translate(0, thick / 2, 0, first)
  return b.finish()
}

/** A ring of diameter 1 in x–z whose tube is `ratio` of its radius. */
export function ringMesh(ratio: number): MeshData {
  return torus({
    radius: 0.5,
    tube: 0.5 * ratio,
    radialSegments: 8,
    tubularSegments: 72,
  }).data()
}

/** The mesh of a flat shape (every shape but the ring). */
export function shapeMesh(shape: Exclude<HandleShape, 'ring'>): MeshData {
  if (shape === 'button') return button()
  const [thick, bevel] = SHAPE_THICKNESS[shape]
  return extrude(handleOutline(shape), thick, bevel)
}

/** Ring tube ratios are kept to these steps (log scale), so a zoom builds a handful of meshes. */
export function ringStep(ratio: number): number {
  const r = Math.min(0.4, Math.max(0.004, ratio))
  const step = Math.round(Math.log(r) / Math.log(1.15))
  return step
}

/** The tube ratio of a ring step. */
export function ringRatio(step: number): number {
  return 1.15 ** step
}
