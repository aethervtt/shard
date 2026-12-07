import { describe, expect, it } from 'vitest'
import {
  RAIL_HEIGHT,
  RAIL_INSET,
  type RailRun,
  type StairEdge,
  type StairsSpec,
  stairsCore,
  stairsEdges,
  stairsHeightAt,
  stairsLayout,
  stairsMesh,
  stairsRails,
  stepCount,
} from './stairs'

describe('stairs', () => {
  it('counts steps from the rise', () => {
    expect(stepCount(2.5)).toBe(14)
    expect(stepCount(0.6)).toBe(3)
    expect(stepCount(0.1)).toBe(2)
    expect(stepCount(2.5, 0.25)).toBe(10)
  })

  it('lays a straight flight out along +x, every step the same', () => {
    const l = stairsLayout({ kind: 'straight', width: 1, rise: 2.52, run: 3.5 })
    expect(l.steps).toBe(14)
    expect(l.stepRise).toBeCloseTo(0.18)
    expect(l.tread).toBeCloseTo(0.25)
    expect(l.rects.length).toBe(14)
    expect(l.bounds[3]).toBeCloseTo(3.5)
    expect(l.top.x).toBeCloseTo(3.5)
    // Climbing: the height under a point goes up a step per tread.
    expect(stairsHeightAt(l, 0.1, 0)).toBeCloseTo(0.18)
    expect(stairsHeightAt(l, 3.4, 0.4)).toBeCloseTo(2.52)
    expect(stairsHeightAt(l, 3.4, 0.6)).toBeUndefined()
  })

  it('turns an L with a square landing, toward −z for a left turn', () => {
    const l = stairsLayout({ kind: 'L', width: 1, rise: 2.52, run: 3.25, turn: 'left' })
    // 14 steps: 7 up, a landing (one step), 6 to the side.
    expect(l.flights.length).toBe(2)
    expect(l.flights[1]!.dz).toBe(-1)
    const landing = l.rects[7]!
    expect(landing.x1 - landing.x0).toBeCloseTo(1)
    expect(landing.top).toBeCloseTo(8 * 0.18)
    expect(l.top.z).toBeLessThan(-0.5)
    expect(stairsHeightAt(l, l.top.x, l.top.z + 0.05)).toBeCloseTo(2.52)
    const right = stairsLayout({ kind: 'L', width: 1, rise: 2.52, run: 3.25, turn: 'right' })
    expect(right.top.z).toBeGreaterThan(0.5)
  })

  it('doubles a U back alongside itself', () => {
    const l = stairsLayout({ kind: 'U', width: 1, rise: 2.52, run: 3.25 })
    expect(l.flights[1]!.dx).toBe(-1)
    // The two flights sit a width apart; the top comes back near the start.
    expect(Math.abs(l.flights[1]!.z - l.flights[0]!.z)).toBeCloseTo(1)
    expect(l.top.x).toBeLessThan(1)
    expect(l.bounds[5]! - l.bounds[2]!).toBeCloseTo(2)
  })

  it('winds a spiral round its column, the top a full rise up', () => {
    const l = stairsLayout({ kind: 'spiral', width: 1, rise: 2.7, run: 0, sweep: 270 })
    expect(l.wedges.length).toBe(15)
    const last = l.wedges[l.wedges.length - 1]!
    expect(last.top).toBeCloseTo(2.7)
    const span = Math.max(...l.wedges.map((w) => w.a1)) - Math.min(...l.wedges.map((w) => w.a0))
    expect(span).toBeCloseTo((270 * Math.PI) / 180)
    expect(stairsHeightAt(l, l.top.x - l.top.dx * 0.05, l.top.z - l.top.dz * 0.05)).toBeCloseTo(2.7)
  })

  it('builds steps and railings; none when asked for none', () => {
    const spec = { kind: 'L' as const, width: 1, rise: 2.5, run: 3 }
    const both = stairsMesh({ ...spec, railings: 'both' })
    const one = stairsMesh({ ...spec, railings: 'left' })
    const none = stairsMesh({ ...spec, railings: 'none' })
    expect(both.steps.positions.length).toBeGreaterThan(0)
    expect(none.rails).toBeNull()
    expect(one.rails!.positions.length).toBeLessThan(both.rails!.positions.length)
    // The rails stand 0.9 m over the steps, no higher than the top step plus that (and a newel's cap).
    let top = 0
    for (let i = 1; i < both.rails!.positions.length; i += 3)
      top = Math.max(top, both.rails!.positions[i]!)
    expect(top).toBeLessThanOrEqual(2.5 + 0.9 + 0.06 + 1e-6)
    const spiral = stairsMesh({ kind: 'spiral', width: 1, rise: 2.5, run: 0, railings: 'both' })
    expect(spiral.rails).not.toBeNull()
  })
})

/** A wall along a line in the stairs' frame: blocks every edge lying along it (within 10 cm). */
const wall =
  (a: [number, number], b: [number, number]) =>
  (e: StairEdge): boolean => {
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const l = Math.hypot(dx, dz)
    const off = (p: [number, number]) => Math.abs(((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / l)
    return off(e.a) < 0.1 && off(e.b) < 0.1
  }
const walls =
  (...ws: ((e: StairEdge) => boolean)[]) =>
  (e: StairEdge) =>
    ws.some((w) => w(e))

/** One rail, unbroken: it never drops, never climbs steeper than an eased first tread, ends at the top. */
function climbsWhole(run: RailRun, spec: StairsSpec): void {
  const l = stairsLayout(spec)
  const pitch = l.stepRise / l.tread
  for (let k = 1; k < run.points.length; k++) {
    const [x0, y0, z0] = run.points[k - 1]!
    const [x1, y1, z1] = run.points[k]!
    const plan = Math.hypot(x1! - x0!, z1! - z0!)
    expect(plan).toBeGreaterThan(1e-6)
    expect(y1! - y0!).toBeGreaterThanOrEqual(-1e-9)
    expect(y1! - y0!).toBeLessThanOrEqual(2 * pitch * plan + 1e-6)
  }
  expect(run.points[run.points.length - 1]![1]).toBeCloseTo(spec.rise + RAIL_HEIGHT)
  for (const p of run.points) expect(p[1]!).toBeLessThanOrEqual(spec.rise + RAIL_HEIGHT + 1e-9)
}

describe('stair railings', () => {
  const L: StairsSpec = { kind: 'L', width: 1, rise: 2.52, run: 3.25, turn: 'left' }

  it('rails an L in a corner on its open side only, unbroken round the landing', () => {
    const l = stairsLayout(L)
    const L1 = l.flights[0]!.length
    // Walls along flight 1's outer edge (z = +0.5) and past the landing (x = L1 + 1).
    const blocked = walls(wall([-1, 0.5], [L1 + 2, 0.5]), wall([L1 + 1, 2], [L1 + 1, -5]))
    const runs = stairsRails(L, l, { blocked })
    expect(runs.length).toBe(1)
    expect(runs[0]!.side).toBe('left')
    climbsWhole(runs[0]!, L)
    // Bottom, the inside corner, top.
    expect(runs[0]!.newels.length).toBe(3)
    expect(runs[0]!.points[0]![0]).toBeCloseTo(0)
    // 'both' ignores the walls.
    expect(stairsRails({ ...L, railings: 'both' }, l, { blocked }).length).toBe(2)
  })

  it('takes the outer rail of an L level across the landing and round its corner', () => {
    const l = stairsLayout(L)
    const runs = stairsRails(L, l, { blocked: (e) => e.side === 'left' })
    expect(runs.length).toBe(1)
    const run = runs[0]!
    climbsWhole(run, L)
    // Bottom, the landing's outer corner, top.
    expect(run.newels.length).toBe(3)
    // Level across the landing: the landing's top plus the rail.
    const hl = l.flights[0]!.h1 + l.stepRise
    const level = run.points.filter((p) => Math.abs(p[1]! - (hl + RAIL_HEIGHT)) < 1e-9)
    expect(level.length).toBeGreaterThanOrEqual(2)
    // The newels at the turns stand on the landing.
    for (const n of run.newels.slice(1, -1)) expect(n[2]).toBeCloseTo(hl)
  })

  it('gives a U with no well a solid core and one outer rail round both turns', () => {
    const U: StairsSpec = { kind: 'U', width: 1, rise: 2.52, run: 3.25 }
    const runs = stairsRails(U)
    expect(runs.length).toBe(1)
    expect(runs[0]!.side).toBe('right')
    climbsWhole(runs[0]!, U)
    expect(runs[0]!.newels.length).toBe(4)
    expect(stairsRails({ ...U, railings: 'both' }).length).toBe(1)
    expect(stairsEdges(U).every((e) => e.side === 'right')).toBe(true)
    const core = stairsCore(U)!
    expect(core.z).toBeCloseTo(-0.5)
    // Flight 1 is toward +z of the core (a left turn puts flight 2 at −z).
    expect(core.toward1).toBe(1)
    for (const [, a, b] of core.top) {
      expect(a!).toBeLessThanOrEqual(U.rise + RAIL_HEIGHT + 1e-9)
      expect(b!).toBeLessThanOrEqual(U.rise + RAIL_HEIGHT + 1e-9)
    }
    const withCore = stairsMesh(U).steps.positions.length
    const without = stairsMesh({ ...U, well: 0.3 }).steps.positions.length
    expect(withCore).toBeGreaterThan(without)
  })

  it('keeps a U core a balustrade on each side, no higher than the top floor plus a rail', () => {
    const U: StairsSpec = { kind: 'U', width: 1, rise: 2.52, run: 3.25 }
    const l = stairsLayout(U)
    const core = stairsCore(U, l)!
    const r = l.stepRise
    const hl = l.flights[0]!.h1 + r
    const all = core.top.flatMap((p) => [p[1]!, p[2]!])
    expect(Math.max(...all)).toBeCloseTo(U.rise + RAIL_HEIGHT)
    const first = core.top[0]!
    const last = core.top[core.top.length - 1]!
    // Beside flight 1's bottom step it is a rail's height over that step, not the upper flight's.
    expect(first[0]).toBeCloseTo(0)
    expect(first[1]).toBeCloseTo(r + RAIL_HEIGHT)
    expect(Math.max(...core.top.map((p) => p[2]!))).toBeCloseTo(U.rise + RAIL_HEIGHT)
    // At the landing both sides meet the landing's rail level.
    expect(last[1]).toBeCloseTo(hl + RAIL_HEIGHT)
    expect(last[2]).toBeCloseTo(hl + RAIL_HEIGHT)
    // Each side climbs with its own flight: flight 1's up toward the landing, flight 2's away from
    // it (wherever flight 2 is beside it).
    const end2 = l.flights[0]!.length - l.flights[1]!.length
    for (let k = 1; k < core.top.length; k++) {
      expect(core.top[k]![1]!).toBeGreaterThanOrEqual(core.top[k - 1]![1]! - 1e-9)
      if (core.top[k - 1]![0]! >= end2 - 1e-9)
        expect(core.top[k]![2]!).toBeLessThanOrEqual(core.top[k - 1]![2]! + 1e-9)
    }
  })

  it('wraps a U with a well in an inner rail across the landing', () => {
    const U: StairsSpec = { kind: 'U', width: 1, rise: 2.52, run: 3.25, well: 0.3 }
    const l = stairsLayout(U)
    expect(stairsCore(U)).toBeUndefined()
    expect(l.bounds[5]! - l.bounds[2]!).toBeCloseTo(2.3)
    const runs = stairsRails(U, l)
    expect(runs.length).toBe(2)
    const inner = runs.find((r) => r.side === 'left')!
    climbsWhole(inner, U)
    expect(inner.newels.length).toBe(4)
    // It crosses the well along the landing's edge, from one flight's inner edge to the other's.
    const L1 = l.flights[0]!.length
    const zs = inner.points
      .filter((p) => Math.abs(p[0]! - (L1 + RAIL_INSET)) < 1e-9)
      .map((p) => p[2]!)
    expect(Math.max(...zs)).toBeCloseTo(-(0.5 - RAIL_INSET))
    expect(Math.min(...zs)).toBeCloseTo(-(0.5 + 0.3 + RAIL_INSET))
  })

  it('leaves straight stairs between two walls without rails', () => {
    const S: StairsSpec = { kind: 'straight', width: 1, rise: 2.52, run: 3.5 }
    const blocked = walls(wall([-1, 0.5], [5, 0.5]), wall([-1, -0.5], [5, -0.5]))
    expect(stairsRails(S, undefined, { blocked })).toEqual([])
    expect(stairsMesh(S, undefined, { blocked }).rails).toBeNull()
    // One wall: the other side keeps its rail, ending at the top nosing.
    const one = stairsRails(S, undefined, { blocked: wall([-1, 0.5], [5, 0.5]) })
    expect(one.map((r) => r.side)).toEqual(['left'])
    const l = stairsLayout(S)
    expect(one[0]!.points[one[0]!.points.length - 1]![0]).toBeCloseTo((l.steps - 1) * l.tread)
  })

  it('rails a spiral on its outer edge only; the column is the inner one', () => {
    const P: StairsSpec = { kind: 'spiral', width: 1, rise: 2.7, run: 0, sweep: 270 }
    const runs = stairsRails(P)
    expect(runs.length).toBe(1)
    expect(runs[0]!.side).toBe('right')
    climbsWhole(runs[0]!, P)
    expect(runs[0]!.newels.length).toBe(2)
    for (const p of runs[0]!.points)
      expect(Math.hypot(p[0]!, p[2]!)).toBeCloseTo(0.12 + 1 - RAIL_INSET)
    expect(stairsRails({ ...P, railings: 'left' })).toEqual([])
  })
})
