import { type AssetRef, Derived, PostUpdate } from '@aethervtt/shard-core'
import { box } from '@aethervtt/shard-mesh'
import { MaterialAsset, Materials, Meshes, registerShaders, Shaders } from '@aethervtt/shard-render'
import { definePlugin } from '@aethervtt/shard-runtime'
import { Transform, TransformSystems } from '@aethervtt/shard-transform'
import {
  compileStructure,
  FRAME_KEY,
  observeRemovals,
  Structure,
  StructureState,
  swingDoors,
} from './compile'
import {
  ContactMesh,
  DoorLeaf,
  StructureCameraRegion,
  StructureChunk,
  StructureSettings,
  StructureShadowProxy,
  WindowPane,
} from './components'
import { CONTACT_KEY, CONTACT_SHADERS, ContactShade } from './contact-shade'
import { StructureModel, structureModelPlugin } from './model'
import { PART_OUTLINE_SHADERS, StructurePartOutline, syncPartOutlines } from './part-outline'
import { hideCutLeaves, KeepWallUp, updateWallView, WallView } from './wall-view'

/** A unit box from (0, 0, −½) to (1, 1, ½): door leaves hinge at their local origin. */
function leafBox() {
  const mesh = box()
  const data = mesh.data()
  const p = data.positions
  for (let i = 0; i < p.length; i += 3) {
    p[i] = p[i]! + 0.5
    p[i + 1] = p[i + 1]! + 0.5
  }
  mesh.update(data)
  return mesh
}

/**
 * Walls, openings and floors (0055): compiled into chunked, per-material meshes that rebuild only
 * where an edit lands, door leaves that swing without rebuilding anything, and window panes. Levels,
 * roofs and cutouts (0067): each level and roof is a group whose meshes are its children, so hiding
 * one is a Visibility write. Contact shade (0068): noisy dark strips where walls meet floors and
 * each other, one blended mesh per (group, chunk). Needs `forwardPlugin` (render/forward); adds
 * `structure/model` (0112) when it's missing.
 */
export const structurePlugin = definePlugin({
  name: 'structure',
  dependencies: ['render/forward', 'core/transform'],
  provides: [
    StructureChunk,
    StructureShadowProxy,
    StructureCameraRegion,
    DoorLeaf,
    WindowPane,
    ContactMesh,
    ContactShade,
    StructurePartOutline,
    WallView,
    KeepWallUp,
  ],
  build(app) {
    if (!app.hasPlugin('structure/model')) app.addPlugin(structureModelPlugin)
    const world = app.world
    world.initResource(StructureSettings)
    const state = new StructureState(world)
    world.insertResource(Structure, state)
    // The ground level's group: pieces without a Level are its children (0067).
    state.ground = world.spawn(Transform, Derived)
    state.groupSlot(state.ground)
    observeRemovals(world, state)
    app.addSystems(PostUpdate, swingDoors.after(compileStructure).before(TransformSystems))
    app.addSystems(PostUpdate, compileStructure.before(TransformSystems))
    app.addSystems(
      PostUpdate,
      syncPartOutlines.after(compileStructure).after(swingDoors).before(TransformSystems),
    )
    // Walls up, cutaway or down (0143): the cut before compile, leaves hidden after.
    app.addSystems(PostUpdate, updateWallView.before(compileStructure))
    app.addSystems(
      PostUpdate,
      hideCutLeaves.after(compileStructure).after(swingDoors).before(TransformSystems),
    )
  },
  ready(app) {
    const world = app.world
    const state = world.resource(Structure)
    world.resource(StructureModel).sections.push(() => state.describe())
    const materials = world.resource(Materials)
    state.defaultMaterial = materials.add(
      new MaterialAsset({ baseColor: [0.62, 0.6, 0.57, 1], roughness: 0.85 }),
      'structure:default',
    ) as AssetRef<'Material'>
    state.materials.set(
      FRAME_KEY,
      materials.add(
        new MaterialAsset({ baseColor: [0.29, 0.18, 0.1, 1], roughness: 0.6 }),
        FRAME_KEY,
      ) as AssetRef<'Material'>,
    )
    state.glassMaterial = materials.add(
      new MaterialAsset({
        baseColor: [0.62, 0.76, 0.86, 0.28],
        roughness: 0.05,
        alphaMode: 'alpha',
      }),
      'structure:glass',
    ) as AssetRef<'Material'>
    state.leafMesh = world.resource(Meshes).add(leafBox(), 'structure:leaf') as AssetRef<'Mesh'>
    registerShaders(world.resource(Shaders), CONTACT_SHADERS)
    registerShaders(world.resource(Shaders), PART_OUTLINE_SHADERS)
    const contact = state.contact
    state.contactMaterial = materials.add(
      new MaterialAsset(
        {
          opacity: contact.opacity,
          maxAlpha: contact.maxAlpha,
          color: [...contact.color],
          wobble: contact.wobble,
        },
        ContactShade,
      ),
      CONTACT_KEY,
    ) as AssetRef<'Material'>
  },
})
