import {
  defineComponent,
  defineSystem,
  defineTag,
  type Entity,
  t,
  type World,
} from '@aethervtt/shard-core'
import { Camera3d, Cameras, Visibility } from '@aethervtt/shard-render'
import { Structure, type StructureState } from './compile'
import { Wall } from './components'
import { pointAt } from './curve'
import { type GraphEdge, wallFaces } from './faces'

// Walls up, cutaway or down (0143): a view setting on a camera, like a build mode's walls button.
// Cutaway drops the walls between the camera and the rooms to a low height and leaves the rest
// up: an outside wall whose room is behind it as seen from the camera, and inside walls on the
// camera's half of the building. Down drops every wall. Compile draws a cut wall shorter (with a
// top, and its openings cut at that height) and hides its door leaves and window panes; colliders,
// navigation and sight still use the real wall. Rooms come from the wall graph (wallFaces, 0138).

export const WALL_VIEW_MODES = ['up', 'cutaway', 'down'] as const
export type WallViewMode = (typeof WALL_VIEW_MODES)[number]

export const WallView = defineComponent(
  'structure/WallView',
  {
    mode: t.enum(WALL_VIEW_MODES, {
      description:
        'up: walls as built; cutaway: walls in front of the rooms (as seen from this camera) cut down; down: every wall cut down.',
    }),
    height: t.f32({
      default: 0.3,
      min: 0,
      unit: 'm',
      description: 'How tall a cut wall stands, above its elevation.',
    }),
    minHeight: t.f32({
      default: 1.2,
      min: 0,
      unit: 'm',
      description: 'Walls this tall or less are never cut: fences, half walls, railings.',
    }),
  },
  {
    description:
      'Walls up, cutaway or down for this camera (0143). Structure meshes are shared, so the first active camera with one decides for every view.',
    requires: [Camera3d],
  },
)

export const KeepWallUp = defineTag('structure/KeepWallUp', {
  description: 'A wall a WallView never cuts (0143): the one being edited.',
})

/** How much of the camera's direction an outside wall must face to be cut (cos ≈ 81°). */
const FACING = 0.15
/** How far toward the camera an inside wall stands from the building's middle to be cut, m. */
const INSIDE = 0.4

/** Per wall: the rooms it bounds and, bounding one, the side away from it. */
interface WallRooms {
  rooms: number
  /** +1: the outside is left of a → b (+n); −1: right. */
  outside: number
  group: Entity
}

/** What the view knows between frames. */
export class WallViewState {
  readonly rooms = new Map<Entity, WallRooms>()
  /** Middle of each group's rooms, x and z. */
  readonly middles = new Map<Entity, [number, number]>()
  edits = -1
  next = new Map<Entity, number>()
}

/**
 * Rooms of each group's wall graph, and each wall's place in them. Only walls that still have a
 * Wall: one despawned since the last compile is still in `state.walls` until compile runs.
 */
function findRooms(state: StructureState, view: WallViewState): void {
  const world = state.world
  view.rooms.clear()
  view.middles.clear()
  const byGroup = new Map<Entity, Entity[]>()
  for (const [e, rec] of state.walls) {
    if (!world.has(e, Wall)) continue
    let list = byGroup.get(rec.group)
    if (!list) {
      list = []
      byGroup.set(rec.group, list)
    }
    list.push(e)
  }
  for (const [group, walls] of byGroup) {
    const index = new Map<string, number>()
    const points: number[] = []
    const pointOf = (x: number, z: number) => {
      const key = `${Math.round(x * 1000)}|${Math.round(z * 1000)}`
      let i = index.get(key)
      if (i === undefined) {
        i = points.length >> 1
        index.set(key, i)
        points.push(x, z)
      }
      return i
    }
    const edges: GraphEdge[] = []
    for (const e of walls) {
      const v = world.get(e, Wall)
      edges.push({
        a: pointOf(v.a[0]!, v.a[1]!),
        b: pointOf(v.b[0]!, v.b[1]!),
        bow: v.shape === 'arc' ? v.bow : undefined,
      })
      view.rooms.set(e, { rooms: 0, outside: 0, group })
    }
    // The rooms' middle: their centroids weighted by area (arc samples would pull a mean).
    let mx = 0
    let mz = 0
    let n = 0
    for (const face of wallFaces(points, edges)) {
      for (const { edge, forward } of face.edges) {
        const r = view.rooms.get(walls[edge]!)!
        r.rooms++
        // A face keeps its inside on the left of its walk: walked a → b, the room is left.
        r.outside = forward ? -1 : 1
      }
      const o = face.outline
      const k = o.length >> 1
      let a2 = 0
      let cx = 0
      let cz = 0
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k
        const cross = o[i * 2]! * o[j * 2 + 1]! - o[j * 2]! * o[i * 2 + 1]!
        a2 += cross
        cx += (o[i * 2]! + o[j * 2]!) * cross
        cz += (o[i * 2 + 1]! + o[j * 2 + 1]!) * cross
      }
      if (Math.abs(a2) < 1e-12) continue
      mx += cx / 3
      mz += cz / 3
      n += a2
    }
    if (Math.abs(n) > 1e-12) view.middles.set(group, [mx / n, mz / n])
  }
}

const at = new Float64Array(4)

/** Whether `mode` cuts wall `e` for a camera at (cx, cz) (or looking along −(fx, fz) when far). */
function cuts(
  state: StructureState,
  view: WallViewState,
  e: Entity,
  ortho: boolean,
  cx: number,
  cz: number,
  fx: number,
  fz: number,
): boolean {
  const rec = state.walls.get(e)!
  const r = view.rooms.get(e)
  if (!r || r.rooms === 0) return false
  pointAt(rec.shape.line, rec.shape.line.length / 2, at)
  const mx = at[0]!
  const mz = at[1]!
  // Toward the camera, level.
  let tx = ortho ? -fx : cx - mx
  let tz = ortho ? -fz : cz - mz
  if (r.rooms === 1) {
    const l = Math.sqrt(tx * tx + tz * tz)
    if (l < 1e-6) return false
    return ((at[2]! * tx + at[3]! * tz) * r.outside) / l > FACING
  }
  const middle = view.middles.get(r.group)
  if (!middle) return false
  if (!ortho) {
    tx = cx - middle[0]
    tz = cz - middle[1]
  }
  const l = Math.sqrt(tx * tx + tz * tz)
  if (l < 1e-6) return false
  return ((mx - middle[0]) * tx + (mz - middle[1]) * tz) / l > INSIDE
}

/** The first active camera with a WallView, or none. */
function viewCamera(q: ReturnType<World['query']>): Entity | undefined {
  let best: Entity | undefined
  for (const table of q.tables) {
    const active = table.column(Camera3d, 'active')
    for (let row = 0; row < table.count; row++) {
      const e = table.entities[row]! as Entity
      if (active[row] && (best === undefined || e < best)) best = e
    }
  }
  return best
}

/**
 * Decides which walls the view cuts (before compile): a wall whose cut changes is evaluated again,
 * with its joined neighbours.
 */
export const updateWallView = defineSystem({
  name: 'structure/wall-view',
  description: 'Walls up, cutaway or down (0143): which walls compile draws cut down.',
  setup: (world) => ({
    cameras: world.query({ with: [WallView, Camera3d] }),
    view: new WallViewState(),
  }),
  run: ({ cameras, view }, world) => {
    const state = world.tryResource(Structure)
    if (!state) return
    const camera = viewCamera(cameras)
    const next = view.next
    next.clear()
    const v = camera === undefined ? undefined : world.get(camera, WallView)
    const cam = camera === undefined ? undefined : world.tryResource(Cameras)?.get(camera)
    if (v && cam && v.mode !== 'up') {
      // Rooms change with the walls: an edit compile has seen, or a removal it has not yet.
      if (
        v.mode === 'cutaway' &&
        (state.wallEdits !== view.edits || state.removedWalls.length > 0)
      ) {
        view.edits = state.wallEdits
        findRooms(state, view)
      }
      for (const e of state.walls.keys()) {
        if (world.has(e, KeepWallUp)) continue
        const wall = world.tryGet(e, Wall)
        if (!wall || wall.height <= v.minHeight) continue
        if (
          v.mode === 'down' ||
          cuts(
            state,
            view,
            e,
            cam.orthographic,
            cam.position[0]!,
            cam.position[2]!,
            cam.forward[0]!,
            cam.forward[2]!,
          )
        )
          next.set(e, Math.min(wall.height, v.height))
      }
    }
    // What changed is evaluated again.
    const prev = state.cutHeights
    let changed = false
    for (const [e, h] of next)
      if (prev.get(e) !== h) {
        state.dirtyWalls.add(e)
        changed = true
      }
    for (const e of prev.keys())
      if (!next.has(e)) {
        if (state.walls.has(e)) state.dirtyWalls.add(e)
        changed = true
      }
    if (!changed) return
    view.next = prev
    state.cutHeights = next
  },
})

function show(world: World, e: Entity, mode: 'hidden' | 'inherit'): void {
  if (!world.isAlive(e)) return
  if (world.has(e, Visibility)) world.set(e, Visibility, { mode })
  else if (mode === 'hidden') world.add(e, Visibility, { mode })
}

/** Door leaves and window panes of openings in cut walls hide (after compile). */
export const hideCutLeaves = defineSystem({
  name: 'structure/wall-view-leaves',
  description: 'Hides the door leaves and window panes of cut walls (0143).',
  setup: () => ({ hidden: new Map<Entity, Entity[]>() }),
  run: ({ hidden }, world) => {
    const state = world.tryResource(Structure)
    if (!state) return
    if (state.cutHeights.size === 0 && hidden.size === 0) return
    for (const [o, rec] of state.openings) {
      const cut = state.cutHeights.has(rec.wall)
      const had = hidden.get(o)
      const leaf = rec.leaf
      const leaf2 = rec.leaf2
      if (cut && had && had[0] === leaf && had[1] === leaf2) continue
      if (!cut && !had) continue
      if (had) for (const l of had) if (l !== null) show(world, l, 'inherit')
      if (cut) {
        const list = [leaf, leaf2] as Entity[]
        for (const l of list) if (l !== null) show(world, l, 'hidden')
        hidden.set(o, list)
      } else hidden.delete(o)
    }
    for (const o of hidden.keys()) if (!state.openings.has(o)) hidden.delete(o)
  },
})
