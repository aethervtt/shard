import { describe, expect, it } from 'vitest'
import { MeshBuilder } from './builder'
import type { MeshData } from './mesh'
import {
  meshBounds,
  StretchCache,
  type StretchSpec,
  stretchLayout,
  stretchMesh,
  stretchPoint,
  stretchSize,
} from './stretch'

/** An axis-aligned box from (x0, y0, z0) to (x1, y1, z1) with flat normals. */
function boxAt(
  b: MeshBuilder,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
) {
  const first = b.vertexCount
  b.box({ x: x1 - x0, y: y1 - y0, z: z1 - z0 })
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, first)
  return b
}

/** A table 1 m × 0.75 m × 0.6 m: a top slab and four 0.06 m legs, origin at the floor centre. */
function table(): MeshData {
  const b = MeshBuilder.create()
  boxAt(b, -0.5, 0.7, -0.3, 0.5, 0.75, 0.3)
  for (const [x, z] of [
    [-0.5, -0.3],
    [0.44, -0.3],
    [-0.5, 0.24],
    [0.44, 0.24],
  ] as const)
    boxAt(b, x, 0, z, x + 0.06, 0.7, z + 0.06)
  return b.finish()
}

const TABLE: StretchSpec = {
  kind: 'slice',
  x: { cut: [-0.4, 0.4] },
  y: { cut: [0.1, 0.6] },
  z: { cut: [-0.2, 0.2] },
}

describe('stretchPoint', () => {
  const bounds = [-0.5, 0, -0.3, 0.5, 0.75, 0.3]

  it('moves the caps rigidly and scales the middle', () => {
    const size = [3, 0.75, 0.6]
    // A start-cap point keeps its distance from the new start; the origin stays centred.
    expect([...stretchPoint([-0.5, 0, 0], bounds, TABLE, size)]).toEqual([-1.5, 0, 0])
    expect(stretchPoint([-0.45, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(-1.45)
    expect(stretchPoint([0.45, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(1.45)
    expect(stretchPoint([0.5, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(1.5)
    // The cuts land a cap's width in from the new ends; the middle scales between them.
    expect(stretchPoint([-0.4, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(-1.4)
    expect(stretchPoint([0, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(0)
    expect(stretchPoint([0.2, 0, 0], bounds, TABLE, size)[0]).toBeCloseTo(0.7)
  })

  it('grows a mesh standing on y = 0 upward only', () => {
    const size = [1, 1.5, 0.6]
    expect(stretchPoint([0, 0, 0], bounds, TABLE, size)[1]).toBeCloseTo(0)
    expect(stretchPoint([0, 0.75, 0], bounds, TABLE, size)[1]).toBeCloseTo(1.5)
    // The top slab (above the cut at 0.6) keeps its thickness.
    expect(stretchPoint([0, 0.7, 0], bounds, TABLE, size)[1]).toBeCloseTo(1.45)
  })

  it('leaves an axis without a StretchAxis at its native size', () => {
    const spec: StretchSpec = { kind: 'slice', x: { cut: [-0.4, 0.4] } }
    expect([...stretchSize(bounds, spec, [2, 9, 9])]).toEqual([2, 0.75, 0.6])
    expect(stretchPoint([0.1, 0.5, 0.3], bounds, spec, [2, 9, 9])[2]).toBeCloseTo(0.3)
  })

  it('scales everything for a scale-only spec, clamped', () => {
    const spec: StretchSpec = { kind: 'scale', min: 0.5, max: 2 }
    expect(stretchPoint([0.5, 0.75, 0.3], bounds, spec, [2, 0, 0])[0]).toBeCloseTo(1)
    expect([...stretchSize(bounds, spec, [2, 0, 0])].map((v) => +v.toFixed(4))).toEqual([
      2, 1.5, 1.2,
    ])
    // 10 m asked of a 1 m rug that tops out at 2x.
    expect(stretchSize(bounds, spec, [10, 0, 0])[0]).toBeCloseTo(2)
    expect(stretchSize(bounds, spec, [0.1, 0, 0])[0]).toBeCloseTo(0.5)
  })
})

describe('stretchSize: min and max', () => {
  const bounds = [0, 0, 0, 1, 1, 1]

  it('refuses a cut that runs backwards', () => {
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.8, 0.2] } }
    expect(() => stretchSize(bounds, spec, [1, 1, 1])).toThrow(/runs backwards/)
  })

  it('collapses the middle at the caps without breaking normals', () => {
    const b = MeshBuilder.create()
    boxAt(b, 0, 0, 0, 1, 1, 1)
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.25, 0.75], min: 0 } }
    const out = stretchMesh(b.finish(), spec, [0.5, 1, 1])
    for (const v of out.normals!) expect(Number.isFinite(v)).toBe(true)
  })

  it('clamps to min and max', () => {
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.2, 0.8], min: 0.6, max: 3 } }
    expect(stretchSize(bounds, spec, [0.1, 1, 1])[0]).toBeCloseTo(0.6)
    expect(stretchSize(bounds, spec, [5, 1, 1])[0]).toBeCloseTo(3)
    expect(stretchSize(bounds, spec, [2, 1, 1])[0]).toBeCloseTo(2)
  })

  it('never goes below the two caps, whatever min says', () => {
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.3, 0.7], min: 0.1 } }
    expect(stretchSize(bounds, spec, [0, 1, 1])[0]).toBeCloseTo(0.6)
  })

  it('defaults min to the caps plus a tenth of the middle', () => {
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.2, 0.8] } }
    expect(stretchSize(bounds, spec, [0, 1, 1])[0]).toBeCloseTo(0.46)
  })
})

describe('tiling', () => {
  // A bookshelf 1 m tall: a 0.1 m base, a 0.4 m shelf bay repeated, a 0.5 m top part.
  const bounds = [0, 0, 0, 1, 1, 0.3]

  it('snaps a tiled axis to whole copies of the middle', () => {
    const spec: StretchSpec = { kind: 'slice', y: { cut: [0.1, 0.5], mode: 'tile' } }
    // 0.6 of caps + k × 0.4.
    expect(stretchSize(bounds, spec, [1, 1.9, 0.3])[1]).toBeCloseTo(1.8)
    expect(stretchSize(bounds, spec, [1, 2.1, 0.3])[1]).toBeCloseTo(2.2)
    expect(stretchSize(bounds, spec, [1, 0.1, 0.3])[1]).toBeCloseTo(1)
    const L = stretchLayout(bounds, spec, [1, 2.1, 0.3])
    expect(L[1].copies).toBe(4)
    expect(L[1].k).toBeCloseTo(1)
  })

  it('tiles floor(room / middle) times and stretches the copies for tileStretch', () => {
    const spec: StretchSpec = { kind: 'slice', y: { cut: [0.1, 0.5], mode: 'tileStretch' } }
    // Room 1.5 m: three copies of 0.4 m, each stretched to 0.5 m.
    const L = stretchLayout(bounds, spec, [1, 2.1, 0.3])
    expect(L[1].copies).toBe(3)
    expect(L[1].k).toBeCloseTo(0.5 / 0.4)
    expect(stretchSize(bounds, spec, [1, 2.1, 0.3])[1]).toBeCloseTo(2.1)
    // Points in the second copy start one stretched slab higher.
    expect(
      stretchPoint([0, 0.1, 0], bounds, spec, [1, 2.1, 0.3], undefined, [0, 1, 0])[1],
    ).toBeCloseTo(0.6)
  })

  it('keeps max with whole copies, stepping down a copy when one overshoots', () => {
    const spec: StretchSpec = { kind: 'slice', y: { cut: [0.1, 0.5], mode: 'tile', max: 2 } }
    expect(stretchSize(bounds, spec, [1, 2.1, 0.3])[1]).toBeCloseTo(1.8)
  })

  it('repeats the middle slab in the mesh', () => {
    const b = MeshBuilder.create()
    boxAt(b, 0, 0, 0, 1, 0.1, 0.3) // base
    boxAt(b, 0, 0.25, 0, 1, 0.3, 0.3) // a shelf board inside the bay
    boxAt(b, 0, 0.5, 0, 1, 1, 0.3) // top part
    const shelf = b.finish()
    const spec: StretchSpec = { kind: 'slice', y: { cut: [0.1, 0.5], mode: 'tile' } }
    const out = stretchMesh(shelf, spec, [1, 1.8, 0.3])
    // Base 24 + 3 boards × 24 + top 24 vertices; 12 triangles per box.
    expect(out.positions.length / 3).toBe(24 * 5)
    expect(out.indices!.length / 3).toBe(12 * 5)
    // Boards at 0.25, 0.65 and 1.05 (bottom faces).
    const bottoms = new Set<string>()
    const p = out.positions
    for (let i = 0; i < p.length; i += 3)
      if (p[i + 1]! > 0.2 && p[i + 1]! < 1.2) bottoms.add(p[i + 1]!.toFixed(3))
    expect([...bottoms].sort()).toEqual(['0.250', '0.300', '0.650', '0.700', '1.050', '1.100'])
    const bb = meshBounds(out)
    expect(bb[4]).toBeCloseTo(1.8)
  })
})

describe('stretchMesh', () => {
  it('stretches a table long while its legs keep their size', () => {
    const m = table()
    const out = stretchMesh(m, TABLE, [3, 0.75, 0.6])
    const b = meshBounds(out)
    expect(b[0]).toBeCloseTo(-1.5)
    expect(b[3]).toBeCloseTo(1.5)
    // Every vertex below the top slab (a leg) stays within its 0.06 m leg at the new ends.
    const p = out.positions
    let legs = 0
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 1]! >= 0.69) continue
      legs++
      const x = Math.abs(p[i]!)
      expect(x).toBeGreaterThanOrEqual(1.44 - 1e-5)
      expect(x).toBeLessThanOrEqual(1.5 + 1e-5)
    }
    expect(legs).toBeGreaterThan(0)
  })

  it('splits triangles that cross a cut, so the remap is exact', () => {
    // One quad from x = 0 to 1 with no vertex at the cuts.
    const b = MeshBuilder.create()
    const a0 = b.vertex(0, 0, 0, 0, 1, 0)
    const a1 = b.vertex(1, 0, 0, 0, 1, 0)
    const a2 = b.vertex(1, 0, 1, 0, 1, 0)
    const a3 = b.vertex(0, 0, 1, 0, 1, 0)
    b.quad(a0, a3, a2, a1)
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0.25, 0.75] } }
    const out = stretchMesh(b.finish(), spec, [2, 0, 1])
    const xs = new Set<string>()
    for (let i = 0; i < out.positions.length; i += 3) xs.add(out.positions[i]!.toFixed(3))
    // The cut lines appear as vertices, landing 0.25 m from each new end.
    expect([...xs].sort()).toEqual(['0.000', '0.250', '1.750', '2.000'])
  })

  it('bends normals in a stretched band by the inverse of its scale', () => {
    // A 45° slope across the middle: (−1, 1)/√2 facing; stretched 3x in x it flattens.
    const b = MeshBuilder.create()
    const s = Math.SQRT1_2
    const v0 = b.vertex(0, 0, 0, -s, s, 0)
    const v1 = b.vertex(1, 1, 0, -s, s, 0)
    const v2 = b.vertex(1, 1, 1, -s, s, 0)
    const v3 = b.vertex(0, 0, 1, -s, s, 0)
    b.quad(v0, v3, v2, v1)
    const spec: StretchSpec = { kind: 'slice', x: { cut: [0, 1] } }
    const out = stretchMesh(b.finish(), spec, [3, 1, 1])
    const n = out.normals!
    const expected = [-s / 3, s, 0]
    const l = Math.hypot(...expected)
    expect(n[0]).toBeCloseTo(expected[0]! / l)
    expect(n[1]).toBeCloseTo(expected[1]! / l)
    // Still unit length.
    expect(Math.hypot(n[0]!, n[1]!, n[2]!)).toBeCloseTo(1)
  })

  it('keeps cap normals as they were', () => {
    const out = stretchMesh(table(), TABLE, [3, 1.2, 1])
    const n = out.normals!
    const p = out.positions
    for (let i = 0; i < p.length; i += 3) {
      // Every face of these boxes is axis-aligned, stretched or not.
      const big = Math.max(Math.abs(n[i]!), Math.abs(n[i + 1]!), Math.abs(n[i + 2]!))
      expect(big).toBeCloseTo(1)
    }
  })

  it('carries uvs and colours through splits', () => {
    const b = MeshBuilder.create()
    const a0 = b.vertex(0, 0, 0, 0, 1, 0, 0, 0)
    const a1 = b.vertex(1, 0, 0, 0, 1, 0, 1, 0)
    const a2 = b.vertex(1, 0, 1, 0, 1, 0, 1, 1)
    b.triangle(a0, a2, a1)
    b.colorAll(1, 0.5, 0.25)
    const out = stretchMesh(b.finish(), { kind: 'slice', x: { cut: [0.5, 0.5] } }, [2, 0, 1])
    expect(out.colors!.length / 4).toBe(out.positions.length / 3)
    for (let i = 0; i < out.positions.length / 3; i++) {
      // u follows the source x (0 to 1) even where the point moved.
      const x = out.positions[i * 3]!
      const u = out.uvs![i * 2]!
      // The end cap moved 1 m right, so its u is its new x less 1.
      expect(u).toBeCloseTo(x <= 0.5 + 1e-6 ? x : x - 1)
      expect(out.colors![i * 4 + 1]).toBeCloseTo(0.5)
    }
  })
})

describe('StretchCache', () => {
  it('shares one mesh between instances of one size', () => {
    let built = 0
    const cache = new StretchCache((d) => {
      built++
      return d
    })
    const m = table()
    const a = cache.get('table', m, TABLE, [2, 0.75, 0.6])
    const b = cache.get('table', m, TABLE, [2.0002, 0.75, 0.6])
    expect(a).toBe(b)
    expect(built).toBe(1)
    cache.get('table', m, TABLE, [2.5, 0.75, 0.6])
    expect(built).toBe(2)
    expect(cache.size).toBe(2)
  })

  it('keys by the size the mesh really takes', () => {
    const cache = new StretchCache()
    const m = table()
    const spec: StretchSpec = { kind: 'slice', x: { cut: [-0.4, 0.4], max: 2 } }
    expect(cache.get('t', m, spec, [5, 0, 0])).toBe(cache.get('t', m, spec, [9, 1, 1]))
  })

  it('drops the least recently used past its limit', () => {
    const cache = new StretchCache(undefined, 2)
    const m = table()
    const one = cache.get('t', m, TABLE, [1, 0.75, 0.6])
    cache.get('t', m, TABLE, [2, 0.75, 0.6])
    cache.get('t', m, TABLE, [1, 0.75, 0.6])
    cache.get('t', m, TABLE, [3, 0.75, 0.6])
    expect(cache.size).toBe(2)
    expect(cache.get('t', m, TABLE, [1, 0.75, 0.6])).toBe(one)
  })
})

describe('shared bounds', () => {
  it('stretches two parts of one asset as one', () => {
    const top = MeshBuilder.create()
    boxAt(top, -0.5, 0.7, -0.3, 0.5, 0.75, 0.3)
    const legs = MeshBuilder.create()
    boxAt(legs, -0.5, 0, -0.3, -0.44, 0.7, -0.24)
    boxAt(legs, 0.44, 0, 0.24, 0.5, 0.7, 0.3)
    const whole = [-0.5, 0, -0.3, 0.5, 0.75, 0.3]
    const t = stretchMesh(top.finish(), TABLE, [3, 0.75, 0.6], whole)
    const l = stretchMesh(legs.finish(), TABLE, [3, 0.75, 0.6], whole)
    expect(meshBounds(t)[0]).toBeCloseTo(-1.5)
    // The legs land at the new corners, not stretched about their own bounds.
    expect(meshBounds(l)[0]).toBeCloseTo(-1.5)
    expect(meshBounds(l)[3]).toBeCloseTo(1.5)
    const p = l.positions
    for (let i = 0; i < p.length; i += 3) expect(Math.abs(p[i]!)).toBeGreaterThan(1.44 - 1e-5)
  })
})
