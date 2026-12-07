import type { AssetRef, Entity, World } from '@aethervtt/shard-core'
import {
  AmbientLight,
  Camera3d,
  DirectionalLight,
  Exposure,
  MaterialAsset,
  Materials,
  pick,
} from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import { type Centerline, Floor, Opening, sampleWall, Wall } from '@aethervtt/shard-structure'
import { lookAt, Transform } from '@aethervtt/shard-transform'
import { orbitFrom } from './camera'
import { hudExtras } from './hud'

// A material per wall face (0142): click a wall to paint the side you clicked, and only that side;
// the top, the ends and the reveals keep the wall's own material. Keys 1 to 4 pick a paint, 0 is
// "no paint" (the face goes back to the wall's material). Right drag orbits. The room has a curved
// wall and a round window, so the paint follows curves and shaped holes.

type Paint = { name: string; ref: AssetRef<'Material'> | null }

interface WallInfo {
  entity: Entity
  line: Centerline
}

function material(world: World, name: string, color: [number, number, number]) {
  return world
    .resource(Materials)
    .add(
      new MaterialAsset({ baseColor: [...color, 1], roughness: 0.8 }),
      `wall-paint:${name}`,
    ) as AssetRef<'Material'>
}

/** The wall a world point lies on, and which face (left of a → b, or right). */
function faceAt(walls: WallInfo[], x: number, z: number) {
  let best: { wall: WallInfo; side: 'left' | 'right' } | undefined
  let bestD = 0.3
  for (const w of walls) {
    const c = w.line
    for (let i = 0; i + 1 < c.count; i++) {
      const ax = c.x[i]!
      const az = c.z[i]!
      const ex = c.x[i + 1]! - ax
      const ez = c.z[i + 1]! - az
      const l2 = ex * ex + ez * ez || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2))
      const dx = x - (ax + ex * t)
      const dz = z - (az + ez * t)
      const d = Math.hypot(dx, dz)
      if (d < bestD) {
        bestD = d
        const n = dx * c.nx[i]! + dz * c.nz[i]!
        best = { wall: w, side: n >= 0 ? 'left' : 'right' }
      }
    }
  }
  return best
}

export const wallPaintDemoPlugin = definePlugin({
  name: 'wall-paint-demo',
  dependencies: ['structure', 'controls'],
  build() {},
  ready(app) {
    const world = app.world
    const canvas = document.getElementById('viewport') as HTMLCanvasElement
    world.resource(AmbientLight).brightness = 1400
    world.spawn(
      [DirectionalLight, { illuminance: 9000, shadows: true, color: [1, 0.95, 0.88, 1] }],
      [Transform, { rotation: lookAt([-6, 14, 9], [0, 0, 0]) }],
    )
    const camera = world.spawn(
      [Camera3d, { fovY: 40, clearColor: [0.0145, 0.0235, 0.04, 1] }],
      [Exposure, { ev100: 11.7 }],
      Transform,
      orbitFrom([8, 9, 10], [0, 0.6, 0], { leftDrag: 'none' }),
    )
    const plaster = material(world, 'plaster', [0.72, 0.7, 0.66])
    const paints: Paint[] = [
      { name: 'none', ref: null },
      { name: 'sage', ref: material(world, 'sage', [0.33, 0.45, 0.34]) },
      { name: 'terracotta', ref: material(world, 'terracotta', [0.62, 0.26, 0.15]) },
      { name: 'ink', ref: material(world, 'ink', [0.08, 0.11, 0.2]) },
      { name: 'butter', ref: material(world, 'butter', [0.85, 0.72, 0.38]) },
    ]
    let paint = 1
    // A room: three straight walls and a curved one bowing out to the west.
    const corners: [number, number][] = [
      [-4, -3],
      [4, -3],
      [4, 3],
      [-4, 3],
    ]
    const walls: WallInfo[] = corners.map((a, i) => {
      const b = corners[(i + 1) % 4]!
      const curved = i === 3
      const value = {
        a,
        b,
        height: 2.6,
        thickness: 0.2,
        material: plaster,
        shape: curved ? ('arc' as const) : ('straight' as const),
        // The last wall runs toward −z at x = −4: a negative bow bulges right of it, out of the room.
        bow: curved ? -1.2 : 0,
      }
      return { entity: world.spawn([Wall, value]), line: sampleWall(value) }
    })
    world.spawn([
      Opening,
      {
        wall: walls[0]!.entity,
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
      { wall: walls[1]!.entity, kind: 'door', offset: 2.5, width: 1, height: 2.1 },
    ])
    world.spawn([Floor, { points: corners, thickness: 0.1 }])
    let last = '-'
    // pick takes the target's pixels; pointers give CSS pixels.
    const pickAt = (x: number, y: number) => {
      const k = canvas.width / Math.max(1, canvas.clientWidth)
      return pick(world, camera, x * k, y * k)
    }
    canvas.addEventListener('pointerdown', async (e) => {
      if (e.button !== 0) return
      const r = canvas.getBoundingClientRect()
      const hit = await pickAt(e.clientX - r.left, e.clientY - r.top)
      if (!hit) return
      const f = faceAt(walls, hit.position[0], hit.position[2])
      if (!f) return
      const ref = paints[paint]!.ref
      world.set(
        f.wall.entity,
        Wall,
        f.side === 'left' ? { leftMaterial: ref } : { rightMaterial: ref },
      )
      last = `${paints[paint]!.name} on wall ${walls.indexOf(f.wall)}, ${f.side} face`
    })
    window.addEventListener('keydown', (e) => {
      const k = Number(e.key)
      if (Number.isInteger(k) && k >= 0 && k < paints.length) paint = k
    })
    hudExtras.push(() => [
      `paint ${paint}: ${paints[paint]!.name} · last ${last}`,
      'click: paint the face · 1-4: paints, 0: none · right drag: orbit',
    ])
    Object.assign(globalThis, {
      wallPaint: {
        walls: walls.map((w) => w.entity),
        paints,
        setPaint: (k: number) => {
          paint = k
        },
        last: () => last,
        /** What a click at CSS (x, y) would paint. */
        probe: async (x: number, y: number) => {
          const hit = await pickAt(x, y)
          const f = hit && faceAt(walls, hit.position[0], hit.position[2])
          return { position: hit?.position, wall: f ? walls.indexOf(f.wall) : -1, side: f?.side }
        },
      },
    })
  },
})
