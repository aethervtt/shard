# 0141 — Part outlines: one wall, opening or floor of a compiled structure

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** 0055, 0057, 0067, 0138

## Context

Structure compile merges walls, openings and floors into chunk meshes per material (0055), so an
`Outline` (0057) can only ring a whole chunk, never the wall under the pointer. A build mode needs
selection and hover on one wall, one door or one floor. The build-lab prototype drew translucent
boxes over a wall instead; they didn't follow joints, curves or openings.

## Goals

- An `Outline` on a `Wall`, `Opening`, `Floor` or `Roof` entity rings that part alone, with the
  Outline's own colour, width, occlusion and priority, in every view.
- The ring follows the part's real shape: mitred joints (0138), curves (0066), shaped openings
  (0137), cutouts (0067). It follows edits and goes when the Outline is removed.
- The part's geometry is available to an app that wants another highlight (a tint).

## Non-goals

- Picking a part. Structure has no pick that returns a wall; the app picks (the demo casts rays
  against the walls' boxes) and sets the Outline.
- A ring round a door's frame and leaf as one silhouette: the leaf is its own entity, so frame and
  leaf ring separately (a line where they meet).

## Design

`structure/part-outlines` runs after compile. For each outlined part it keeps a proxy entity in the
part's group: a mesh of the part's own geometry, `PartOutlineProxy` material (draws nothing, not
pickable, additive blend), `NotShadowCaster`, and a copy of the part's Outline. The outline pass
draws the proxy's silhouette like any outlined mesh; the chunk meshes draw the colour.

`structurePartMesh(state, part)` emits the part the way compile does, with no chunk bounds: a
wall's pieces (trimmed at joints, cut around openings) and the hubs it owns; an opening's frame
pieces on its host wall; a floor's or roof's slab and its cutouts' frames. An opening's leaves (door
leaves, window panes) get the Outline themselves, since they swing.

Compile now counts evaluations: `StructureState.revisions` holds each wall's and slab's last one.
A proxy rebuilds when its part's revision changes (an opening's: its host wall's, and its leaf
shape). Joints re-evaluate neighbours (0138), so a neighbour's edit that changes a mitre rebuilds the
proxy too. A proxy whose part has no geometry is hidden; one whose Outline or part goes is
despawned and its mesh freed.

### API sketch

```ts
world.add(wall, Outline, { color, width: 2, occluded: 'dim' }) // any Wall, Opening, Floor, Roof
structurePartMesh(state: StructureState, part: Entity): MeshData | undefined
StructurePartOutline { part }   // on proxies
PartOutlineProxy                 // their material type
```

### Agent surface

None beyond `Outline`, which agents can already set.

## Decisions

- **The standard Outline, on the part.** Nothing new to learn; hover and selection are two
  Outlines with different priorities, as for any mesh.
- **A proxy, not sub-ranges of chunk meshes.** The outline pass draws whole instances; a proxy
  costs one small mesh per outlined part (a handful at a time) and leaves the chunk path alone.

## Acceptance criteria

- [x] An Outline on one of two joined walls rings it and not the other; moving it rebuilds the
      proxy; removing the Outline removes the proxy (part-outline.test.ts).
- [x] An opening's proxy is its frame, and its leaf wears the Outline until it's removed; a floor's
      proxy is its slab (part-outline.test.ts).
- [x] The playground's `outlines` demo: hover and select a wall, a door, a window and the floor,
      on WebGPU and WebGL2.

## Open questions

- Cutaway walls (0070) cut around reveal points in the colour pass; the proxy isn't cut, so the
  ring keeps the uncut silhouette.
