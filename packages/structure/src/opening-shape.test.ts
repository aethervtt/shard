import { polygon } from '@aethervtt/shard-core'
import { describe, expect, it } from 'vitest'
import { sampleWall } from './curve'
import {
  ClipScratch,
  emitWall,
  MeshBuilder,
  type OpeningShape,
  type Piece,
  wallPieces,
} from './geometry'
import {
  clipLeft,
  defaultRise,
  effectiveRise,
  insetOutline,
  leafPrism,
  openingFit,
  openingOutline,
} from './opening-shape'
import { clipTop } from './panel'

const pairs = (a: ArrayLike<number>) => {
  const out: [number, number][] = []
  for (let i = 0; i < a.length; i += 2) out.push([a[i]!, a[i + 1]!])
  return out
}

describe('openingOutline', () => {
  it('is four corners for a rect', () => {
    expect(pairs(openingOutline('rect', 1, 2, 0))).toEqual([
      [0, 0],
      [1, 0],
      [1, 2],
      [0, 2],
    ])
  })

  it('puts a round head on a circle of half the width, with a vertex at the apex', () => {
    const w = 1.2
    const h = 2.4
    const o = pairs(openingOutline('round', w, h, 0))
    const spring = h - w / 2
    expect(o[2]).toEqual([w, spring])
    expect(o[o.length - 1]).toEqual([0, spring])
    for (const [u, v] of o.slice(2)) expect(Math.hypot(u - w / 2, v - spring)).toBeCloseTo(w / 2)
    expect(o.some(([u, v]) => Math.abs(u - w / 2) < 1e-9 && Math.abs(v - h) < 1e-9)).toBe(true)
    expect(Math.max(...o.map(([, v]) => v))).toBeCloseTo(h)
  })

  it('runs counter-clockwise', () => {
    for (const shape of ['rect', 'round', 'segmental', 'pointed'] as const)
      expect(polygon.signedArea(openingOutline(shape, 1, 2, 0.4))).toBeGreaterThan(0)
  })

  it('draws a segmental head as one arc through both springlines and the apex', () => {
    const w = 2
    const h = 2
    const r = 0.4
    const o = pairs(openingOutline('segmental', w, h, r))
    const spring = h - r
    const R = (1 + r * r) / (2 * r)
    const cy = spring + r - R
    for (const [u, v] of o.slice(2)) expect(Math.hypot(u - 1, v - cy)).toBeCloseTo(R)
    expect(Math.max(...o.map(([, v]) => v))).toBeCloseTo(h)
  })

  it('meets a pointed head at a sharp apex, from two equal arcs', () => {
    const w = 1
    const h = 2.5
    const r = defaultRise('pointed', w)
    const o = pairs(openingOutline('pointed', w, h, r))
    const spring = h - r
    const apex = o.findIndex(([u, v]) => Math.abs(u - 0.5) < 1e-9 && Math.abs(v - h) < 1e-9)
    expect(apex).toBeGreaterThan(2)
    // Equilateral: each arc is centred on the far springline, radius the width.
    for (const [u, v] of o.slice(2, apex + 1)) expect(Math.hypot(u - 0, v - spring)).toBeCloseTo(w)
    for (const [u, v] of o.slice(apex)) expect(Math.hypot(u - w, v - spring)).toBeCloseTo(w)
    // The two edges at the apex meet at 60°, not smoothly.
    const [ax, ay] = o[apex - 1]!
    const [bx, by] = o[apex + 1]!
    const da = Math.atan2(ay - h, ax - 0.5)
    const db = Math.atan2(by - h, bx - 0.5)
    expect(Math.abs(Math.abs(da - db) - Math.PI)).toBeGreaterThan(0.5)
  })

  it('is mirror-symmetric about the middle', () => {
    for (const shape of ['round', 'segmental', 'pointed'] as const) {
      const o = pairs(openingOutline(shape, 1.4, 2.2, 0.5))
      const key = ([u, v]: [number, number]) => `${u.toFixed(6)},${v.toFixed(6)}`
      const set = new Set(o.map(key))
      for (const [u, v] of o) expect(set.has(key([1.4 - u, v]))).toBe(true)
    }
  })

  it('clamps the rise to the shape and the height', () => {
    expect(effectiveRise('round', 2, 3, 0.1)).toBe(1)
    expect(effectiveRise('segmental', 2, 3, 5)).toBe(1)
    expect(effectiveRise('pointed', 2, 3, 0.2)).toBe(1)
    expect(effectiveRise('pointed', 2, 0.5, 3)).toBe(0.5)
    expect(effectiveRise('rect', 2, 3, 1)).toBe(0)
  })
})

describe('insetOutline', () => {
  it('moves every edge of a rect in by d', () => {
    expect(
      pairs(insetOutline(openingOutline('rect', 1, 2, 0), 0.1)).map(([u, v]) => [
        +u.toFixed(9),
        +v.toFixed(9),
      ]),
    ).toEqual([
      [0.1, 0.1],
      [0.9, 0.1],
      [0.9, 1.9],
      [0.1, 1.9],
    ])
  })

  it('leaves a door bottom on the floor', () => {
    const i = pairs(insetOutline(openingOutline('round', 1, 2, 0), 0.08, 0))
    expect(i[0]![1]).toBeCloseTo(0)
    expect(i[1]![1]).toBeCloseTo(0)
    expect(i[0]![0]).toBeCloseTo(0.08)
    expect(i[1]![0]).toBeCloseTo(0.92)
  })

  it('insets a round head concentrically', () => {
    const w = 1
    const h = 2
    const d = 0.08
    const o = openingOutline('round', w, h, 0)
    const i = pairs(insetOutline(o, d, 0))
    const spring = h - w / 2
    for (const [u, v] of i.slice(3, -1))
      expect(Math.hypot(u - 0.5, v - spring)).toBeCloseTo(0.5 - d, 3)
    expect(i.length).toBe(o.length / 2)
  })

  it('keeps every edge of the band d wide', () => {
    const o = openingOutline('pointed', 1, 2.4, 0)
    const d = 0.07
    const i = insetOutline(o, d)
    const n = o.length / 2
    for (let e = 0; e < n; e++) {
      const f = (e + 1) % n
      const ex = o[f * 2]! - o[e * 2]!
      const ey = o[f * 2 + 1]! - o[e * 2 + 1]!
      const l = Math.hypot(ex, ey)
      // Distance from the inset edge's start to the outline edge's line.
      const px = i[e * 2]! - o[e * 2]!
      const py = i[e * 2 + 1]! - o[e * 2 + 1]!
      expect((ex * py - ey * px) / l).toBeCloseTo(d)
    }
  })
})

describe('openingFit', () => {
  const o = { offset: 1, width: 1, height: 2.1, sill: 0 }

  it('fits a door in a standard wall', () => {
    expect(openingFit(o, 4, 2.5)).toBeNull()
  })

  it('says why one does not', () => {
    expect(openingFit(o, 4, 1.8)).toBe('too-tall')
    expect(openingFit({ ...o, offset: 3.5 }, 4, 2.5)).toBe('off-wall')
    expect(openingFit(o, 4, 2.5, [{ offset: 1.8, width: 1, height: 1, sill: 1 }])).toBe('overlap')
    expect(openingFit({ ...o, width: 0 }, 4, 2.5)).toBe('too-small')
  })
})

describe('leaves', () => {
  it('clips a round outline to its left half', () => {
    const o = openingOutline('round', 1, 2, 0)
    const half = pairs(clipLeft(o, 0.5))
    expect(Math.max(...half.map(([u]) => u))).toBeCloseTo(0.5)
    expect(polygon.signedArea(clipLeft(o, 0.5))).toBeCloseTo(polygon.signedArea(o) / 2)
  })

  it('maps a leaf into the unit box placeLeaf scales', () => {
    const inner = insetOutline(openingOutline('round', 1, 2, 0), 0.08, 0)
    const m = leafPrism(inner, 0.08, 0.92, 0, 1.92)
    for (let k = 0; k < m.positions.length; k += 3) {
      expect(m.positions[k]!).toBeGreaterThanOrEqual(-1e-6)
      expect(m.positions[k]!).toBeLessThanOrEqual(1 + 1e-6)
      expect(m.positions[k + 1]!).toBeLessThanOrEqual(1 + 1e-6)
      expect(Math.abs(m.positions[k + 2]!)).toBeCloseTo(0.5)
    }
    // Two caps of n − 2 triangles and two per side.
    const n = inner.length / 2
    expect(m.indices.length / 3).toBe(2 * (n - 2) + 2 * n)
  })
})

describe('wallPieces: shaped openings', () => {
  const wall = () => {
    const line = sampleWall({ a: [0, 0], b: [4, 0] }, 0.01)
    return { ax: 0, az: 0, bx: 4, bz: 0, height: 2.5, thickness: 0.2, elevation: 0, line }
  }
  const arch: OpeningShape = {
    kind: 'door',
    offset: 1.5,
    width: 1,
    height: 2.2,
    sill: 0,
    frameWidth: 0.08,
    frameDepth: 0.03,
    shape: 'round',
  }

  it('cuts a panel and a frame over the hole, and keeps the rect gap for blockers', () => {
    const out: Piece[] = []
    const gaps: number[] = []
    const n = wallPieces(wall(), [arch], out, gaps)
    const panels = out.slice(0, n).filter((p) => p.panel)
    expect(panels.length).toBe(2)
    expect(panels.filter((p) => p.frame).length).toBe(1)
    expect(gaps).toEqual([1.5, 2.5, 0, 2.2])
    // The box above the hole shows no underside: the panel draws the head.
    const above = out.slice(0, n).find((p) => p.y0 === 2.2 && !p.panel)!
    expect(above.bottom).toBe(false)
  })

  it('draws wall around the arch and nothing inside it', () => {
    const w = wall()
    const out: Piece[] = []
    const n = wallPieces(w, [{ ...arch, frameWidth: 0 }], out)
    const m = new MeshBuilder()
    emitWall(w, out, n, -10, -10, 10, 10, () => m, new ClipScratch())
    const o = openingOutline('round', 1, 2.2, 0)
    // No vertex on a wall face (|z| = 0.1) lies inside the outline's interior.
    for (let v = 0; v < m.vertexCount; v++) {
      const x = m.positions[v * 3]!
      const y = m.positions[v * 3 + 1]!
      const z = m.positions[v * 3 + 2]!
      if (Math.abs(Math.abs(z) - 0.1) > 1e-5) continue
      const u = x - 1.5
      const inside =
        u > 1e-4 &&
        u < 1 - 1e-4 &&
        y > 1e-4 &&
        (y < 1.7 - 1e-4 || Math.hypot(u - 0.5, y - 1.7) < 0.5 - 1e-4)
      expect(inside).toBe(false)
    }
    // The +z face's area: the wall less the hole (the panel's spandrels make up the box).
    let area = 0
    for (let t = 0; t < m.indexCount; t += 3) {
      const [a, b, c] = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!]
      if (m.normals[a * 3 + 2]! < 0.99) continue
      const ax = m.positions[b * 3]! - m.positions[a * 3]!
      const ay = m.positions[b * 3 + 1]! - m.positions[a * 3 + 1]!
      const bx = m.positions[c * 3]! - m.positions[a * 3]!
      const by = m.positions[c * 3 + 1]! - m.positions[a * 3 + 1]!
      area += Math.abs(ax * by - ay * bx) / 2
    }
    expect(area).toBeCloseTo(4 * 2.5 - polygon.signedArea(o), 4)
  })

  it('cuts an arch taller than its wall at the top instead of squashing it', () => {
    for (const height of [1.5, 2]) {
      const w = { ...wall(), height }
      const out: Piece[] = []
      const n = wallPieces(w, [{ ...arch, frameWidth: 0 }], out)
      const panel = out.slice(0, n).find((p) => p.panel)!.panel!
      // The shape keeps its full height; the wall's top cuts it.
      expect(Math.max(...Array.from(panel.outline).filter((_, k) => k % 2 === 1))).toBeCloseTo(2.2)
      expect(panel.clip).toBeCloseTo(height)
      const m = new MeshBuilder()
      emitWall(w, out, n, -10, -10, 10, 10, () => m, new ClipScratch())
      let face = 0
      let top = 0
      for (let t = 0; t < m.indexCount; t += 3) {
        const [a, b, c] = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!]
        const P = m.positions
        const ax = P[b * 3]! - P[a * 3]!
        const ay = P[b * 3 + 1]! - P[a * 3 + 1]!
        const az = P[b * 3 + 2]! - P[a * 3 + 2]!
        const bx = P[c * 3]! - P[a * 3]!
        const by = P[c * 3 + 1]! - P[a * 3 + 1]!
        const bz = P[c * 3 + 2]! - P[a * 3 + 2]!
        if (m.normals[a * 3 + 2]! > 0.99) face += Math.abs(ax * by - ay * bx) / 2
        if (m.normals[a * 3 + 1]! > 0.99) top += Math.abs(ax * bz - az * bx) / 2
      }
      const hole = clipTop(openingOutline('round', 1, 2.2, 0), height)
      expect(face).toBeCloseTo(4 * height - polygon.signedArea(hole), 4)
      // The wall's top is closed everywhere but over the hole.
      const xs: number[] = []
      for (let k = 0; k < hole.length; k += 2) if (hole[k + 1]! > height - 1e-6) xs.push(hole[k]!)
      const holeTop = Math.max(...xs) - Math.min(...xs)
      expect(top).toBeCloseTo((4 - holeTop) * 0.2, 4)
    }
  })

  it('maps a shaped opening along a curved wall, inside the wall and its frame', () => {
    const line = sampleWall({ a: [0, 0], b: [4, 0], shape: 'arc', bow: 0.8 }, 0.01)
    const w = { ax: 0, az: 0, bx: 4, bz: 0, height: 2.5, thickness: 0.2, elevation: 0, line }
    const out: Piece[] = []
    const n = wallPieces(w, [arch], out)
    const m = new MeshBuilder()
    emitWall(w, out, n, -10, -10, 10, 10, () => m, new ClipScratch())
    expect(m.vertexCount).toBeGreaterThan(0)
    // Every vertex is within the half thickness plus the frame's depth of the centreline.
    let far = 0
    for (let v = 0; v < m.vertexCount; v++) {
      const x = m.positions[v * 3]!
      const y = m.positions[v * 3 + 1]!
      const z = m.positions[v * 3 + 2]!
      expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true)
      let best = Infinity
      for (let k = 0; k + 1 < line.count; k++) {
        const ex = line.x[k + 1]! - line.x[k]!
        const ez = line.z[k + 1]! - line.z[k]!
        const t = Math.max(
          0,
          Math.min(1, ((x - line.x[k]!) * ex + (z - line.z[k]!) * ez) / (ex * ex + ez * ez)),
        )
        best = Math.min(best, Math.hypot(x - line.x[k]! - ex * t, z - line.z[k]! - ez * t))
      }
      far = Math.max(far, best)
    }
    expect(far).toBeLessThan(0.1 + 0.03 + 1e-3)
  })

  it('keeps rect openings on the box path', () => {
    const out: Piece[] = []
    const n = wallPieces(wall(), [{ ...arch, shape: 'rect' }], out)
    expect(out.slice(0, n).some((p) => p.panel)).toBe(false)
  })
})
