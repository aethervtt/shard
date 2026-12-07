# 0139 — Parametric stairs

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-structure`
- **Depends on:** none

## Context

A build mode (Aether's scene editing; the build-lab prototype on `prototype/build-lab`, not merged)
needs stairs a player drags out and resizes like any other shape: a total rise, a run and a width,
straight or turning, with railings where they belong. What's drawn has to be what a token climbs,
and a rail must not stand where a wall already is.

## Goals

- Straight, L, U and spiral stairs from a few numbers: width, rise, run, turn, target step height,
  and a spiral's sweep.
- Whole steps: the count rounds the rise to a target step height (0.18 m by default, at least 2).
- One layout drives the mesh, the walking height and the rails.
- Rails on open sides only. The host says which edges a wall stands along; each open side gets one
  continuous rail through landings.
- A U with a well (an open gap between its flights) or a solid core between them.

## Non-goals

- A `Stairs` component in the structure compile. The host places the meshes and reads the walking
  height; colliders, nav and level links for stairs aren't built here.
- Winders (turning treads on an L or U), more than one landing, and curved flights other than the
  spiral.
- Materials per part: the result is two meshes, steps and rails.

## Design

`stairsLayout(spec)` lays treads out in a local frame: the first step's front edge centred on the
origin, climbing along +x, width across z, y up; a left turn goes toward −z. A straight flight is
one run of treads. An L is two flights with a square landing between them. A U is two flights with
a landing across both, the second flight coming back alongside the first, `well` metres apart. A
spiral is ring-sector treads round a column, `sweep` degrees in all (270 by default). The layout
gives the treads, the flights, the bounds and where you step off at the top. `stairsHeightAt`
reads the walking height at a local point from it.

`stairsMesh(spec, layout, { blocked })` builds the steps as solid blocks (spiral treads as 6 cm
slabs round a 0.12 m column) and the rails. `stairsEdges` lists the edges a rail could run along,
per side, bottom to top, each with its outward normal. The host tests them against its walls and
answers `blocked(edge, index)`. `railings: 'auto'` (the default) rails every edge not blocked;
`both`, `left`, `right` and `none` force it. A rail's top is `RAIL_HEIGHT` (0.9 m) over the line
through the nosings, level across a landing, easing up into the next flight over one tread. It is
mitred at corners and stops at the top nosing. Newels stand at its ends and turns, and balusters
fill between them.

A U whose well is narrower than `MIN_WELL` (0.1 m) has a solid core: a capped balustrade on each
side, each at its own flight's rail height (`stairsCore`). A U with a well gets an inner rail
wrapping it instead. A spiral's only rail is its outer edge; the column is the inner one.

### API sketch

```ts
stepCount(rise, stepRise = 0.18): number
stairsLayout(spec: StairsSpec): StairsLayout
stairsHeightAt(layout, x, z): number | undefined
stairsEdges(spec, layout?): StairEdge[]
stairsRails(spec, layout?, { blocked }?): RailRun[]
stairsCore(spec, layout?): StairCore | undefined
stairsMesh(spec, layout?, { blocked }?): { steps: MeshData; rails: MeshData | null }
```

### Agent surface

None yet: pure functions over plain numbers.

## Decisions

- **Pure geometry first.** A build mode needs the layout and meshes now; a component in compile
  can follow once a game needs stairs in scene files.
- **The host answers "is there a wall here".** Stairs don't know the scene; edges with outward
  normals are enough for any host to test against its own walls.

## Acceptance criteria

- [x] Step counts round to the target and never go below 2 (stairs.test.ts).
- [x] Straight, L, U and spiral layouts: equal steps, the turn's direction, the top a full rise up.
- [x] Meshes for every kind; no rails when asked for none.
- [x] An L in a corner is railed on its open side only, unbroken round the landing; its outer rail
      runs level across the landing.
- [x] A U with no well has a solid core and one outer rail; the core is a balustrade on each side,
      never higher than the top floor plus a rail. A U with a well has an inner rail across the landing.
- [x] Straight stairs between two walls get no rails; a spiral's rail is on its outer edge only.

## Open questions

- A `Stairs` component, with colliders, nav links between levels and a cutout in the floor above.
- Winders, and landings at any step.
