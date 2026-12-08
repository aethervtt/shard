import type { Entity } from '@aethervtt/shard-core'
import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import { Gpu, Mesh3d, Meshes, Visibility } from '@aethervtt/shard-render'
import { settle } from '@aethervtt/shard-render/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Structure } from './compile'
import { Opening, StructureChunk, Wall } from './components'
import { type Rig, rig } from './harness'
import { KeepWallUp, WallView } from './wall-view'

// Walls up, cutaway or down (0143).

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

type P = [number, number]

/** Walls along a path of points (each wall its own entity), 2.5 m tall. */
function path(r: Rig, points: P[], closed: boolean, height = 2.5): Entity[] {
  const out: Entity[] = []
  const n = closed ? points.length : points.length - 1
  for (let i = 0; i < n; i++)
    out.push(
      r.app.world.spawn([
        Wall,
        { a: points[i]!, b: points[(i + 1) % points.length]!, height, thickness: 0.2 },
      ]),
    )
  return out
}

/** The height each wall is drawn at. */
function drawn(r: Rig, walls: Entity[]): number[] {
  const state = r.app.world.resource(Structure)
  return walls.map((e) => Math.round(state.walls.get(e)!.shape.height * 100) / 100)
}

/** The highest vertex of the chunk meshes within `d` of the line z = `z`, away from the corners. */
function topNear(r: Rig, z: number, d = 0.3): number {
  const world = r.app.world
  const meshes = world.resource(Meshes)
  let top = Number.NEGATIVE_INFINITY
  for (const e of world.query({ with: [StructureChunk, Mesh3d] }).entities()) {
    const p = meshes.get(world.get(e as Entity, Mesh3d).mesh!)!.positions
    for (let i = 0; i < p.length; i += 3)
      if (Math.abs(p[i + 2]! - z) < d && Math.abs(p[i]!) < 3.5) top = Math.max(top, p[i + 1]!)
  }
  return top
}

describe('wall view', () => {
  it('cuts the walls in front of the room as the camera goes round it', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu, { shadows: false })
    const world = r.app.world
    // A room, x −4 to 4 and z −3 to 3: south (z = −3), east, north (z = 3), west.
    const room = path(
      r,
      [
        [-4, -3],
        [4, -3],
        [4, 3],
        [-4, 3],
      ],
      true,
    )
    // A door and a window in the north wall, and a fence and a free wall outside.
    const door = world.spawn([Opening, { wall: room[2]!, kind: 'door', offset: 1, width: 1 }])
    world.spawn([
      Opening,
      { wall: room[2]!, kind: 'window', offset: 4, width: 1.2, height: 1, sill: 0.9 },
    ])
    const fence = path(
      r,
      [
        [-4, 6],
        [4, 6],
      ],
      false,
      1,
    )
    const free = path(
      r,
      [
        [-4, 8],
        [4, 8],
      ],
      false,
    )
    const all = [...room, ...fence, ...free]
    r.look([0, 8, 12], [0, 0, 0])
    world.add(r.camera, WallView, { mode: 'cutaway' })
    await settle(r.app)
    // Seen from the north: the north wall is cut, the rest stand.
    expect(drawn(r, all)).toEqual([2.5, 2.5, 0.3, 2.5, 1, 2.5])
    // Cut at 0.3, with its window (sill 0.9) gone and its door leaf hidden.
    expect(topNear(r, 3)).toBeCloseTo(0.3, 5)
    const leaf = world.resource(Structure).openings.get(door)!.leaf!
    expect(world.get(leaf, Visibility).mode).toBe('hidden')
    // From the south-east corner: south and east.
    r.look([10, 8, -10], [0, 0, 0])
    await settle(r.app)
    expect(drawn(r, all)).toEqual([0.3, 0.3, 2.5, 2.5, 1, 2.5])
    expect(world.get(leaf, Visibility).mode).toBe('inherit')
    // A kept wall stays up; down cuts every tall wall; up restores them.
    world.add(room[0]!, KeepWallUp)
    world.set(r.camera, WallView, { mode: 'down' })
    await settle(r.app)
    expect(drawn(r, all)).toEqual([2.5, 0.3, 0.3, 0.3, 1, 0.3])
    world.set(r.camera, WallView, { mode: 'up' })
    await settle(r.app)
    expect(drawn(r, all)).toEqual([2.5, 2.5, 2.5, 2.5, 1, 2.5])
    expect(topNear(r, 3)).toBeCloseTo(2.5, 5)
    expect(world.resource(Gpu).errors).toEqual([])
    await r.dispose()
  })

  it('cuts inside walls on the camera’s half of the building', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu, { shadows: false })
    const world = r.app.world
    // Three rooms in a row along z, split at z = −1 and z = 1 (outer walls split there too).
    const outer = path(
      r,
      [
        [-4, -3],
        [4, -3],
        [4, -1],
        [4, 1],
        [4, 3],
        [-4, 3],
        [-4, 1],
        [-4, -1],
      ],
      true,
    )
    const inner = [
      world.spawn([Wall, { a: [-4, -1], b: [4, -1], height: 2.5, thickness: 0.2 }]),
      world.spawn([Wall, { a: [-4, 1], b: [4, 1], height: 2.5, thickness: 0.2 }]),
    ]
    r.look([0, 10, 14], [0, 0, 0])
    world.add(r.camera, WallView, { mode: 'cutaway' })
    await settle(r.app)
    // The north outer wall and the inside wall at z = 1 (north of the middle) are cut.
    expect(drawn(r, inner)).toEqual([2.5, 0.3])
    expect(drawn(r, outer)).toEqual([2.5, 2.5, 2.5, 2.5, 0.3, 2.5, 2.5, 2.5])
    await r.dispose()
  })
  it('survives a wall deleted the frame after another wall changed, in cutaway and down', {
    timeout: timeout(60_000),
  }, async () => {
    for (const mode of ['cutaway', 'down'] as const) {
      const r = await rig(gpu, { shadows: false })
      const world = r.app.world
      // Two rooms side by side, x −4 to 0 and 0 to 4, z −3 to 3, split by a wall at x = 0; and a
      // free wall outside, kept up as if being edited.
      const outer = path(
        r,
        [
          [-4, -3],
          [0, -3],
          [4, -3],
          [4, 3],
          [0, 3],
          [-4, 3],
        ],
        true,
      )
      const split = world.spawn([Wall, { a: [0, -3], b: [0, 3], height: 2.5, thickness: 0.2 }])
      const kept = world.spawn([Wall, { a: [-4, 8], b: [4, 8], height: 2.5, thickness: 0.2 }])
      world.add(kept, KeepWallUp)
      r.look([0, 8, 12], [0, 0, 0])
      world.add(r.camera, WallView, { mode })
      await settle(r.app)
      const state = world.resource(Structure)
      // Seen from the north, cutaway cuts the two north walls.
      const cut = () => [...state.cutHeights.keys()].sort((p, q) => p - q)
      expect(cut()).toEqual(mode === 'down' ? [...outer, split] : [outer[3]!, outer[4]!])
      // One wall changes; the next frame, the split and the kept wall are deleted.
      world.set(outer[2]!, Wall, { height: 2.6 })
      r.app.update(1 / 60)
      world.despawn(split)
      world.despawn(kept)
      r.app.update(1 / 60)
      await settle(r.app)
      // One room now; the same two walls cut.
      expect(cut()).toEqual(mode === 'down' ? outer : [outer[3]!, outer[4]!])
      // A deletion that opens the room: no wall bounds a room in the frame it goes.
      world.despawn(outer[0]!)
      r.app.update(1 / 60)
      const rest = outer.slice(1)
      expect(cut()).toEqual(mode === 'down' ? rest : [])
      // A change and a deletion in the same frame.
      world.set(outer[3]!, Wall, { height: 2.6 })
      world.despawn(outer[4]!)
      await settle(r.app)
      for (const e of [split, kept, outer[0]!, outer[4]!]) {
        expect(state.walls.has(e)).toBe(false)
        expect(state.cutHeights.has(e)).toBe(false)
      }
      const left = [outer[1]!, outer[2]!, outer[3]!, outer[5]!]
      expect(drawn(r, left)).toEqual(mode === 'down' ? [0.3, 0.3, 0.3, 0.3] : [2.5, 2.6, 2.6, 2.5])
      expect(world.resource(Gpu).errors).toEqual([])
      await r.dispose()
    }
  })
})
