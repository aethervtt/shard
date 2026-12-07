import { describe, expect, it } from 'vitest'
import { wallJoint } from './joints'

const arm = (dx: number, dz: number, half = 0.1, length?: number) => ({ dx, dz, half, length })
const pt = (c: Float64Array, i: number, side: 0 | 1) => [
  +c[i * 4 + side * 2]!.toFixed(6),
  +c[i * 4 + side * 2 + 1]!.toFixed(6),
]

describe('wallJoint', () => {
  it('mitres an L: one inner and one outer corner, shared, no hub', () => {
    const j = wallJoint([arm(1, 0), arm(0, 1)])
    // A's left face meets B's right face inside; A's right meets B's left outside.
    expect(pt(j.corners, 0, 0)).toEqual([0.1, 0.1])
    expect(pt(j.corners, 1, 1)).toEqual([0.1, 0.1])
    expect(pt(j.corners, 0, 1)).toEqual([-0.1, -0.1])
    expect(pt(j.corners, 1, 0)).toEqual([-0.1, -0.1])
    expect(j.hub.length).toBe(0)
  })

  it('mitres walls of different thickness along their faces', () => {
    const j = wallJoint([arm(1, 0, 0.1), arm(0, 1, 0.2)])
    expect(pt(j.corners, 0, 0)).toEqual([0.2, 0.1])
    expect(pt(j.corners, 0, 1)).toEqual([-0.2, -0.1])
  })

  it('butts walls in line square, with nothing between', () => {
    const j = wallJoint([arm(1, 0), arm(-1, 0)])
    expect(pt(j.corners, 0, 0)).toEqual([0, 0.1])
    expect(pt(j.corners, 1, 1)).toEqual([0, 0.1])
    expect(j.hub.length).toBe(0)
  })

  it("stops a T's stem flush at the run's face, the run's far face unbroken", () => {
    const j = wallJoint([arm(1, 0), arm(0, 1), arm(-1, 0)])
    // The stem (going +z) ends on the run's +z face (z = 0.1), across its own width.
    expect(pt(j.corners, 1, 0)).toEqual([-0.1, 0.1])
    expect(pt(j.corners, 1, 1)).toEqual([0.1, 0.1])
    // The run's −z face meets at the point: one straight face.
    expect(pt(j.corners, 0, 1)).toEqual([0, -0.1])
    expect(pt(j.corners, 2, 0)).toEqual([0, -0.1])
    // A triangle is left in the run's middle, under the stem's end.
    expect(j.hub.length).toBe(6)
  })

  it('meets an X in a square hub', () => {
    const j = wallJoint([arm(1, 0), arm(0, 1), arm(-1, 0), arm(0, -1)])
    expect(j.hub.length).toBe(8)
    let area = 0
    const h = j.hub
    for (let a = 0, b = 3; a < 4; b = a++)
      area += h[b * 2]! * h[a * 2 + 1]! - h[a * 2]! * h[b * 2 + 1]!
    expect(area / 2).toBeCloseTo(0.04)
  })

  it('keeps a very sharp mitre from shooting out', () => {
    const a = (170 * Math.PI) / 180
    const j = wallJoint([arm(1, 0), arm(Math.cos(a), Math.sin(a))])
    for (let k = 0; k < 8; k += 2)
      expect(Math.hypot(j.corners[k]!, j.corners[k + 1]!)).toBeLessThanOrEqual(0.4 + 1e-9)
  })

  it('leaves a lone end square', () => {
    const j = wallJoint([arm(0, 1)])
    expect(pt(j.corners, 0, 0)).toEqual([-0.1, 0])
    expect(pt(j.corners, 0, 1)).toEqual([0.1, 0])
  })
})
