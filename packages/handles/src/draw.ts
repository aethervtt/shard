import {
  type AssetRef,
  defineResource,
  defineSystem,
  type Entity,
  t,
  type World,
} from '@aethervtt/shard-core'
import { Mesh } from '@aethervtt/shard-mesh'
import {
  Cameras,
  defineMaterial,
  MaterialAsset,
  Materials,
  Mesh3d,
  Meshes,
  MeshMaterial,
  NotShadowCaster,
  Outline,
  RenderLayers,
  Visibility,
} from '@aethervtt/shard-render'
import { Time } from '@aethervtt/shard-runtime'
import { Transform } from '@aethervtt/shard-transform'
import {
  type Handle,
  HandleLayout,
  type HandleState,
  HandleView,
  layoutHandle,
  RING_WIDTH,
} from './math'
import { ringMesh, ringRatio, ringStep, shapeMesh } from './meshes'
import type { HandleShape } from './shapes'

// Drawing handles (0140): each one a pooled entity with a shared shape mesh, a material per colour
// and state, and an Outline that rims it and fills it faintly where something hides it. An app
// calls `Handles.draw` every frame it wants them; `handles/sync` lays them out against the camera
// (the same layout hit testing uses) before transforms propagate, and hides what wasn't drawn.

export const HandleSurface = defineMaterial('handles/HandleSurface', {
  extends: 'none',
  // Handles sit over what they change: picks reach the object under them.
  pickable: false,
  fields: {
    color: t.color({ default: [1, 1, 1, 1], description: 'Linear colour.' }),
    rim: t.f32({ default: 0.55, min: 0, max: 1, description: 'White fresnel rim strength.' }),
    glow: t.f32({ default: 0, min: 0, description: 'Extra brightness: hover and drag.' }),
  },
  shader: 'handles::surface',
  plugin: "handlesPlugin from '@aethervtt/shard-handles'",
  description:
    'Handles (0140): a fixed key light and a white rim, display-referred so exposure does not change them.',
})

export const HANDLE_SHADERS: Record<string, string> = {
  'handles::surface': `
import shard::pbr::types::VertexOutput;
import shard::view::view;
import material::handle_surface::HandleSurface;

override fn shade(in: VertexOutput) -> vec4f {
  let n = normalize(in.world_normal);
  let v = normalize(view.cameraPosition - in.world_position);
  let l = normalize(vec3f(-0.35, 0.85, 0.4));
  let key = 0.58 + 0.42 * max(dot(n, l), 0.0);
  let sky = 0.88 + 0.12 * n.y;
  let fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.6);
  var c = HandleSurface.color.rgb * key * sky * (1.0 + HandleSurface.glow);
  c = mix(c, vec3f(1.0), clamp(fres * HandleSurface.rim, 0.0, 1.0));
  // Display-referred, like the grid: the scene's exposure doesn't dim it.
  return vec4f(c / view.exposure, 1.0);
}`,
}

/** Outline priority handles draw at: above selection and hover outlines. */
export const HANDLE_OUTLINE_PRIORITY = 100
/** How opaque a hidden handle's fill is. */
export const HANDLE_HIDDEN_FILL = 0.3
/** Growth on hover and while dragged. */
export const HOVER_SCALE = 1.16
export const ACTIVE_SCALE = 1.12
/** Seconds a new handle takes to pop in. */
export const POP_IN = 0.28

const DEFAULT_RIM: readonly number[] = [1, 1, 1, 0.9]
const RIM_WIDTH = 1.6

export interface DrawOptions {
  /** Keeps several sets apart (one per view); default 'default'. */
  key?: string
  /** RenderLayers mask: only cameras with these layers draw the set. Unset: every camera. */
  layers?: number
  /** Outline priority (default HANDLE_OUTLINE_PRIORITY). */
  priority?: number
}

interface Slot {
  entity: Entity
  mesh: string
  material: string
  /** The Outline last set, as a key. */
  rim: string
  layers: number
  visible: boolean
}

interface Anim {
  born: number
  scale: number
  seen: number
}

interface HandleSet {
  camera: Entity
  list: readonly Handle[] | undefined
  layers: number | undefined
  priority: number
  slots: Slot[]
  shown: number
  anims: Map<string, Anim>
}

/** Handle sets drawn this frame. Write with `draw`; `handles/sync` shows them. */
export class HandleStore {
  readonly sets = new Map<string, HandleSet>()

  /**
   * Shows `list` this frame, sized for `camera`. Call it each frame (in Update) the handles should
   * show: a set that isn't drawn is hidden. The list is read in PostUpdate; keep it unchanged
   * until then.
   */
  draw(camera: Entity, list: readonly Handle[], options?: DrawOptions): void {
    const key = options?.key ?? 'default'
    let set = this.sets.get(key)
    if (!set) {
      set = {
        camera,
        list: undefined,
        layers: undefined,
        priority: HANDLE_OUTLINE_PRIORITY,
        slots: [],
        shown: 0,
        anims: new Map(),
      }
      this.sets.set(key, set)
    }
    set.camera = camera
    set.list = list
    set.layers = options?.layers
    set.priority = options?.priority ?? HANDLE_OUTLINE_PRIORITY
  }
}

export const Handles = defineResource<HandleStore>('handles/Handles', {
  description: 'On-object handles drawn this frame (0140): Handles.draw(camera, list).',
  init: () => new HandleStore(),
})

/** Fills `out` with a camera's last extracted view, in CSS pixels; undefined before it renders. */
export function cameraHandleView(
  world: World,
  camera: Entity,
  out: HandleView = new HandleView(),
): HandleView | undefined {
  const cam = world.tryResource(Cameras)?.get(camera)
  if (!cam || !(cam.viewport[2]! > 0) || !(cam.viewport[3]! > 0)) return undefined
  const r = cam.pixelRatio || 1
  out.set(
    cam.viewProjNoJitter,
    cam.viewport[0]! / r,
    cam.viewport[1]! / r,
    cam.viewport[2]! / r,
    cam.viewport[3]! / r,
  )
  return out.valid ? out : undefined
}

/** A rotation whose +x is `x` and +y is `y` (unit, perpendicular), as a quaternion, into `out`. */
export function basisQuat(x: ArrayLike<number>, y: ArrayLike<number>, out: number[]): number[] {
  const m00 = x[0]!
  const m10 = x[1]!
  const m20 = x[2]!
  const m01 = y[0]!
  const m11 = y[1]!
  const m21 = y[2]!
  const m02 = x[1]! * y[2]! - x[2]! * y[1]!
  const m12 = x[2]! * y[0]! - x[0]! * y[2]!
  const m22 = x[0]! * y[1]! - x[1]! * y[0]!
  const tr = m00 + m11 + m22
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    out[0] = (m21 - m12) / s
    out[1] = (m02 - m20) / s
    out[2] = (m10 - m01) / s
    out[3] = 0.25 * s
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2
    out[0] = 0.25 * s
    out[1] = (m01 + m10) / s
    out[2] = (m02 + m20) / s
    out[3] = (m21 - m12) / s
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2
    out[0] = (m01 + m10) / s
    out[1] = 0.25 * s
    out[2] = (m12 + m21) / s
    out[3] = (m02 - m20) / s
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2
    out[0] = (m02 + m20) / s
    out[1] = (m12 + m21) / s
    out[2] = 0.25 * s
    out[3] = (m10 - m01) / s
  }
  return out
}

/** Back-out: 0, past 1, then 1. */
function popCurve(t: number): number {
  const c = 2.2
  const u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}

/** What a disabled handle wears: its colour mostly greyed and darker. */
function disabledColor(c: ArrayLike<number>, out: number[]): number[] {
  const g = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
  for (let k = 0; k < 3; k++) out[k] = (c[k]! * 0.25 + g * 0.75) * 0.7
  return out
}

const q3 = (v: number) => Math.round(v * 1000)

/** Shared meshes and materials, per world. */
interface HandleAssets {
  meshes: Map<string, AssetRef<'Mesh'>>
  materials: Map<string, AssetRef<'Material'>>
}

function meshFor(
  world: World,
  assets: HandleAssets,
  key: string,
  shape: HandleShape,
  step: number,
) {
  let ref = assets.meshes.get(key)
  if (!ref) {
    const data = shape === 'ring' ? ringMesh(ringRatio(step)) : shapeMesh(shape)
    ref = world.resource(Meshes).add(Mesh.create(data), `handles:${key}`) as AssetRef<'Mesh'>
    assets.meshes.set(key, ref)
  }
  return ref
}

const grey: number[] = [0, 0, 0]

function materialFor(
  world: World,
  assets: HandleAssets,
  key: string,
  color: ArrayLike<number>,
  state: HandleState,
): AssetRef<'Material'> {
  let ref = assets.materials.get(key)
  if (!ref) {
    const c = state === 'disabled' ? disabledColor(color, grey) : color
    ref = world.resource(Materials).add(
      new MaterialAsset(
        {
          color: [c[0]!, c[1]!, c[2]!, 1],
          rim: state === 'idle' || state === 'disabled' ? 0.55 : 0.8,
          glow: state === 'active' ? 0.35 : state === 'hover' ? 0.15 : 0,
        },
        HandleSurface,
      ),
      `handles:${key}`,
    ) as AssetRef<'Material'>
    assets.materials.set(key, ref)
  }
  return ref
}

const layout = new HandleLayout()
const view = new HandleView()
const rotation: number[] = [0, 0, 0, 1]
const fillColor: number[] = [0, 0, 0, 0]

/** Lays out and shows each set drawn this frame; hides the rest (PostUpdate, before transforms). */
export const syncHandles = defineSystem({
  name: 'handles/sync',
  description: 'Shows the handles drawn this frame (0140): pooled entities laid out per camera.',
  setup: () => ({ assets: { meshes: new Map(), materials: new Map() } as HandleAssets, frame: 0 }),
  run: (state, world) => {
    const store = world.resource(Handles)
    if (store.sets.size === 0) return
    const time = world.tryResource(Time)
    const now = time?.elapsed ?? 0
    const dt = Math.min(0.1, time?.delta ?? 1 / 60)
    const frame = ++state.frame
    for (const set of store.sets.values()) {
      const list = set.list
      set.list = undefined
      let shown = 0
      if (list && cameraHandleView(world, set.camera, view)) {
        for (let i = 0; i < list.length; i++) {
          const h = list[i]!
          if (!layoutHandle(h, view, layout)) continue
          const slot = slotOf(world, set, shown++)
          const st = h.state ?? 'idle'
          // Mesh: a ring's by its tube's share of its radius, so the tube stays `width` px.
          let meshKey: string = h.shape
          let step = 0
          if (h.shape === 'ring') {
            step = ringStep(((h.width ?? RING_WIDTH) * layout.perPixel) / layout.scale)
            meshKey = `ring/${step}`
          }
          if (slot.mesh !== meshKey) {
            world.set(slot.entity, Mesh3d, {
              mesh: meshFor(world, state.assets, meshKey, h.shape, step),
            })
            slot.mesh = meshKey
          }
          const c = h.color
          const matKey = `${q3(c[0]!)},${q3(c[1]!)},${q3(c[2]!)}/${st}`
          if (slot.material !== matKey) {
            world.set(slot.entity, MeshMaterial, {
              material: materialFor(world, state.assets, matKey, c, st),
            })
            slot.material = matKey
          }
          syncRim(world, set, slot, h, st)
          const layers = set.layers ?? -1
          if (slot.layers !== layers) {
            if (set.layers === undefined) world.remove(slot.entity, RenderLayers)
            else if (world.has(slot.entity, RenderLayers))
              world.set(slot.entity, RenderLayers, { mask: set.layers })
            else world.add(slot.entity, RenderLayers, { mask: set.layers })
            slot.layers = layers
          }
          // Pop in, then ease toward the state's size.
          let anim = set.anims.get(h.id)
          if (!anim) {
            anim = { born: now, scale: 1, seen: frame }
            set.anims.set(h.id, anim)
          }
          anim.seen = frame
          const age = now - anim.born
          const pop = age >= POP_IN ? 1 : popCurve(Math.max(0, age) / POP_IN)
          const want = st === 'active' ? ACTIVE_SCALE : st === 'hover' ? HOVER_SCALE : 1
          anim.scale += (want - anim.scale) * Math.min(1, dt * 14)
          const s = layout.scale * pop * anim.scale
          basisQuat(layout.x, layout.y, rotation)
          world.set(slot.entity, Transform, {
            translation: [layout.origin[0]!, layout.origin[1]!, layout.origin[2]!],
            rotation: [rotation[0]!, rotation[1]!, rotation[2]!, rotation[3]!],
            scale: [s, s, s],
          })
          if (!slot.visible) {
            world.set(slot.entity, Visibility, { mode: 'inherit' })
            slot.visible = true
          }
        }
      }
      for (let i = shown; i < set.shown; i++) {
        const slot = set.slots[i]!
        if (slot.visible) {
          world.set(slot.entity, Visibility, { mode: 'hidden' })
          slot.visible = false
        }
      }
      set.shown = shown
      for (const [id, anim] of set.anims) if (anim.seen !== frame) set.anims.delete(id)
    }
  },
})

function slotOf(world: World, set: HandleSet, i: number): Slot {
  let slot = set.slots[i]
  if (slot) return slot
  const entity = world.spawn(
    Mesh3d,
    MeshMaterial,
    [Visibility, { mode: 'hidden' }],
    NotShadowCaster,
    Transform,
  )
  slot = { entity, mesh: '', material: '', rim: '', layers: -2, visible: false }
  set.slots[i] = slot
  return slot
}

const NO_RIM: readonly number[] = [0, 0, 0, 0]

/**
 * The slot's Outline: the rim (none when `rim` is null), and the handle's colour faint where
 * something hides it.
 */
function syncRim(world: World, set: HandleSet, slot: Slot, h: Handle, st: HandleState): void {
  const rim = h.rim === undefined ? DEFAULT_RIM : (h.rim ?? NO_RIM)
  const c = st === 'disabled' ? disabledColor(h.color, grey) : h.color
  const key = `${q3(rim[0]!)},${q3(rim[1]!)},${q3(rim[2]!)},${q3(rim[3] ?? 1)}|${q3(c[0]!)},${q3(c[1]!)},${q3(c[2]!)}|${set.priority}`
  if (slot.rim === key) return
  fillColor[0] = c[0]!
  fillColor[1] = c[1]!
  fillColor[2] = c[2]!
  fillColor[3] = HANDLE_HIDDEN_FILL
  const value = {
    color: [rim[0]!, rim[1]!, rim[2]!, rim[3] ?? 1] as [number, number, number, number],
    width: h.rim === null ? 0 : RIM_WIDTH,
    occluded: 'dim' as const,
    fill: [fillColor[0]!, fillColor[1]!, fillColor[2]!, fillColor[3]!] as [
      number,
      number,
      number,
      number,
    ],
    priority: set.priority,
  }
  if (world.has(slot.entity, Outline)) world.set(slot.entity, Outline, value)
  else world.add(slot.entity, Outline, value)
  slot.rim = key
}
