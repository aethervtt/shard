# 0138 — Wall graph: rooms as faces, clean joints

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** 0055, 0066

## Context

Walls that share end points form a planar graph. An editor needs its rooms (the faces) to follow
every wall edit, and the renderer has to cut wall ends so walls meet cleanly: before this, an L
corner had a notch outside and z-fighting tops inside, and a wall meeting another mid-run overlapped
it. Aether's build mode (the build-lab prototype on `prototype/build-lab`, not merged) closes a room
whenever walls close a loop.

## Goals

- `wallFaces(points, edges)`: the bounded faces of a planar wall graph, arcs included.
- Walls sharing a point in compile meet cleanly: mitred L, a T's stem stopping at the run's face,
  X and Y hubs, walls of different thickness and height.

## Non-goals

- Making a graph planar (splitting at T-junctions and crossings). That is the host's job: joints
  only form where walls share an end point, and `wallFaces` expects walls to meet only there. The
  build-lab host splits straight walls at mid-span T-junctions and crossings, not curved ones.

## Design

`wallFaces` prunes dangling chains, then walks half-edges turning clockwise from the way back at
each point; counter-clockwise walks are rooms. Arcs (0066) leave a point along their tangent and add
their samples to the outline.

`wallJoint(arms)` sorts the walls leaving a point by angle and meets each one's left face with the
next one's right face (a mitre; square past `miterLimit`, past most of either wall's length, or for
walls in line); whatever the ends leave in the middle is the hub. Curved walls take part through
their tangent at the end.

Compile keeps an index of wall ends by (group, point to the millimetre). A wall edit re-evaluates
the walls at its old and new ends, and removing a wall re-evaluates the walls it was joined to, so
their ends square again. A joined end takes the joint's corners (`WallShape.trimStart/End`, applied
to the end quads) and draws its end face only above the other wall's top (two walls) or not at all
(a hub). Walls whose heights don't overlap don't join. The joint's lowest entity draws the hub
(`emitHub`): its top, its bottom and the sides no wall covers, in the chunk holding its middle.

An edit can now rebuild a joined neighbour's chunks besides the edited wall's own; the structure
test that checked "exactly the edited wall's chunks" checks "all of them, and otherwise only a
joined neighbour's".

### API sketch

```ts
wallFaces(points: ArrayLike<number>, edges: GraphEdge[], minArea?, tolerance?): WallFace[]
wallJoint(arms: JointArm[], miterLimit = 4): { corners, hub, order }
```

### Agent surface

None.

## Decisions

- **Joints only at shared end points.** Finding T-junctions in compile would mean splitting walls
  the host owns; the host already knows where it put the point.
- **The lowest entity owns the hub.** Deterministic, with no extra state.

## Acceptance criteria

- [x] Faces: a room sharing a wall, a T-junction loop, a partition, a broken loop, stubs, an arc,
      duplicate edges (faces.test.ts).
- [x] Joints: L, mixed thickness, in line, T, X, a sharp mitre (joints.test.ts).
- [x] Compile: L/T/X tops cover each point once; moving or removing a joined wall squares the
      other's end (joints-compile.test.ts).
- [x] A wall edit rebuilds its own chunks and otherwise only joined neighbours' (structure.test.ts).

## Open questions

- Openings that reach a joint (a door at a corner) keep a square end.
- Chunk ownership: a hub draws in the chunk holding its middle.
- Three or more walls at a point whose heights don't all overlap: each wall joins only the walls
  it overlaps, and leaves the hub to the lowest entity it sees. When that wall sees fewer walls,
  it may draw no hub, and the hub is missing.
