import type { AssetRef, Entity } from '@aethervtt/shard-core'
import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import {
  AmbientLight,
  Gpu,
  MaterialAsset,
  Materials,
  Mesh3d,
  Meshes,
  MeshMaterial,
} from '@aethervtt/shard-render'
import { pixel, renderView, settle } from '@aethervtt/shard-render/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Opening, StructureChunk, Wall } from './components'
import { type Rig, rig } from './harness'

// A material per wall face (0142): the left and right faces of a → b compile into their own
// material's meshes, the top, ends and reveals keep the wall's material, and unset faces keep
// today's single material.

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

type Ref = AssetRef<'Material'>

function material(r: Rig, color: [number, number, number, number]): Ref {
  return r.app.world.resource(Materials).add(new MaterialAsset({ baseColor: color })) as Ref
}

/** Per material guid: its triangles' area by the direction they face (+x … −z, up, down). */
function faces(r: Rig): Map<string, Record<string, number>> {
  const world = r.app.world
  const meshes = world.resource(Meshes)
  const out = new Map<string, Record<string, number>>()
  for (const e of world.query({ with: [StructureChunk, Mesh3d] }).entities()) {
    const guid = world.get(e as Entity, MeshMaterial).material!.guid!
    const m = meshes.get(world.get(e as Entity, Mesh3d).mesh!)!
    const p = m.positions
    const idx = m.indices!
    let rec = out.get(guid)
    if (!rec) {
      rec = {}
      out.set(guid, rec)
    }
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t]! * 3, idx[t + 1]! * 3, idx[t + 2]! * 3]
      const ux = p[b]! - p[a]!
      const uy = p[b + 1]! - p[a + 1]!
      const uz = p[b + 2]! - p[a + 2]!
      const vx = p[c]! - p[a]!
      const vy = p[c + 1]! - p[a + 1]!
      const vz = p[c + 2]! - p[a + 2]!
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      const l = Math.hypot(nx, ny, nz)
      if (l < 1e-12) continue
      const dir =
        Math.abs(ny) / l > 0.9
          ? ny > 0
            ? 'up'
            : 'down'
          : Math.abs(nz) >= Math.abs(nx)
            ? nz > 0
              ? '+z'
              : '-z'
            : nx > 0
              ? '+x'
              : '-x'
      rec[dir] = (rec[dir] ?? 0) + l / 2
    }
  }
  return out
}

describe('wall face materials', () => {
  it('compile each face into its own material, and the rest into the wall’s', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu, { shadows: false })
    const world = r.app.world
    const wallMat = material(r, [0.6, 0.6, 0.6, 1])
    const leftMat = material(r, [0.8, 0.1, 0.1, 1])
    const rightMat = material(r, [0.1, 0.1, 0.8, 1])
    // a → b runs along +x: its left (+n) face looks toward +z.
    const wall = world.spawn([
      Wall,
      { a: [0, 0], b: [4, 0], height: 2, thickness: 0.2, material: wallMat, leftMaterial: leftMat },
    ])
    await settle(r.app)
    let f = faces(r)
    expect(f.get(leftMat.guid!)).toEqual({ '+z': expect.closeTo(8, 6) })
    const rest = f.get(wallMat.guid!)!
    expect(rest['-z']).toBeCloseTo(8, 6)
    expect(rest.up).toBeCloseTo(0.8, 6)
    expect(rest['+z']).toBeUndefined()
    expect(rest['+x']).toBeCloseTo(0.4, 6)
    // The right face too; then neither, which is one material again.
    world.set(wall, Wall, { rightMaterial: rightMat })
    await settle(r.app)
    f = faces(r)
    expect(f.get(rightMat.guid!)).toEqual({ '-z': expect.closeTo(8, 6) })
    expect(f.get(wallMat.guid!)!['-z']).toBeUndefined()
    world.set(wall, Wall, { leftMaterial: null, rightMaterial: null })
    await settle(r.app)
    f = faces(r)
    expect([...f.keys()]).toEqual([wallMat.guid])
    expect(f.get(wallMat.guid!)!['+z']).toBeCloseTo(8, 6)
    await r.dispose()
  })

  it('paint the face round a shaped opening and leave its reveal and frame alone', {
    timeout: timeout(60_000),
  }, async () => {
    const r = await rig(gpu, { shadows: false })
    const world = r.app.world
    const wallMat = material(r, [0.6, 0.6, 0.6, 1])
    const leftMat = material(r, [0.8, 0.1, 0.1, 1])
    const wall = world.spawn([
      Wall,
      {
        a: [0, 0],
        b: [4, 0],
        height: 2.5,
        thickness: 0.2,
        material: wallMat,
        leftMaterial: leftMat,
      },
    ])
    world.spawn([
      Opening,
      { wall, kind: 'window', shape: 'round', offset: 1.5, width: 1, height: 1.2, sill: 0.8 },
    ])
    await settle(r.app)
    const f = faces(r)
    // The left face is the wall's face minus the hole: a 1 × 0.7 box under a half circle of 0.5.
    const hole = 1 * 0.7 + (Math.PI * 0.5 * 0.5) / 2
    const left = f.get(leftMat.guid!)!
    expect(Object.keys(left)).toEqual(['+z'])
    expect(left['+z']).toBeCloseTo(4 * 2.5 - hole, 1)
    // The reveal, inside the hole, keeps the wall's material.
    expect(f.get(wallMat.guid!)!['-z']).toBeCloseTo(4 * 2.5 - hole, 1)
    await r.dispose()
  })

  it('draws each face in its colour from either side', { timeout: timeout(60_000) }, async () => {
    const r = await rig(gpu, { width: 32, height: 32, shadows: false })
    const world = r.app.world
    // Lit evenly from every side.
    world.resource(AmbientLight).brightness = 1500
    world.spawn([
      Wall,
      {
        a: [-4, 0],
        b: [4, 0],
        height: 4,
        thickness: 0.2,
        leftMaterial: material(r, [0.8, 0.05, 0.05, 1]),
        rightMaterial: material(r, [0.05, 0.05, 0.8, 1]),
      },
    ])
    r.look([0, 2, 4], [0, 2, 0])
    const front = pixel(await renderView(r.app, r.view), 16, 16)
    expect(front[0]!).toBeGreaterThan(front[2]! + 60)
    r.look([0, 2, -4], [0, 2, 0])
    const back = pixel(await renderView(r.app, r.view), 16, 16)
    expect(back[2]!).toBeGreaterThan(back[0]! + 60)
    expect(world.resource(Gpu).errors).toEqual([])
    await r.dispose()
  })
})
