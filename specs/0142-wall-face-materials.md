# 0142 — A material per wall face

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** 0055, 0066, 0137

## Context

A wall has one `material` (0055), so painting the inside of a room paints the outside too. A build
mode paints one side: the hallway stays plaster while the bedroom goes sage. The build-lab
prototype could only repaint whole walls, which is why Aether listed this as engine work.

## Goals

- `Wall.leftMaterial` and `Wall.rightMaterial`: the faces left and right of a → b, each falling
  back to `material` when unset. A wall with neither compiles exactly as before.
- Straight walls, arcs and Béziers (0066), and the faces round shaped openings (0137), all follow.

## Non-goals

- A material per piece of a face (a wainscot, a band): one material per face.
- Painting tops, end faces, reveals or hubs: they keep `material`. Frames keep the opening's
  `frameMaterial`.

## Design

`emitWall`'s builder callback takes the face too: `builder(piece, side)` with `WALL_CORE` (top,
underside, end faces, reveals), `WALL_LEFT` (the +n side, the left normal of the centreline, where
a positive `bow` bulges) and `WALL_RIGHT`. A shaped opening's panel sends its two spandrel faces to
the left and right builders and its reveal to the core one. Compile keeps each wall's left and
right material keys and routes the faces of non-frame pieces to them; with both unset all three are
the wall's material, so the chunk meshes are the same as before. Changing either field is a wall
edit: only that wall's chunks rebuild.

Faces can share chunk meshes with any other part using the same material (a floor in that paint),
like every structure material. A face material that's transparent still makes the wall an occluder
(0116): occluders follow `material`.

### API sketch

```ts
Wall { material, leftMaterial?, rightMaterial? }
emitWall(w, pieces, count, minX, minZ, maxX, maxZ, builder: (piece, side: WallSide) => MeshBuilder, s)
WALL_CORE, WALL_LEFT, WALL_RIGHT, type WallSide
emitPanel(w, p, shape, m, left = m, right = m)
```

### Agent surface

The two fields are in the Wall schema, so agents set them like any component field.

## Decisions

- **Left and right of a → b, not inside and outside.** Structure doesn't know which side is a room;
  the host does (`wallFaces`, 0138, tells it), and left and right never change meaning when a
  room's shape does.
- **Fields on Wall, not a component of their own.** One schema drives the inspector and the host
  mirror; a paint is part of the wall.

## Acceptance criteria

- [x] A wall with a left material: its +n face (8 m² on a 4 × 2 wall) is in that material, the rest
      in the wall's; the right one likewise; clearing both is one material again
      (face-materials.test.ts).
- [x] Round a round window the painted face is the wall minus the hole, and the reveal keeps the
      wall's material (face-materials.test.ts).
- [x] Each face renders in its colour from its own side, on both tiers (face-materials.test.ts).
- [x] The playground's `wall-paint` demo paints sides of straight and curved walls on WebGPU and
      WebGL2.

## Open questions

- Hubs (three or more walls at a point) keep the material of the wall that owns them, so a painted
  room's corner column at a T can show the core material.
