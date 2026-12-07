import type { AssetRef, Entity } from '@aethervtt/shard-core'
import { defineSystem, Update } from '@aethervtt/shard-core'
import { timeout } from '@aethervtt/shard-core/test-env'
import type { GpuContext } from '@aethervtt/shard-gpu'
import { createNodeGpuContext } from '@aethervtt/shard-gpu/node'
import { box } from '@aethervtt/shard-mesh'
import {
  AmbientLight,
  Camera3d,
  Exposure,
  forwardPlugin,
  Gpu,
  MaterialAsset,
  Materials,
  Mesh3d,
  Meshes,
  MeshMaterial,
  OffscreenTarget,
  RenderTargets,
  renderPlugin,
  Tonemapping,
  worldToScreen,
} from '@aethervtt/shard-render'
import { pixel, renderView } from '@aethervtt/shard-render/testing'
import { App, definePlugin } from '@aethervtt/shard-runtime'
import { lookAt, Transform, TransformPlugin } from '@aethervtt/shard-transform'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Handles } from './draw'
import type { Handle } from './math'
import { handlesPlugin } from './plugin'

// Drawn handles (0140): their colour in front of a wall, a faint fill of it behind, hover larger
// than idle, and nothing once the app stops drawing them. Runs on either tier (SHARD_TIER).

let gpu: GpuContext
beforeAll(async () => {
  gpu = await createNodeGpuContext()
})
afterAll(() => gpu.destroy())

const SIZE = 128
let list: Handle[] = []
let camera: Entity

const drawEachFrame = definePlugin({
  name: 'test/draw-handles',
  build(app) {
    app.addSystems(
      Update,
      defineSystem({
        name: 'test/draw-handles',
        run: (_, world) => world.resource(Handles).draw(camera, list),
      }),
    )
  },
})

/** Pixels where red dominates. */
function reds(image: { width: number; height: number; data: Uint8Array }): number {
  let n = 0
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const p = pixel(image, x, y)
      if (p[0]! > 150 && p[1]! < 90 && p[2]! < 90) n++
    }
  return n
}

describe('drawn handles', () => {
  it('show their colour in front, a faint fill behind, grow on hover and go when not drawn', {
    timeout: timeout(120_000),
  }, async () => {
    const app = new App().addPlugin(
      TransformPlugin,
      renderPlugin({ gpu, windowView: false }),
      forwardPlugin({ msaa: 1 }),
      handlesPlugin,
      drawEachFrame,
    )
    await app.init()
    const world = app.world
    world.resource(AmbientLight).brightness = 1
    const target = new OffscreenTarget(gpu, { label: 'handles', width: SIZE, height: SIZE })
    const ref = world.resource(RenderTargets).add(target, 'handles') as AssetRef<'RenderTarget'>
    const eye: [number, number, number] = [0, 1, 8]
    camera = world.spawn(
      [Camera3d, { target: ref, clearColor: [0, 0, 0, 1] }],
      [Exposure, { ev100: 0 }],
      [Tonemapping, { curve: 'none', dither: false }],
      [Transform, { translation: eye, rotation: lookAt(eye, [0, 1, 0]) }],
    )
    const gray = world.resource(Materials).add(new MaterialAsset({ baseColor: [0.4, 0.4, 0.4, 1] }))
    world.spawn(
      [Mesh3d, { mesh: world.resource(Meshes).add(box({ x: 8, y: 4, z: 0.2 })) }],
      [MeshMaterial, { material: gray }],
      [Transform, { translation: [0, 1, 0] }],
    )
    // Buttons facing the camera: red in front of the wall, green behind it.
    const front: Handle = {
      id: 'front',
      shape: 'button',
      position: [-1.5, 1, 1],
      direction: [1, 0, 0],
      normal: [0, 0, 1],
      size: 24,
      color: [1, 0, 0],
      rim: null,
    }
    const back: Handle = { ...front, id: 'back', position: [1.5, 1, -1], color: [0, 1, 0] }
    list = []
    const at = (p: ArrayLike<number>): [number, number] => {
      const o = [0, 0]
      expect(worldToScreen(world, camera, p, o)).toBe(true)
      return [Math.round(o[0]!), Math.round(o[1]!)]
    }
    const empty = await renderView(app, `camera:${camera}`)
    list = [front, back]
    const idle = await renderView(app, `camera:${camera}`)
    const f = pixel(idle, ...at(front.position))
    expect(f[0]!).toBeGreaterThan(150)
    expect(f[1]!).toBeLessThan(90)
    const [bx, by] = at(back.position)
    const wall = pixel(empty, bx, by)
    const b = pixel(idle, bx, by)
    // The wall's gray, with some green over it.
    expect(b[1]!).toBeGreaterThan(wall[1]! + 15)
    expect(b[0]!).toBeLessThan(wall[0]!)
    const idleArea = reds(idle)
    expect(idleArea).toBeGreaterThan(100)
    // Hover grows it by 16%: about 35% more area.
    list = [{ ...front, state: 'hover' }, back]
    const hover = await renderView(app, `camera:${camera}`)
    expect(reds(hover)).toBeGreaterThan(idleArea * 1.2)
    // Disabled: greyed, no longer red.
    list = [{ ...front, state: 'disabled' }, back]
    expect(reds(await renderView(app, `camera:${camera}`))).toBe(0)
    // Not drawn: gone.
    list = []
    const gone = await renderView(app, `camera:${camera}`)
    expect(reds(gone)).toBe(0)
    expect(pixel(gone, bx, by)).toEqual(wall)
    expect(world.resource(Gpu).errors).toEqual([])
    await app.dispose()
  })
})
