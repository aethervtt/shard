import type { Entity } from '@aethervtt/shard-core'
import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import { Gpu, Outline } from '@aethervtt/shard-render'
import { pixel, renderView, settle } from '@aethervtt/shard-render/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Structure } from './compile'
import { Floor, Opening, Wall } from './components'
import { type Rig, rig } from './harness'
import { StructurePartOutline, structurePartMesh } from './part-outline'

// Part outlines (0141): an Outline on one wall, opening or floor rings that part alone, and its
// proxy follows edits and goes with the Outline.

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

const GREEN: [number, number, number, number] = [0, 1, 0, 1]

/** Green-ring pixels in [x0, x1) × [y0, y1). */
function greens(
  image: { width: number; height: number; data: Uint8Array },
  x0 = 0,
  y0 = 0,
  x1 = image.width,
  y1 = image.height,
): number {
  let n = 0
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const p = pixel(image, x, y)
      if (p[1]! > 180 && p[0]! < 90 && p[2]! < 90) n++
    }
  return n
}

/** x, y and z bounds of mesh positions. */
function bounds(p: ArrayLike<number>): number[] {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      b[k * 2] = Math.min(b[k * 2]!, p[i + k]!)
      b[k * 2 + 1] = Math.max(b[k * 2 + 1]!, p[i + k]!)
    }
  return b
}

function proxies(r: Rig, part: Entity): number {
  let n = 0
  for (const t of r.app.world.query({ with: [StructurePartOutline] }).tables) {
    const parts = t.column(StructurePartOutline, 'part')
    for (let i = 0; i < t.count; i++) if (parts[i] === part) n++
  }
  return n
}

describe('part outlines', () => {
  it('ring one wall of a joined pair, follow its edits and go with the Outline', {
    timeout: timeout(60_000),
  }, async () => {
    // Top down, 10 m tall over 96 px: 9.6 px a metre, (0, 0) in the middle.
    const r = await rig(gpu, { orthoHeight: 10, width: 96, height: 96, shadows: false })
    r.look([0, 20, 0.0001], [0, 0, 0])
    const world = r.app.world
    const a = world.spawn([Wall, { a: [-4, 0], b: [0, 0], height: 2, thickness: 0.2 }])
    const b = world.spawn([Wall, { a: [0, 0], b: [0, 4], height: 2, thickness: 0.2 }])
    await settle(r.app)
    expect(greens(await renderView(r.app, r.view))).toBe(0)
    world.add(a, Outline, { color: GREEN, width: 2, occluded: 'show' })
    const image = await renderView(r.app, r.view)
    // Around wall a (x −4 to 0 on z = 0: px 9 to 48, row 48): its ring.
    expect(greens(image, 4, 40, 44, 56)).toBeGreaterThan(40)
    // Along wall b, away from the corner (z 1 to 4: rows 58 to 86): none.
    expect(greens(image, 40, 60, 56, 90)).toBe(0)
    const state = world.resource(Structure)
    let box = bounds(structurePartMesh(state, a)!.positions)
    expect(box[0]).toBeCloseTo(-4, 3)
    expect(box[1]).toBeCloseTo(0.1, 3)
    expect(box[3]).toBeCloseTo(2, 3)
    expect(proxies(r, a)).toBe(1)
    // An edit rebuilds the proxy.
    world.set(a, Wall, { a: [-3, 0] })
    await settle(r.app)
    box = bounds(structurePartMesh(state, a)!.positions)
    expect(box[0]).toBeCloseTo(-3, 3)
    const moved = await renderView(r.app, r.view)
    expect(greens(moved, 4, 40, 14, 56)).toBe(0)
    expect(greens(moved, 14, 40, 44, 56)).toBeGreaterThan(30)
    world.remove(a, Outline)
    const gone = await renderView(r.app, r.view)
    expect(greens(gone)).toBe(0)
    expect(proxies(r, a)).toBe(0)
    void b
    expect(world.resource(Gpu).errors).toEqual([])
    await r.dispose()
  })

  it("ring an opening's frame and leaf, and a floor", { timeout: timeout(60_000) }, async () => {
    const r = await rig(gpu, { orthoHeight: 10, width: 96, height: 96, shadows: false })
    r.look([0, 6, 10], [0, 1, 0])
    const world = r.app.world
    const wall = world.spawn([Wall, { a: [-4, 0], b: [4, 0], height: 2.5, thickness: 0.2 }])
    const door = world.spawn([
      Opening,
      { wall, kind: 'door', offset: 3.5, width: 1, height: 2.1, frameWidth: 0.08 },
    ])
    const floor = world.spawn([
      Floor,
      {
        points: [
          [-4, 0],
          [4, 0],
          [4, 4],
          [-4, 4],
        ],
        thickness: 0.1,
      },
    ])
    await settle(r.app)
    world.add(door, Outline, { color: GREEN, width: 2, occluded: 'show' })
    await settle(r.app)
    const state = world.resource(Structure)
    const leaf = state.openings.get(door)!.leaf!
    expect(world.has(leaf, Outline)).toBe(true)
    const frame = bounds(structurePartMesh(state, door)!.positions)
    // The frame spans the hole and its frame, not the wall.
    expect(frame[0]).toBeGreaterThan(-0.7)
    expect(frame[1]).toBeLessThan(0.7)
    expect(frame[3]).toBeLessThan(2.3)
    const image = await renderView(r.app, r.view)
    expect(greens(image)).toBeGreaterThan(30)
    world.remove(door, Outline)
    await settle(r.app)
    expect(world.has(leaf, Outline)).toBe(false)
    expect(proxies(r, door)).toBe(0)
    world.add(floor, Outline, { color: GREEN, width: 2, occluded: 'show' })
    await settle(r.app)
    const slab = bounds(structurePartMesh(state, floor)!.positions)
    expect(slab[0]).toBeCloseTo(-4, 3)
    expect(slab[5]).toBeCloseTo(4, 3)
    expect(proxies(r, floor)).toBe(1)
    expect(greens(await renderView(r.app, r.view))).toBeGreaterThan(30)
    expect(world.resource(Gpu).errors).toEqual([])
    await r.dispose()
  })
})
