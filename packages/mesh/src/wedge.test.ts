import { describe, expect, it } from 'vitest'
import { wedge } from './primitives'

describe('wedge', () => {
  it('fills the box of its extents, rising from the bottom at −x to the top at +x', () => {
    const m = wedge({ x: 2, y: 0.5, z: 1 })
    const p = m.positions
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < p.length; i += 3) {
      minY = Math.min(minY, p[i + 1]!)
      maxY = Math.max(maxY, p[i + 1]!)
      expect(Math.abs(p[i]!)).toBeCloseTo(1)
      expect(Math.abs(p[i + 2]!)).toBeCloseTo(0.5)
      // Points at −x are on the bottom.
      if (p[i]! < 0) expect(p[i + 1]!).toBe(-0.25)
    }
    expect(minY).toBe(-0.25)
    expect(maxY).toBe(0.25)
  })

  it('faces outward: each triangle winds the way its normal points', () => {
    const m = wedge({ x: 2, y: 0.5, z: 1 })
    const p = m.positions
    const n = m.normals!
    const idx = m.indices!
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!]
      const ux = p[b * 3]! - p[a * 3]!
      const uy = p[b * 3 + 1]! - p[a * 3 + 1]!
      const uz = p[b * 3 + 2]! - p[a * 3 + 2]!
      const vx = p[c * 3]! - p[a * 3]!
      const vy = p[c * 3 + 1]! - p[a * 3 + 1]!
      const vz = p[c * 3 + 2]! - p[a * 3 + 2]!
      const d =
        (uy * vz - uz * vy) * n[a * 3]! +
        (uz * vx - ux * vz) * n[a * 3 + 1]! +
        (ux * vy - uy * vx) * n[a * 3 + 2]!
      expect(d).toBeGreaterThan(0)
    }
    // 5 faces: 2 + 2 + 2 + 1 + 1 triangles.
    expect(idx.length / 3).toBe(8)
  })

  it('gives every face UVs that span it', () => {
    const m = wedge({ x: 2, y: 0.5, z: 1 })
    const uv = m.uvs!
    // The +x face (vertices 4 to 7) maps z and y, not one column of u.
    const us = new Set<number>()
    const vs = new Set<number>()
    for (let i = 4; i < 8; i++) {
      us.add(uv[i * 2]!)
      vs.add(uv[i * 2 + 1]!)
    }
    expect([...us].sort()).toEqual([0, 1])
    expect([...vs].sort()).toEqual([0, 1])
  })
})
