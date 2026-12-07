import { OrbitControls } from '@aethervtt/shard-controls'
import type { AssetRef, Entity, World } from '@aethervtt/shard-core'
import {
  AmbientLight,
  Camera3d,
  DirectionalLight,
  Exposure,
  MaterialAsset,
  Materials,
} from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import {
  Floor,
  Opening,
  sampleWall,
  WALL_VIEW_MODES,
  Wall,
  WallView,
  type WallViewMode,
} from '@aethervtt/shard-structure'
import { lookAt, Transform } from '@aethervtt/shard-transform'
import { orbitFrom } from './camera'
import { hudExtras } from './hud'

// Walls up, cutaway or down (0143): a small house of three rooms (one with a curved wall, round and
// pointed openings, doors between rooms). W, Home or End cycles the camera's WallView; orbit
// round the house and the cut follows. A fence stays up (shorter than WallView.minHeight).

type P = [number, number]

function material(world: World, name: string, color: [number, number, number]) {
  return world
    .resource(Materials)
    .add(
      new MaterialAsset({ baseColor: [...color, 1], roughness: 0.85 }),
      `wall-view:${name}`,
    ) as AssetRef<'Material'>
}

export const wallViewDemoPlugin = definePlugin({
  name: 'wall-view-demo',
  dependencies: ['structure', 'controls'],
  build() {},
  ready(app) {
    const world = app.world
    world.resource(AmbientLight).brightness = 1400
    world.spawn(
      [DirectionalLight, { illuminance: 9000, shadows: true, color: [1, 0.95, 0.88, 1] }],
      [Transform, { rotation: lookAt([-6, 14, 9], [0, 0, 0]) }],
    )
    const camera = world.spawn(
      [Camera3d, { fovY: 40, clearColor: [0.0145, 0.0235, 0.04, 1] }],
      [Exposure, { ev100: 11.7 }],
      Transform,
      orbitFrom([10, 11, 13], [0, 0.6, 0]),
      [WallView, { mode: 'cutaway' }],
    )
    const plaster = material(world, 'plaster', [0.72, 0.7, 0.66])
    const oak = material(world, 'oak', [0.45, 0.3, 0.18])
    const wall = (a: P, b: P, extra: Record<string, unknown> = {}): Entity =>
      world.spawn([Wall, { a, b, height: 2.6, thickness: 0.2, material: plaster, ...extra }])
    // Outer walls, split where the inside walls meet them (walls join at shared points).
    const south = wall([-5, -3], [1, -3])
    wall([1, -3], [5, -3])
    wall([5, -3], [5, 0])
    wall([5, 0], [5, 3])
    const north = wall([5, 3], [1, 3])
    wall([1, 3], [-5, 3])
    // The west wall bows out.
    const west = wall([-5, 3], [-5, -3], { shape: 'arc', bow: -1.2 })
    // Inside: a wall at x = 1 splits the house, and the east half splits at z = 0.
    const mid = wall([1, -3], [1, 0])
    wall([1, 0], [1, 3])
    const split = wall([1, 0], [5, 0])
    world.spawn([
      Opening,
      {
        wall: south,
        kind: 'window',
        shape: 'round',
        offset: 2,
        width: 1.2,
        height: 1.4,
        sill: 0.8,
      },
    ])
    world.spawn([
      Opening,
      {
        wall: north,
        kind: 'door',
        shape: 'pointed',
        offset: 1.5,
        width: 1,
        height: 2.2,
        rise: 0.7,
      },
    ])
    world.spawn([
      Opening,
      { wall: west, kind: 'window', offset: 2.5, width: 1.2, height: 1.1, sill: 0.9 },
    ])
    world.spawn([Opening, { wall: mid, kind: 'door', offset: 1, width: 0.9, height: 2.1 }])
    world.spawn([
      Opening,
      {
        wall: split,
        kind: 'door',
        leaves: 0,
        offset: 1.4,
        width: 1.2,
        height: 2.2,
        shape: 'round',
      },
    ])
    // The floor follows the curved wall.
    const arc = sampleWall({ a: [-5, 3], b: [-5, -3], shape: 'arc', bow: -1.2 })
    const points: P[] = [
      [-5, -3],
      [5, -3],
      [5, 3],
    ]
    for (let i = 0; i < arc.count - 1; i++) points.push([arc.x[i]!, arc.z[i]!])
    world.spawn([Floor, { points, thickness: 0.1, material: oak }])
    // A fence along the front: shorter than minHeight, never cut.
    wall([-5, 5], [5, 5], { height: 1, thickness: 0.08 })
    const cycle = () => {
      const v = world.get(camera, WallView)
      const i = WALL_VIEW_MODES.indexOf(v.mode as WallViewMode)
      world.set(camera, WallView, { mode: WALL_VIEW_MODES[(i + 1) % WALL_VIEW_MODES.length]! })
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'Home' || e.key === 'End') cycle()
    })
    hudExtras.push(() => [
      `walls: ${world.get(camera, WallView).mode}`,
      'W (or Home, End): up, cutaway, down · drag: orbit',
    ])
    Object.assign(globalThis, {
      wallView: {
        camera,
        cycle,
        set: (mode: WallViewMode) => world.set(camera, WallView, { mode }),
        /** Orbits to a yaw, degrees. */
        orbit: (yaw: number) => world.set(camera, OrbitControls, { yaw }),
      },
    })
  },
})
