import { MapControls } from '@aethervtt/shard-controls'
import { type AssetRef, defineSystem, type Entity, Update, type World } from '@aethervtt/shard-core'
import {
  cameraHandleView,
  dragHandle,
  type Handle,
  HandleDrag,
  Handles,
  HandleView,
  hitHandles,
} from '@aethervtt/shard-handles'
import { box, plane } from '@aethervtt/shard-mesh'
import {
  AmbientLight,
  Camera3d,
  DirectionalLight,
  Exposure,
  MaterialAsset,
  Materials,
  Mesh3d,
  Meshes,
  MeshMaterial,
  worldToScreen,
} from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import { lookAt, Transform } from '@aethervtt/shard-transform'
import { orbitFrom } from './camera'
import { hudExtras } from './hud'

// Handles (0140): a wall, a window on it and a crate, changed only through engine-drawn handles.
// Face arrows push the wall, a vertical arrow raises its top and another its bottom, a double arrow
// slides the window, a cross moves the crate, a ring turns it and a round button scales it. Left
// drag uses handles; right drag orbits. V switches to a top-down view (no vertical arrows there),
// L locks the crate (its handles disabled). The height chip is DOM, placed with worldToScreen.

type Vec3 = [number, number, number]

const ACCENT: Vec3 = [0.04, 0.69, 0.58]
const AMBER: Vec3 = [0.85, 0.55, 0.05]
const UP: Vec3 = [0, 1, 0]

interface Model {
  wallZ: number
  wallBottom: number
  wallTop: number
  windowX: number
  crate: { x: number; z: number; yaw: number; size: number }
  locked: boolean
}

interface Demo {
  world: World
  model: Model
  cam3d: Entity
  cam2d: Entity
  flat: boolean
  wall: Entity
  window: Entity
  crate: Entity
  list: Handle[]
  hover: string | undefined
  drag:
    | { handle: Handle; x: number; y: number; start: Model; apply: (d: HandleDrag) => void }
    | undefined
  view: HandleView
  chip: HTMLDivElement
}

const WALL_LENGTH = 5
const WALL_THICK = 0.2

function camera(d: Demo): Entity {
  return d.flat ? d.cam2d : d.cam3d
}

/** The handles for the model as it is, in this view. */
function buildHandles(d: Demo): Handle[] {
  const m = d.model
  const out: Handle[] = []
  const state = (id: string): Handle['state'] =>
    d.drag?.handle.id === id ? 'active' : d.hover === id && !d.drag ? 'hover' : 'idle'
  // Face arrows: flat on the floor either side of the wall, pointing away from it.
  for (const side of [1, -1]) {
    const id = `wall-face${side > 0 ? '+' : '-'}`
    out.push({
      id,
      shape: 'arrow',
      position: [0, m.wallBottom + 0.05, m.wallZ + side * (WALL_THICK / 2 + 0.2)],
      direction: [0, 0, side],
      normal: UP,
      size: 60,
      clamp: [0.4, 1.4],
      color: ACCENT,
      state: state(id),
    })
  }
  if (!d.flat) {
    out.push({
      id: 'wall-top',
      shape: 'arrow',
      position: [-1.2, m.wallTop + 0.08, m.wallZ],
      direction: UP,
      size: 60,
      clamp: [0.4, 1.3],
      color: ACCENT,
      state: state('wall-top'),
    })
    out.push({
      id: 'wall-bottom',
      shape: 'arrow',
      position: [-1.9, m.wallBottom + 0.5, m.wallZ + WALL_THICK / 2 + 0.06],
      direction: [0, -1, 0],
      normal: [0, 0, 1],
      size: 40,
      clamp: [0.3, 0.8],
      color: ACCENT,
      state: state('wall-bottom'),
    })
    out.push({
      id: 'window-slide',
      shape: 'double',
      position: [m.windowX, m.wallBottom + 0.9, m.wallZ + WALL_THICK / 2 + 0.08],
      direction: [1, 0, 0],
      normal: [0, 0, 1],
      size: 70,
      clamp: [0.4, 1.3],
      color: ACCENT,
      state: state('window-slide'),
    })
  } else {
    out.push({
      id: 'window-slide',
      shape: 'double',
      position: [m.windowX, m.wallTop + 0.05, m.wallZ],
      direction: [1, 0, 0],
      normal: UP,
      size: 70,
      clamp: [0.4, 1.3],
      color: ACCENT,
      state: state('window-slide'),
    })
  }
  const c = m.crate
  const lock = (id: string): Handle['state'] => (m.locked ? 'disabled' : state(id))
  out.push({
    id: 'crate-turn',
    shape: 'ring',
    position: [c.x, 0.03, c.z],
    direction: [Math.cos(c.yaw), 0, -Math.sin(c.yaw)],
    normal: UP,
    size: 0,
    worldSize: c.size * Math.SQRT2 + 0.6,
    width: 6,
    color: ACCENT,
    state: lock('crate-turn'),
  })
  out.push({
    id: 'crate-move',
    shape: 'cross',
    position: [c.x, c.size + 0.25, c.z],
    direction: [1, 0, 0],
    normal: UP,
    size: 90,
    clamp: [0.6, 2],
    color: ACCENT,
    state: lock('crate-move'),
  })
  const r = (c.size * Math.SQRT2) / 2 + 0.35
  out.push({
    id: 'crate-scale',
    shape: 'button',
    position: [c.x + r * Math.SQRT1_2, 0.06, c.z + r * Math.SQRT1_2],
    direction: [1, 0, 0],
    normal: UP,
    size: 36,
    clamp: [0.25, 0.7],
    color: AMBER,
    state: lock('crate-scale'),
  })
  return out
}

function begin(d: Demo, h: Handle, x: number, y: number): void {
  const start = structuredClone(d.model)
  const m = d.model
  const apply = (g: HandleDrag) => {
    switch (h.id) {
      case 'wall-face+':
      case 'wall-face-':
        m.wallZ = start.wallZ + g.offset[2]!
        break
      case 'wall-top':
        m.wallTop = Math.max(m.wallBottom + 0.3, Math.min(5, start.wallTop + g.along))
        break
      case 'wall-bottom':
        // The arrow points down: dragging up (a negative along) raises the bottom.
        m.wallBottom = Math.max(0, Math.min(m.wallTop - 0.3, start.wallBottom - g.along))
        break
      case 'window-slide': {
        const half = WALL_LENGTH / 2 - 0.6
        m.windowX = Math.max(-half, Math.min(half, start.windowX + g.along))
        break
      }
      case 'crate-move':
        m.crate.x = start.crate.x + g.offset[0]!
        m.crate.z = start.crate.z + g.offset[2]!
        break
      case 'crate-turn': {
        // 15° steps.
        const step = Math.PI / 12
        m.crate.yaw = start.crate.yaw + Math.round(g.angle / step) * step
        break
      }
      case 'crate-scale':
        m.crate.size = Math.max(0.4, Math.min(3, start.crate.size + g.along))
        break
    }
  }
  d.drag = { handle: h, x, y, start, apply }
}

function sync(d: Demo): void {
  const w = d.world
  const m = d.model
  const height = m.wallTop - m.wallBottom
  w.set(d.wall, Transform, {
    translation: [0, m.wallBottom + height / 2, m.wallZ],
    scale: [WALL_LENGTH, height, WALL_THICK],
  })
  const winH = Math.min(1, height * 0.6)
  w.set(d.window, Transform, {
    translation: [m.windowX, m.wallBottom + height / 2, m.wallZ],
    scale: [0.9, winH, WALL_THICK + 0.04],
  })
  const c = m.crate
  w.set(d.crate, Transform, {
    translation: [c.x, c.size / 2, c.z],
    rotation: [0, Math.sin(c.yaw / 2), 0, Math.cos(c.yaw / 2)],
    scale: [c.size, c.size, c.size],
  })
}

/** The wall's height in a DOM chip over its top while its top or bottom is dragged. */
function placeChip(d: Demo): void {
  const id = d.drag?.handle.id
  const m = d.model
  const out = [0, 0]
  if (
    (id === 'wall-top' || id === 'wall-bottom') &&
    worldToScreen(d.world, camera(d), [0, m.wallTop + 0.35, m.wallZ], out)
  ) {
    d.chip.textContent = `${(m.wallTop - m.wallBottom).toFixed(2)} m · from ${m.wallBottom.toFixed(2)} m`
    d.chip.style.transform = `translate(${out[0]! - d.chip.offsetWidth / 2}px, ${out[1]! - 16}px)`
    d.chip.style.display = 'block'
  } else d.chip.style.display = 'none'
}

let demo: Demo | undefined

const frame = defineSystem({
  name: 'handles-demo/frame',
  run: (_, world) => {
    if (!demo) return
    demo.list = buildHandles(demo)
    world.resource(Handles).draw(camera(demo), demo.list)
    placeChip(demo)
  },
})

function wire(d: Demo, canvas: HTMLCanvasElement): void {
  const pos = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const [x, y] = pos(e)
    const view = cameraHandleView(d.world, camera(d), d.view)
    if (!view) return
    const hit = hitHandles(buildHandles(d), view, x, y)
    if (!hit) return
    const h = buildHandles(d)[hit.index]!
    begin(d, h, x, y)
    canvas.setPointerCapture(e.pointerId)
    e.preventDefault()
  })
  const g = new HandleDrag()
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e)
    const view = cameraHandleView(d.world, camera(d), d.view)
    if (!view) return
    if (d.drag) {
      if (dragHandle(d.drag.handle, view, d.drag.x, d.drag.y, x, y, g)) {
        d.drag.apply(g)
        sync(d)
      }
      return
    }
    d.hover = hitHandles(buildHandles(d), view, x, y)?.id
    canvas.style.cursor = d.hover ? 'grab' : ''
  })
  const end = () => {
    d.drag = undefined
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'v' || e.key === 'V') {
      d.flat = !d.flat
      d.world.set(d.cam3d, Camera3d, { active: !d.flat })
      d.world.set(d.cam2d, Camera3d, { active: d.flat })
    } else if (e.key === 'l' || e.key === 'L') d.model.locked = !d.model.locked
  })
}

function material(world: World, name: string, value: Record<string, unknown>) {
  return world
    .resource(Materials)
    .add(new MaterialAsset(value), `handles-demo:${name}`) as AssetRef<'Material'>
}

export const handlesDemoPlugin = definePlugin({
  name: 'handles-demo',
  dependencies: ['handles', 'controls'],
  build(app) {
    app.addSystems(Update, frame)
  },
  ready(app) {
    const world = app.world
    const canvas = document.getElementById('viewport') as HTMLCanvasElement
    world.resource(AmbientLight).brightness = 900
    world.spawn(
      [DirectionalLight, { illuminance: 9000, shadows: true, color: [1, 0.95, 0.88, 1] }],
      [Transform, { rotation: lookAt([-6, 14, 9], [0, 0, 0]) }],
    )
    const meshes = world.resource(Meshes)
    const unit = meshes.add(box({ x: 1, y: 1, z: 1 }), 'handles-demo:box')
    world.spawn(
      [Mesh3d, { mesh: meshes.add(plane({ size: 30 }), 'handles-demo:ground') }],
      [MeshMaterial, { material: material(world, 'ground', { baseColor: [0.16, 0.2, 0.17, 1] }) }],
      Transform,
    )
    const wall = world.spawn(
      [Mesh3d, { mesh: unit }],
      [MeshMaterial, { material: material(world, 'wall', { baseColor: [0.75, 0.72, 0.66, 1] }) }],
      Transform,
    )
    const win = world.spawn(
      [Mesh3d, { mesh: unit }],
      [
        MeshMaterial,
        { material: material(world, 'window', { baseColor: [0.2, 0.32, 0.4, 1], roughness: 0.2 }) },
      ],
      Transform,
    )
    const crate = world.spawn(
      [Mesh3d, { mesh: unit }],
      [MeshMaterial, { material: material(world, 'crate', { baseColor: [0.55, 0.36, 0.2, 1] }) }],
      Transform,
    )
    const clearColor = [0.0145, 0.0235, 0.04, 1] as [number, number, number, number]
    const cam3d = world.spawn(
      [Camera3d, { fovY: 40, clearColor }],
      [Exposure, { ev100: 11.7 }],
      Transform,
      orbitFrom([5, 6, 9], [0, 0.8, 0.5], { leftDrag: 'none' }),
    )
    const cam2d = world.spawn(
      [
        Camera3d,
        { projection: 'orthographic', orthoHeight: 10, far: 200, active: false, clearColor },
      ],
      [Exposure, { ev100: 11.7 }],
      Transform,
      [
        MapControls,
        { target: [0, 0, 0.5], pitch: 90, elevation: 40, height: 10, leftDrag: 'none' },
      ],
    )
    const chip = document.createElement('div')
    chip.style.cssText =
      'position:fixed;left:0;top:0;display:none;pointer-events:none;padding:6px 11px;border-radius:999px;font:600 12px/1 system-ui,sans-serif;color:#e8edf2;background:rgba(10,16,24,0.9);box-shadow:0 0 0 1.5px #12b39a'
    document.body.append(chip)
    const r = canvas.getBoundingClientRect()
    chip.style.left = `${r.left}px`
    chip.style.top = `${r.top}px`
    const d: Demo = {
      world,
      model: {
        wallZ: -1,
        wallBottom: 0,
        wallTop: 2.6,
        windowX: 0.8,
        crate: { x: 2.4, z: 1.4, yaw: 0.3, size: 0.9 },
        locked: false,
      },
      cam3d,
      cam2d,
      flat: false,
      wall,
      window: win,
      crate,
      list: [],
      hover: undefined,
      drag: undefined,
      view: new HandleView(),
      chip,
    }
    sync(d)
    wire(d, canvas)
    demo = d
    hudExtras.push(() => [
      `handles: ${d.list.length}, hover ${d.hover ?? '-'}, drag ${d.drag?.handle.id ?? '-'}`,
      'left drag: handles · right drag: orbit · V: top-down · L: lock the crate',
    ])
    // For browser checks: the model, the handles, and where a world point lands on screen.
    Object.assign(globalThis, {
      handlesDemo: {
        model: d.model,
        handles: () => d.list,
        hover: () => d.hover,
        screen: (p: Vec3) => {
          const o = [0, 0]
          return worldToScreen(world, camera(d), p, o) ? o : undefined
        },
      },
    })
  },
})
