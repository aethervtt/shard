import {
  type AssetRef,
  ChildOf,
  Derived,
  defineComponent,
  defineSystem,
  type Entity,
  t,
  type World,
} from '@aethervtt/shard-core'
import { Mesh, type MeshData } from '@aethervtt/shard-mesh'
import {
  defineMaterial,
  MaterialAsset,
  Materials,
  Mesh3d,
  Meshes,
  MeshMaterial,
  NotShadowCaster,
  Outline,
  Visibility,
} from '@aethervtt/shard-render'
import { Transform } from '@aethervtt/shard-transform'
import { meshData, Structure, type StructureState } from './compile'
import { Floor, Opening, Roof, Wall } from './components'
import { emitFloor, emitHub, emitWall, MeshBuilder, type Piece } from './geometry'

// Part outlines (0141): an `Outline` on a Wall, Opening, Floor or Roof entity outlines that part
// alone, not the chunk meshes it is merged into. Each outlined part gets a proxy: its own geometry
// (the same pieces compile emits, joints and openings included) in a mesh that draws nothing and
// isn't picked, wearing a copy of the part's Outline. An opening's proxy is its frame, and its
// leaves wear the Outline too. Proxies rebuild when their part is evaluated again.

export const PartOutlineProxy = defineMaterial('structure/PartOutlineProxy', {
  extends: 'none',
  blend: 'additive',
  // The part under it is what a pick finds.
  pickable: false,
  shader: 'structure::part_outline',
  plugin: "structurePlugin from '@aethervtt/shard-structure'",
  description:
    "Draws nothing: a part outline's proxy (0141) is only there for the outline pass to see.",
})

export const PART_OUTLINE_SHADERS: Record<string, string> = {
  'structure::part_outline': `
import shard::pbr::types::VertexOutput;

override fn shade(in: VertexOutput) -> vec4f {
  return vec4f(0.0);
}`,
}

/** The proxy structure keeps for an outlined part. */
export const StructurePartOutline = defineComponent(
  'structure/PartOutline',
  {
    part: t.entity({
      readonly: true,
      description: 'The Wall, Opening, Floor or Roof whose Outline it draws.',
    }),
  },
  {
    description:
      "An outlined part's own geometry (0141): drawn by the outline pass only, rebuilt with the part.",
    serialize: false,
    save: false,
  },
)

/** Far enough that nothing is clipped: a part's geometry is emitted whole. */
const ALL = 1e9

const builder = new MeshBuilder()
const pieces: Piece[] = []

/**
 * A part's geometry as compile last built it, in its group's space: a wall's pieces and the hubs
 * it owns, an opening's frame, a floor's or roof's slab and cutout frames. Undefined when the part
 * isn't compiled or has no geometry.
 */
export function structurePartMesh(state: StructureState, part: Entity): MeshData | undefined {
  const b = builder
  b.reset()
  const wall = state.walls.get(part)
  if (wall) {
    emitWall(wall.shape, wall.pieces, wall.count, -ALL, -ALL, ALL, ALL, () => b, state.scratch)
    for (const h of wall.hubs) emitHub(h, b)
  } else if (state.slabs.has(part)) {
    const slab = state.slabs.get(part)!
    emitFloor(slab.shape, -ALL, -ALL, ALL, ALL, b, state.scratch, () => b)
  } else {
    const opening = state.openings.get(part)
    const host = opening ? state.walls.get(opening.wall) : undefined
    if (!host) return undefined
    pieces.length = 0
    for (let i = 0; i < host.count; i++) {
      const p = host.pieces[i]!
      if (p.frame && host.openingIds[p.source] === part) pieces.push(p)
    }
    emitWall(host.shape, pieces, pieces.length, -ALL, -ALL, ALL, ALL, () => b, state.scratch)
  }
  return b.vertexCount > 0 ? meshData(b) : undefined
}

/** The group a part draws in, and the revision its geometry was built at. */
function partSource(state: StructureState, part: Entity): { group: Entity; rev: string } | null {
  const wall = state.walls.get(part)
  if (wall) return { group: wall.group, rev: `${state.revisions.get(part)}` }
  const slab = state.slabs.get(part)
  if (slab) return { group: slab.group, rev: `${state.revisions.get(part)}` }
  const opening = state.openings.get(part)
  const host = opening ? state.walls.get(opening.wall) : undefined
  if (!opening || !host) return null
  return { group: host.group, rev: `${state.revisions.get(opening.wall)}/${opening.leafKey}` }
}

interface PartRecord {
  proxy: Entity
  mesh: Mesh | null
  ref: AssetRef<'Mesh'> | null
  rev: string
  outline: string
  /** Door leaves and window panes wearing the Outline. */
  leaves: Entity[]
  seen: number
}

/** An Outline's value as a key, and as a plain copy. */
function outlineKey(value: Record<string, unknown>): string {
  let key = ''
  for (const k in value) {
    const v = value[k]
    key += `${k}=${typeof v === 'object' && v !== null ? Array.from(v as ArrayLike<number>).join(',') : String(v)};`
  }
  return key
}

function outlineCopy(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k in value) {
    const v = value[k]
    out[k] = typeof v === 'object' && v !== null ? Array.from(v as ArrayLike<number>) : v
  }
  return out
}

function setOutline(world: World, e: Entity, value: Record<string, unknown>): void {
  if (world.has(e, Outline)) world.set(e, Outline, value as never)
  else world.add(e, Outline, value as never)
}

function dropRecord(world: World, rec: PartRecord): void {
  if (world.isAlive(rec.proxy)) world.despawn(rec.proxy)
  for (const leaf of rec.leaves)
    if (leaf >= 0 && world.isAlive(leaf) && world.has(leaf, Outline)) world.remove(leaf, Outline)
  if (rec.ref?.guid) world.resource(Meshes).delete(rec.ref.guid)
}

const proxyMaterials = new WeakMap<World, AssetRef<'Material'>>()

function proxyMaterial(world: World): AssetRef<'Material'> {
  let ref = proxyMaterials.get(world)
  if (!ref) {
    ref = world
      .resource(Materials)
      .add(
        new MaterialAsset({}, PartOutlineProxy),
        'structure:part-outline',
      ) as AssetRef<'Material'>
    proxyMaterials.set(world, ref)
  }
  return ref
}

/** Keeps a proxy for every outlined Wall, Opening, Floor and Roof (after compile). */
export const syncPartOutlines = defineSystem({
  name: 'structure/part-outlines',
  description: 'Proxies for outlined walls, openings, floors and roofs (0141).',
  setup: (world) => ({
    q: world.query({ with: [Outline] }),
    parts: new Map<Entity, PartRecord>(),
    frame: 0,
  }),
  run: (s, world) => {
    const state = world.tryResource(Structure)
    if (!state) return
    const frame = ++s.frame
    let any = false
    for (const table of s.q.tables) {
      if (table.count === 0) continue
      if (!table.has(Wall) && !table.has(Opening) && !table.has(Floor) && !table.has(Roof)) continue
      any = true
      for (let row = 0; row < table.count; row++) {
        const part = table.entities[row]! as Entity
        const source = partSource(state, part)
        let rec = s.parts.get(part)
        if (!source) {
          if (rec) {
            dropRecord(world, rec)
            s.parts.delete(part)
          }
          continue
        }
        if (!rec) {
          const proxy = world.spawn(
            Mesh3d,
            [MeshMaterial, { material: proxyMaterial(world) }],
            [StructurePartOutline, { part }],
            [ChildOf, { parent: source.group }],
            [Visibility, { mode: 'hidden' }],
            NotShadowCaster,
            Transform,
            Derived,
          )
          rec = { proxy, mesh: null, ref: null, rev: '', outline: '', leaves: [], seen: frame }
          s.parts.set(part, rec)
        }
        rec.seen = frame
        if (rec.rev !== source.rev) {
          rec.rev = source.rev
          if (world.tryGet(rec.proxy, ChildOf)?.parent !== source.group)
            world.set(rec.proxy, ChildOf, { parent: source.group })
          const data = structurePartMesh(state, part)
          if (data) {
            if (rec.mesh) rec.mesh.update(data)
            else {
              rec.mesh = Mesh.create(data)
              rec.ref = world
                .resource(Meshes)
                .add(rec.mesh, `structure:part-outline/${part}`) as AssetRef<'Mesh'>
              world.set(rec.proxy, Mesh3d, { mesh: rec.ref })
            }
          }
          const mode = data ? 'inherit' : 'hidden'
          if (world.get(rec.proxy, Visibility).mode !== mode)
            world.set(rec.proxy, Visibility, { mode })
          rec.outline = ''
        }
        // The Outline, on the proxy and on an opening's leaves.
        const value = world.get(part, Outline) as unknown as Record<string, unknown>
        const key = outlineKey(value)
        const opening = state.openings.get(part)
        const leaves = rec.leaves
        const same =
          rec.outline === key &&
          (!opening || (leaves[0] === (opening.leaf ?? -1) && leaves[1] === (opening.leaf2 ?? -1)))
        if (same) continue
        rec.outline = key
        const copy = outlineCopy(value)
        setOutline(world, rec.proxy, copy)
        for (const leaf of leaves)
          if (leaf >= 0 && world.isAlive(leaf) && world.has(leaf, Outline))
            world.remove(leaf, Outline)
        leaves.length = 0
        if (opening) {
          leaves.push((opening.leaf ?? -1) as Entity, (opening.leaf2 ?? -1) as Entity)
          for (const leaf of leaves)
            if (leaf >= 0 && world.isAlive(leaf)) setOutline(world, leaf, copy)
        }
      }
    }
    if (!any && s.parts.size === 0) return
    for (const [part, rec] of s.parts) {
      if (rec.seen === frame) continue
      dropRecord(world, rec)
      s.parts.delete(part)
    }
  },
})
