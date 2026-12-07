# 0137 — Shaped openings

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** 0055, 0066

## Context

Openings were rectangles: `wallPieces` split a wall into boxes around the hole. A build mode
(Aether's scene editing; the build-lab prototype on `prototype/build-lab`, not merged) needs round,
segmental and pointed heads, archways and double doors, and a hole, its frame and its leaf that
can't disagree when they're resized.

## Goals

- `Opening.shape: rect | round | segmental | pointed`, `rise`, `leaves: 0 | 1 | 2` (0: an archway).
- One outline drives the hole, the reveal, the frame and the leaf or glass.
- A shaped opening taller than its wall is cut at the wall's top, never squashed.
- Rect openings unchanged.

## Non-goals

- Shaped blockers. Physics, nav, sight blockers and occluders keep the opening's bounding
  rectangle: the spandrels above a round head are drawn but block nothing.
- Window mullions and casements (`leaves` is for doors only).

## Design

`openingOutline(shape, width, height, rise)` is a counter-clockwise polygon in opening space (u along
the wall, v up from the sill). `insetOutline(outline, frameWidth, bottom)` mitres every edge in by
the frame width (0 along a door's floor), keeping vertex count, so the frame is the band between
them. For a shaped opening `wallPieces` emits, besides the boxes below and above, a panel piece
(`Piece.panel`) and a frame piece over the opening's box. `emitWall` draws a panel whole in the
chunk holding its middle: spandrels as fans from the box's top corners over the head (star-shaped
for any convex outline), the reveal swept through the wall, and when the wall's top cuts the shape,
the top faces either side. Blockers and occluders skip panel pieces, so the hole blocks like a rect
opening of the same box.

Leaves are unit prisms of the inset outline (`leafPrism`), half of it for each leaf of a double
door, hung from the opening's two ends with a hairline between them. One mesh per outline (shape,
size, frame, kind, leaf count) is shared by every opening that wears it, and freed when the last
one lets go, so dragging an opening's width doesn't pile up meshes. A rect opening keeps the plain
box leaf.

`openingFit` tells an editor why an opening doesn't fit its wall (too tall, off the wall,
overlapping another, too small) before it places one; `wallPieces` still clips whatever it's given.

### API sketch

```ts
openingOutline(shape, width, height, rise, segments?): Float64Array
insetOutline(outline, d, bottom = d): Float64Array
effectiveRise(shape, width, height, rise) / defaultRise(shape, width)
openingFit(o, wallLength, wallHeight, others?): 'too-tall' | 'off-wall' | 'overlap' | 'too-small' | null
clipTop(poly, v) / clipLeft(poly, u) / leafPrism(poly, u0, u1, v0, v1)
```

### Agent surface

The new `Opening` fields are in its schema (described, validated).

## Decisions

- **Panels aren't chunk-clipped.** An opening is small next to a chunk; the chunk holding its
  middle draws it all.
- **Blockers use the bounding rect.** Cheap, and what a player walks through is the rect anyway;
  shaped sight through the spandrels can follow if a game needs it.
- **Shared, counted leaf meshes.** Equal windows share one pane; an edit frees what nothing wears.

## Acceptance criteria

- [x] Round, segmental and pointed outlines: arcs where they should be, symmetric, CCW
      (opening-shape.test.ts).
- [x] The inset keeps every edge of the band the frame width; a door's bottom stays on the floor.
- [x] The wall face's area is the wall less the hole, and no face lies inside the hole.
- [x] An arch over a lower wall is cut at the top, with the wall's top closed beside it.
- [x] A double door gets two leaves of one shared shaped half; rect returns to the box; 0 leaves
      hangs none (shaped-openings.test.ts).
- [x] On a curved wall, every vertex stays within the wall and its frame.
- [x] Equal shaped windows share one pane; resizing a shaped door keeps one leaf mesh and removing
      it frees that.

## Open questions

- Shaped openings on curved walls: the panel is mapped along the arc, and a test checks that it
  stays inside the wall and its frame, but nobody has looked at one closely. The build-lab
  prototype refused openings on curved walls.
