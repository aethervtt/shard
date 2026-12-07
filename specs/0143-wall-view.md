# 0143 — Walls up, cutaway or down

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** 0055, 0067, 0070, 0138

## Context

Looking into a building from above, its walls hide the rooms. Building games solve it with a walls
button: up, cutaway (the walls between the camera and the rooms drop to a low height, the rest
stay) and down. 0070's cutaways cut a hole round reveal points, which is right for following a
token, not for building. The build-lab prototype did the build-mode version by rewriting wall
heights from the app every time the camera turned. This spec makes it a view setting.

## Goals

- `WallView { mode, height, minHeight }` on a camera: `up`, `cutaway` or `down`.
- Cutaway follows the camera as it orbits: an outside wall is cut when its room is behind it from
  the camera, an inside wall when it stands on the camera's half of the building.
- A cut wall is drawn shorter with a proper top; its openings are cut at that height; its door
  leaves and window panes hide. Colliders, navigation, sight and interior lighting use the real
  wall.
- `KeepWallUp` keeps a wall standing (the one being edited).

## Non-goals

- A different cut per view. Chunk meshes are shared, so the first active camera with a WallView
  decides for every view.
- Cutting door leaves at the stub height: they hide.
- Roofs: hide them with Visibility on their group (0067).

## Design

`structure/wall-view` runs before compile. It finds the rooms of each group's wall graph
(`wallFaces`, 0138) when walls change (a counter compile bumps on Wall edits and removals, not on
cuts), and keeps for each wall how many rooms it bounds and which side is outside. A wall bounding
one room is cut when the horizontal direction to the camera (or along the view, for orthographic
cameras) is within about 81° of its outside normal. A wall between rooms is cut when its middle
stands more than 0.4 m toward the camera from the area-weighted centre of the group's rooms. Walls
bounding no room (a free wall, a fence), walls no taller than `minHeight`, and `KeepWallUp` walls
stay. `down` cuts every wall taller than `minHeight`.

A wall whose cut changes is marked dirty, so compile evaluates it again with its joined neighbours
(their mitres and end faces follow). Compile reads the cut in the one place it turns a Wall into a
shape, so a cut wall's height is `min(height, WallView.height)` everywhere compile looks.
`structure/wall-view-leaves` runs after compile and hides the leaves of openings in cut walls.

A wall shorter than an opening's sill used to get a piece from its base to the sill, taller than the
wall. `wallPieces` now clamps the sill to the wall's top, so a cut wall under a window is solid and
no taller than its cut.

Rooms come from walls that meet at shared end points; a wall that ends on another mid-run (a T the
host didn't split) bounds no room and stays up, as `wallFaces` documents.

### API sketch

```ts
WallView { mode: 'up' | 'cutaway' | 'down', height = 0.3, minHeight = 1.2 } // requires Camera3d
KeepWallUp // tag on a Wall
updateWallView, hideCutLeaves // the systems, in structurePlugin
```

### Agent surface

`WallView` and `KeepWallUp` are components agents can set.

## Decisions

- **A component on the camera, not a setting.** It's how a view looks, and cutaway needs that
  view's position.
- **Rebuild, not a shader clip.** A clipped wall would be hollow at the cut; the rebuilt one has a
  top and clean joints. The cost is one wall's chunks when the cut set changes, not every frame.
- **Rooms from the graph.** "In front of the rooms" needs to know where the rooms are; walls alone
  can't say which side is inside.

## Acceptance criteria

- [x] A room seen from the north cuts its north wall, from the south-east its south and east walls;
      a 1 m fence and a free wall stay; a window above the cut leaves no geometry over 0.3 m; the
      door leaf hides and comes back (wall-view.test.ts).
- [x] `down` cuts every tall wall but a `KeepWallUp` one; `up` restores them (wall-view.test.ts).
- [x] Three rooms in a row: the inside wall on the camera's side is cut, the other stays
      (wall-view.test.ts).
- [x] A wall shorter than a sill has no piece above its top (geometry.test.ts).
- [x] The playground's `walls` demo cycles up, cutaway and down on WebGPU and WebGL2, with a curved
      wall and shaped openings, and the cut follows an orbit.

## Open questions

- Hubs at three or more walls take the height of their owning wall; a cut owner can leave a short
  hub beside a standing wall.
