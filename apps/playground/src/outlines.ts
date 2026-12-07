import { defineSystem, type Entity, Update, type World } from '@aethervtt/shard-core'
import {
  AmbientLight,
  Camera3d,
  DirectionalLight,
  Exposure,
  Outline,
  screenToRay,
} from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import { Floor, Opening, Wall } from '@aethervtt/shard-structure'
import { lookAt, Transform } from '@aethervtt/shard-transform'
import { orbitFrom } from './camera'
import { hudExtras } from './hud'

// Part outlines (0141): a room compiled into shared chunk meshes, where hovering outlines one wall,
// door, window or floor and a click selects it. The Outline goes on the Wall, Opening or Floor
// entity; structure draws it round that part alone. The pick here is the demo's own: rays against
// the walls' boxes, the openings' rectangles and the floor's plane.

const HOVER = { color: [0.3, 0.95, 0.85, 0.75], width: 1.5, occluded: 'dim', priority: 0 } as const
const SELECT = { color: [0.04, 0.69, 0.58, 1], width: 2.5, occluded: 'dim', priority: 1 } as const

interface WallInfo {
  entity: Entity
  a: [number, number]
  b: [number, number]
  height: number
  thickness: number
}

interface OpeningInfo {
  entity: Entity
  wall: WallInfo
  offset: number
  width: number
  sill: number
  height: number
}

interface Demo {
  world: World
  camera: Entity
  walls: WallInfo[]
  openings: OpeningInfo[]
  floor: Entity
  hover: Entity | undefined
  selected: Entity | undefined
  shown: Map<Entity, 'hover' | 'select'>
}

const o = [0, 0, 0]
const d = [0, 0, 0]

/** The part under CSS pixel (x, y): the nearest wall (or the opening on it), else the floor. */
function pick(demo: Demo, x: number, y: number): Entity | undefined {
  screenToRay(demo.world, demo.camera, x, y, o, d)
  let best: Entity | undefined
  let bestT = Infinity
  for (const w of demo.walls) {
    const dx = w.b[0] - w.a[0]
    const dz = w.b[1] - w.a[1]
    const len = Math.hypot(dx, dz)
    const ux = dx / len
    const uz = dz / len
    // The ray in the wall's frame: u along it, v across it, y up.
    const ou = (o[0]! - w.a[0]) * ux + (o[2]! - w.a[1]) * uz
    const ov = -(o[0]! - w.a[0]) * uz + (o[2]! - w.a[1]) * ux
    const du = d[0]! * ux + d[2]! * uz
    const dv = -d[0]! * uz + d[2]! * ux
    let t0 = 0
    let t1 = Infinity
    for (const [p, q, lo, hi] of [
      [ou, du, 0, len],
      [ov, dv, -w.thickness / 2, w.thickness / 2],
      [o[1]!, d[1]!, 0, w.height],
    ] as const) {
      if (Math.abs(q) < 1e-9) {
        if (p < lo || p > hi) t0 = Infinity
        continue
      }
      const a = (lo - p) / q
      const b = (hi - p) / q
      t0 = Math.max(t0, Math.min(a, b))
      t1 = Math.min(t1, Math.max(a, b))
    }
    if (t0 > t1 || t0 >= bestT) continue
    bestT = t0
    best = w.entity
    const u = ou + du * t0
    const h = o[1]! + d[1]! * t0
    for (const op of demo.openings)
      if (
        op.wall === w &&
        u >= op.offset &&
        u <= op.offset + op.width &&
        h >= op.sill &&
        h <= op.sill + op.height
      )
        best = op.entity
  }
  if (best !== undefined) return best
  if (d[1]! < -1e-6) {
    const t = (0 - o[1]!) / d[1]!
    const px = o[0]! + d[0]! * t
    const pz = o[2]! + d[2]! * t
    if (px > -4 && px < 4 && pz > -3 && pz < 3) return demo.floor
  }
  return undefined
}

/** Outlines: the selection, then the hover over anything else. */
function sync(demo: Demo): void {
  const want = new Map<Entity, 'hover' | 'select'>()
  if (demo.selected !== undefined) want.set(demo.selected, 'select')
  if (demo.hover !== undefined && !want.has(demo.hover)) want.set(demo.hover, 'hover')
  const w = demo.world
  for (const [e] of demo.shown) if (!want.has(e)) w.remove(e, Outline)
  for (const [e, kind] of want) {
    if (demo.shown.get(e) === kind) continue
    const v = kind === 'select' ? SELECT : HOVER
    const value = { ...v, color: [...v.color] as [number, number, number, number] }
    if (w.has(e, Outline)) w.set(e, Outline, value)
    else w.add(e, Outline, value)
  }
  demo.shown = want
}

let demo: Demo | undefined

export const outlinesDemoPlugin = definePlugin({
  name: 'outlines-demo',
  dependencies: ['structure', 'controls'],
  build(app) {
    app.addSystems(
      Update,
      defineSystem({ name: 'outlines-demo/sync', run: () => demo && sync(demo) }),
    )
  },
  ready(app) {
    const world = app.world
    const canvas = document.getElementById('viewport') as HTMLCanvasElement
    world.resource(AmbientLight).brightness = 900
    world.spawn(
      [DirectionalLight, { illuminance: 9000, shadows: true, color: [1, 0.95, 0.88, 1] }],
      [Transform, { rotation: lookAt([-6, 14, 9], [0, 0, 0]) }],
    )
    const camera = world.spawn(
      [Camera3d, { fovY: 40, clearColor: [0.0145, 0.0235, 0.04, 1] }],
      [Exposure, { ev100: 11.7 }],
      Transform,
      orbitFrom([7, 9, 11], [0, 0.8, 0], { leftDrag: 'none' }),
    )
    const corners: [number, number][] = [
      [-4, -3],
      [4, -3],
      [4, 3],
      [-4, 3],
    ]
    const walls: WallInfo[] = corners.map((a, i) => {
      const b = corners[(i + 1) % 4]!
      const info = { a, b, height: 2.6, thickness: 0.2 }
      return { ...info, entity: world.spawn([Wall, info]) }
    })
    const openings: OpeningInfo[] = []
    const add = (
      wall: WallInfo,
      kind: 'door' | 'window',
      offset: number,
      width: number,
      sill: number,
      height: number,
    ) => {
      const entity = world.spawn([
        Opening,
        { wall: wall.entity, kind, offset, width, height, sill },
      ])
      openings.push({ entity, wall, offset, width, sill, height })
    }
    add(walls[0]!, 'window', 1.5, 1.4, 0.9, 1.1)
    add(walls[0]!, 'door', 5, 1, 0, 2.1)
    add(walls[1]!, 'window', 2.2, 1.6, 0.9, 1.1)
    const floor = world.spawn([Floor, { points: corners, thickness: 0.1 }])
    const d: Demo = {
      world,
      camera,
      walls,
      openings,
      floor,
      hover: undefined,
      selected: undefined,
      shown: new Map(),
    }
    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top] as const
    }
    canvas.addEventListener('pointermove', (e) => {
      d.hover = pick(d, ...pos(e))
    })
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0) d.selected = pick(d, ...pos(e))
    })
    demo = d
    const name = (e: Entity | undefined) =>
      e === undefined
        ? '-'
        : e === floor
          ? 'floor'
          : walls.some((w) => w.entity === e)
            ? `wall ${walls.findIndex((w) => w.entity === e)}`
            : `opening ${openings.findIndex((q) => q.entity === e)}`
    hudExtras.push(() => [
      `hover ${name(d.hover)} · selected ${name(d.selected)}`,
      'move: hover outline · click: select · right drag: orbit',
    ])
    Object.assign(globalThis, {
      outlinesDemo: {
        walls: walls.map((w) => w.entity),
        openings: openings.map((q) => q.entity),
        floor,
        select: (e: Entity | undefined) => {
          d.selected = e
        },
        hover: (e: Entity | undefined) => {
          d.hover = e
        },
        pick: (x: number, y: number) => pick(d, x, y),
      },
    })
  },
})
