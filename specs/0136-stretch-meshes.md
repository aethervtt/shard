# 0136 — Stretchable meshes

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-mesh`
- **Depends on:** none

## Context

A build mode (Aether's scene editing, after Paralives) lets a player pull a table longer, a shelf
taller or a bench wider while it keeps its shape: legs stay legs, a frame keeps its thickness, a
shelf grows by whole shelves. Scaling a mesh does none of that. Paralives' answer is a 3D nine-slice:
two cut planes per axis, rigid caps, a middle that stretches or repeats. The build-lab prototype
(`prototype/build-lab`, not merged) drove this with furniture and simple shapes, including ramps.

## Goals

- Resize a mesh per axis with rigid caps and a middle that stretches, tiles, or tiles then stretches.
- A uniform-scale-only kind for things that shouldn't change proportion (a rug, a plant).
- Correct normals in stretched bands; exact cuts whatever the modeller put at the planes.
- Same-size instances share one mesh.
- A `wedge` primitive (a ramp), for blocking out shapes beside `box`.

## Non-goals

- GPU-side stretching (a vertex shader remap). CPU rebuild per size is enough for a build mode.
- Skinned meshes and morph targets (dropped from the result).
- An asset format carrying the spec: callers pass it in code for now.

## Design

`StretchAxis { cut: [a, b], mode: 'stretch' | 'tile' | 'tileStretch', min, max }` per axis, or
`{ kind: 'scale', min, max }`. The origin keeps its relative place in the bounds (a mesh centred on
x grows both ways; one standing on y = 0 grows up). Triangles crossing a cut are split along it first
(attributes interpolated), then each triangle is emitted in its band, once per copy of every tiled
middle. A face lying exactly in a cut plane belongs to the side behind it. Normals in a band scaled
by k divide by k (inverse transpose) and renormalise; tangents multiply. A middle squeezed to
nothing keeps finite normals.

`tile` snaps the size to caps + n·middle (stepping down a copy when `max` would be overshot, never
below one); `tileStretch` repeats floor(room / middle) copies and stretches them to fill. Sizes are
never below the two caps, whatever `min` says. `bounds` lets the parts of one asset (drawn in
different materials) stretch in one frame. A cut that runs backwards throws `mesh/bad-stretch`.

`StretchCache` keys by an id the caller gives (one source, spec and bounds) and the size the mesh
really takes, at 1 mm by default, and drops the least recently used past its limit. `make` turns
the MeshData into what is kept, such as an uploaded mesh.

`wedge({ x, y, z })` fills the same box as `box` with its top sloping from the bottom edge at −x to
the top edge at +x, flat-shaded, each face's UVs its planar projection.

### API sketch

```ts
meshBounds(mesh): Float64Array                         // [minX, minY, minZ, maxX, maxY, maxZ]
stretchSize(bounds, spec, size, out?): Float64Array   // the size it really takes (clamped, whole tiles)
stretchLayout(bounds, spec, size): [AxisLayout, AxisLayout, AxisLayout]
stretchPoint(p, bounds, spec, size, out?, copy?): Float64Array
stretchMesh(mesh, spec, size, bounds = meshBounds(mesh)): MeshData
new StretchCache(make?, limit = 256, step = 0.001).get(id, mesh, spec, size, bounds?)
wedge({ x?, y?, z? }): Mesh
```

### Agent surface

None yet. A furniture asset format would carry the spec as data.

## Decisions

- **CPU rebuild, size-keyed cache.** Edits are rare and sizes repeat; a shader remap would need
  per-instance cut data in the instance record.
- **Split at cuts.** Modellers needn't put edge loops at the planes, and tile mode needs it.
- **The wedge is centred like every other primitive.** Its box matches `box` with the same options,
  so swapping one for the other doesn't move it.

## Acceptance criteria

- [x] Caps keep their size and the middle scales; the origin keeps its place (stretch.test.ts).
- [x] Tile snaps to whole copies and steps down under `max`; tileStretch repeats floor(room/middle)
      and stretches.
- [x] min/max clamp, never below the caps; a backwards cut throws.
- [x] Normals follow the inverse transpose; cap normals are unchanged; a collapsed middle keeps them
      finite.
- [x] Triangles crossing a cut are split, carrying UVs and colours.
- [x] Two parts stretched in one shared bounds land together.
- [x] A cache returns one mesh for one size; LRU past its limit.
- [x] A wedge fills its box, winds outward, and every face's UVs span it (wedge.test.ts).

## Open questions

- Where the spec lives in an asset (`*.mesh.json` field? glTF extras?).
- UVs: stretched bands stretch their texture, and tiled copies repeat theirs; a world-space UV
  option may be wanted.
