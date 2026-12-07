import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import { Mesh3d, Meshes } from '@aethervtt/shard-render'
import { settle } from '@aethervtt/shard-render/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Structure } from './compile'
import { StructureChunk, Wall } from './components'
import { type Rig, rig } from './harness'

// Walls joined at shared points (wallJoint in compile): mitred L corners, T stems that stop at the
// run's face, X crossings; no face drawn twice, none missing.

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

/** Every upward triangle at height y in the chunk meshes, as [ax, az, bx, bz, cx, cz]. */
function tops(r: Rig, y: number): number[][] {
  const world = r.app.world
  const meshes = world.resource(Meshes)
  const out: number[][] = []
  for (const e of world.query({ with: [StructureChunk, Mesh3d] }).entities()) {
    const m = meshes.get(world.get(e, Mesh3d).mesh!)!
    const p = m.positions
    const n = m.normals!
    const idx = m.indices!
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!]
      if (n[a * 3 + 1]! < 0.99) continue
      if (Math.abs(p[a * 3 + 1]! - y) > 1e-4) continue
      out.push([p[a * 3]!, p[a * 3 + 2]!, p[b * 3]!, p[b * 3 + 2]!, p[c * 3]!, p[c * 3 + 2]!])
    }
  }
  return out
}

function covers(tris: number[][], x: number, z: number): number {
  let n = 0
  for (const [ax, az, bx, bz, cx, cz] of tris) {
    const d1 = (x - bx!) * (az! - bz!) - (ax! - bx!) * (z - bz!)
    const d2 = (x - cx!) * (bz! - cz!) - (bx! - cx!) * (z - cz!)
    const d3 = (x - ax!) * (cz! - az!) - (cx! - ax!) * (z - az!)
    const neg = d1 < 0 || d2 < 0 || d3 < 0
    const pos = d1 > 0 || d2 > 0 || d3 > 0
    if (!(neg && pos)) n++
  }
  return n
}

function area(tris: number[][]): number {
  let a = 0
  for (const [ax, az, bx, bz, cx, cz] of tris)
    a += Math.abs((bx! - ax!) * (cz! - az!) - (cx! - ax!) * (bz! - az!)) / 2
  return a
}

async function walls(list: [number, number, number, number][], extra: Record<string, number> = {}) {
  const r = await rig(gpu)
  for (const [ax, az, bx, bz] of list)
    r.app.world.spawn([Wall, { a: [ax, az], b: [bx, bz], height: 2.5, thickness: 0.2, ...extra }])
  await settle(r.app)
  r.frame()
  return r
}

describe('wall joints in compile', () => {
  it('mitres an L corner: the top is whole, once', { timeout: timeout(60_000) }, async () => {
    const r = await walls([
      [0, 0, 4, 0],
      [0, 0, 0, 4],
    ])
    const t = tops(r, 2.5)
    // The outer corner is filled (no notch) and the inner one isn't doubled (no z-fight).
    // (Points off the mitre line and the chunk edges, where shared edges would count twice.)
    expect(covers(t, -0.07, -0.031)).toBe(1)
    expect(covers(t, 0.071, 0.033)).toBe(1)
    expect(area(t)).toBeCloseTo(4.1 * 0.2 * 2 - 0.04, 3)
    await r.dispose()
  })

  it("stops a T's stem at the run's face, its middle filled once", {
    timeout: timeout(60_000),
  }, async () => {
    const r = await walls([
      [-3, 0, 0, 0],
      [0, 0, 3, 0],
      [0, 0, 0, 3],
    ])
    const t = tops(r, 2.5)
    for (const [x, z] of [
      [0.013, 0.021],
      [0.051, 0.067],
      [-0.053, 0.071],
      [0.011, -0.09],
      [0.023, 0.15],
    ] as const)
      expect(covers(t, x, z), `${x}, ${z}`).toBe(1)
    expect(area(t)).toBeCloseTo(6 * 0.2 + 2.9 * 0.2, 3)
    await r.dispose()
  })

  it('meets an X in a square, filled once', { timeout: timeout(60_000) }, async () => {
    const r = await walls([
      [-3, 0, 0, 0],
      [0, 0, 3, 0],
      [0, 0, 0, 3],
      [0, -3, 0, 0],
    ])
    const t = tops(r, 2.5)
    for (const [x, z] of [
      [0.013, 0.031],
      [0.083, 0.071],
      [-0.087, -0.061],
      [0.071, -0.089],
    ] as const)
      expect(covers(t, x, z), `${x}, ${z}`).toBe(1)
    expect(area(t)).toBeCloseTo(6 * 0.2 * 2 - 0.04, 3)
    await r.dispose()
  })

  it('mitres walls of different thickness', { timeout: timeout(60_000) }, async () => {
    const r = await rig(gpu)
    const world = r.app.world
    world.spawn([Wall, { a: [0, 0], b: [4, 0], height: 2.5, thickness: 0.2 }])
    world.spawn([Wall, { a: [0, 0], b: [0, 4], height: 2.5, thickness: 0.4 }])
    await settle(r.app)
    r.frame()
    const t = tops(r, 2.5)
    expect(covers(t, -0.15, -0.08)).toBe(1)
    expect(covers(t, 0.15, 0.08)).toBe(1)
    expect(area(t)).toBeCloseTo(4.2 * 0.2 + 4.1 * 0.4 - 0.4 * 0.2, 3)
    await r.dispose()
  })

  it('squares the ends again when the joint breaks', { timeout: timeout(60_000) }, async () => {
    const r = await walls([
      [0, 0, 4, 0],
      [0, 0, 0, 4],
    ])
    const world = r.app.world
    const b = world
      .query({ with: [Wall] })
      .entities()
      .find((e) => world.get(e, Wall).b[1] === 4)!
    world.set(b, Wall, { a: [0, 1], b: [0, 4] })
    r.frame()
    const t = tops(r, 2.5)
    // Two plain rectangles now.
    expect(area(t)).toBeCloseTo(4 * 0.2 + 3 * 0.2, 3)
    // A's end is square at x = 0 again, B's starts at z = 1.
    expect(covers(t, -0.07, -0.031)).toBe(0)
    expect(covers(t, 0.07, -0.031)).toBe(1)
    expect(covers(t, -0.031, 0.5)).toBe(0)
    await r.dispose()
  })

  it('squares the ends again when a joined wall is removed', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await walls([
      [0, 0, 4, 0],
      [0, 0, 0, 4],
    ])
    const world = r.app.world
    const b = world
      .query({ with: [Wall] })
      .entities()
      .find((e) => world.get(e, Wall).b[1] === 4)!
    world.despawn(b)
    r.frame()
    const t = tops(r, 2.5)
    // One plain rectangle, square at x = 0.
    expect(area(t)).toBeCloseTo(4 * 0.2, 3)
    expect(covers(t, -0.07, -0.031)).toBe(0)
    expect(covers(t, 0.07, -0.031)).toBe(1)
    expect(world.resource(Structure).wallEnds.size).toBe(2)
    await r.dispose()
  })
})
