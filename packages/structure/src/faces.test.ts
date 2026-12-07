import { describe, expect, it } from 'vitest'
import { type GraphEdge, wallFaces } from './faces'

const loop = (...ids: number[]): GraphEdge[] =>
  ids.map((a, i) => ({ a, b: ids[(i + 1) % ids.length]! }))
const sorted = (f: { points: number[] }) => [...f.points].sort((p, q) => p - q)

describe('wallFaces', () => {
  it('finds one room in a closed loop, and none outside it', () => {
    const pts = [0, 0, 4, 0, 4, 3, 0, 3]
    const faces = wallFaces(pts, loop(0, 1, 2, 3))
    expect(faces.length).toBe(1)
    expect(faces[0]!.area).toBeCloseTo(12)
    expect(sorted(faces[0]!)).toEqual([0, 1, 2, 3])
  })

  it('finds both rooms when one shares a wall with another', () => {
    // Two rooms side by side: 0-1-4-5 and 1-2-3-4, sharing 1-4.
    const pts = [0, 0, 4, 0, 7, 0, 7, 3, 4, 3, 0, 3]
    const edges: GraphEdge[] = [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
      { a: 2, b: 3 },
      { a: 3, b: 4 },
      { a: 4, b: 5 },
      { a: 5, b: 0 },
      { a: 1, b: 4 },
    ]
    const faces = wallFaces(pts, edges)
    expect(faces.map(sorted).sort()).toEqual([
      [0, 1, 4, 5],
      [1, 2, 3, 4],
    ])
    expect(faces.map((f) => Math.round(f.area)).sort()).toEqual([12, 9])
  })

  it("closes a room against the middle of another room's wall (a T-junction, split there)", () => {
    // A room 0-1-2-3; three new walls from 4 (on wall 1-2, which is split there) out and back to 2.
    const pts = [0, 0, 4, 0, 4, 4, 0, 4, 4, 1, 7, 1, 7, 4]
    const edges: GraphEdge[] = [
      { a: 0, b: 1 },
      { a: 1, b: 4 },
      { a: 4, b: 2 },
      { a: 2, b: 3 },
      { a: 3, b: 0 },
      { a: 4, b: 5 },
      { a: 5, b: 6 },
      { a: 6, b: 2 },
    ]
    const faces = wallFaces(pts, edges)
    expect(faces.length).toBe(2)
    expect(faces.map(sorted).sort()).toEqual([
      [0, 1, 2, 3, 4],
      [2, 4, 5, 6],
    ])
  })

  it('makes two rooms when a partition crosses one', () => {
    const pts = [0, 0, 3, 0, 6, 0, 6, 4, 3, 4, 0, 4]
    const edges = [...loop(0, 1, 2, 3, 4, 5), { a: 1, b: 4 }]
    const faces = wallFaces(pts, edges)
    expect(faces.length).toBe(2)
    expect(faces.map((f) => Math.round(f.area))).toEqual([12, 12])
  })

  it('has no room once the loop is broken, and ignores stubs and fences', () => {
    const pts = [0, 0, 4, 0, 4, 3, 0, 3, 2, 1.5, 9, 9, 10, 9]
    const broken = [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
      { a: 2, b: 3 },
    ]
    expect(wallFaces(pts, broken)).toEqual([])
    // A closed room with a stub into it from a corner, and a free fence elsewhere: one room, clean.
    const faces = wallFaces(pts, [...loop(0, 1, 2, 3), { a: 0, b: 4 }, { a: 5, b: 6 }])
    expect(faces.length).toBe(1)
    expect(sorted(faces[0]!)).toEqual([0, 1, 2, 3])
    expect(faces[0]!.area).toBeCloseTo(12)
  })

  it('follows an arc wall around a room', () => {
    // A 4 m square whose top wall bows out 2 m: a half circle on top.
    const pts = [0, 0, 4, 0, 4, 4, 0, 4]
    const edges: GraphEdge[] = [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
      // From (4, 4) to (0, 4); its left normal (−dz, dx) is −z, so a negative bow bulges out.
      { a: 2, b: 3, bow: -2 },
      { a: 3, b: 0 },
    ]
    const faces = wallFaces(pts, edges)
    expect(faces.length).toBe(1)
    expect(faces[0]!.area).toBeCloseTo(16 + Math.PI * 2, 1)
    expect(faces[0]!.outline.length / 2).toBeGreaterThan(10)
    // Bowed in instead, it takes the half circle away.
    const inward = wallFaces(
      pts,
      edges.map((e) => (e.bow ? { ...e, bow: 2 } : e)),
    )
    expect(inward[0]!.area).toBeCloseTo(16 - Math.PI * 2, 1)
  })

  it('ignores duplicate edges', () => {
    const pts = [0, 0, 4, 0, 4, 3, 0, 3]
    const faces = wallFaces(pts, [...loop(0, 1, 2, 3), { a: 1, b: 0 }])
    expect(faces.length).toBe(1)
  })
})
