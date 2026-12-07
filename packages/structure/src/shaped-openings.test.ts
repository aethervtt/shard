import type { Entity } from '@aethervtt/shard-core'
import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import { Mesh3d, Meshes } from '@aethervtt/shard-render'
import { settle } from '@aethervtt/shard-render/testing'
import { Transform } from '@aethervtt/shard-transform'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Structure } from './compile'
import { DoorLeaf, Opening, Wall } from './components'
import { type Rig, rig } from './harness'

// Shaped openings in compile: one outline for hole, frame and leaves; double doors.

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

function leavesOf(r: Rig, opening: Entity): Entity[] {
  const world = r.app.world
  return world
    .query({ with: [DoorLeaf] })
    .entities()
    .filter((e) => world.get(e, DoorLeaf).opening === opening)
}

describe('shaped openings', () => {
  it('gives a round double door two leaves of its inset outline, hung from each end', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu)
    const world = r.app.world
    const wall = world.spawn([Wall, { a: [0, 0], b: [4, 0], height: 3, thickness: 0.2 }])
    const door = world.spawn([
      Opening,
      {
        wall,
        kind: 'door',
        offset: 1,
        width: 1.6,
        height: 2.4,
        frameWidth: 0.08,
        shape: 'round',
        leaves: 2,
      },
    ])
    await settle(r.app)
    r.frame()
    const leaves = leavesOf(r, door)
    expect(leaves.length).toBe(2)
    const state = world.resource(Structure)
    const meshes = world.resource(Meshes)
    const plain = state.leafMesh!
    const [a, b] = leaves.map((e) => world.get(e, Mesh3d).mesh)
    // Both wear one shared shaped half, not the plain box.
    expect(a!.guid).not.toBe(plain.guid)
    expect(a!.guid).toBe(b!.guid)
    const mesh = meshes.get(a!)!
    // The half leaf's top follows the arch: its highest point is at the meeting edge (x = 1).
    let topAtHinge = 0
    let topAtMiddle = 0
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const x = mesh.positions[i]!
      const y = mesh.positions[i + 1]!
      if (x < 0.01) topAtHinge = Math.max(topAtHinge, y)
      if (x > 0.99) topAtMiddle = Math.max(topAtMiddle, y)
    }
    expect(topAtMiddle).toBeCloseTo(1, 2)
    expect(topAtHinge).toBeLessThan(0.75)
    // Hinges at the opening's two ends, inside the frame.
    const xs = leaves.map((e) => world.get(e, Transform).translation[0]!).sort((p, q) => p - q)
    expect(xs[0]).toBeCloseTo(1.08, 3)
    expect(xs[1]).toBeCloseTo(2.52, 3)
    // Back to one rect leaf: the box again.
    world.set(door, Opening, { shape: 'rect', leaves: 1 })
    r.frame()
    const one = leavesOf(r, door)
    expect(one.length).toBe(1)
    expect(world.get(one[0]!, Mesh3d).mesh!.guid).toBe(plain.guid)
    // An archway: no leaf at all.
    world.set(door, Opening, { shape: 'pointed', leaves: 0 })
    r.frame()
    expect(leavesOf(r, door).length).toBe(0)
    world.set(door, Opening, { leaves: 1 })
    r.frame()
    expect(leavesOf(r, door).length).toBe(1)
    await r.dispose()
  })

  it('shapes a pointed window pane and shares it between equal windows', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu)
    const world = r.app.world
    const wall = world.spawn([Wall, { a: [0, 0], b: [6, 0], height: 3, thickness: 0.2 }])
    const spec = {
      wall,
      kind: 'window',
      width: 0.8,
      height: 1.4,
      sill: 0.9,
      shape: 'pointed',
    } as const
    const w1 = world.spawn([Opening, { ...spec, offset: 1 }])
    const w2 = world.spawn([Opening, { ...spec, offset: 4 }])
    await settle(r.app)
    r.frame()
    const [p1] = leavesOf(r, w1)
    const [p2] = leavesOf(r, w2)
    expect(world.get(p1!, Mesh3d).mesh!.guid).toBe(world.get(p2!, Mesh3d).mesh!.guid)
    expect(world.get(p1!, Mesh3d).mesh!.guid).not.toBe(world.resource(Structure).leafMesh!.guid)
    await r.dispose()
  })

  it('frees a shaped leaf once no opening wears it', { timeout: timeout(60_000) }, async () => {
    const r = await rig(gpu)
    const world = r.app.world
    const state = world.resource(Structure)
    const meshes = world.resource(Meshes)
    const wall = world.spawn([Wall, { a: [0, 0], b: [4, 0], height: 3, thickness: 0.2 }])
    const door = world.spawn([
      Opening,
      { wall, kind: 'door', offset: 1, width: 1, height: 2.2, shape: 'round' },
    ])
    await settle(r.app)
    r.frame()
    const first = world.get(leavesOf(r, door)[0]!, Mesh3d).mesh!.guid!
    expect(state.shapedLeaves.size).toBe(1)
    // Dragging the width through sizes keeps one mesh, not one per size.
    for (const width of [1.1, 1.2, 1.3]) {
      world.set(door, Opening, { width })
      r.frame()
    }
    expect(state.shapedLeaves.size).toBe(1)
    expect(meshes.has(first)).toBe(false)
    world.despawn(door)
    r.frame()
    expect(state.shapedLeaves.size).toBe(0)
    await r.dispose()
  })
})
