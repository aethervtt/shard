# Changelog

All engine packages share one version. During `0.x`, minor releases may change APIs;
patch releases preserve compatibility. The CLI is published with them from 0.4.0; the other apps
and the examples are not.

## 0.6.4 — 2026-12-10

- Audio: a streamed clip asks for CORS before its source is set, so a stream from another origin
  that allows it is heard instead of rendering as silence.
- Procgen: a record written to disk is moved into place whole, so a reader never finds it empty, and
  `flushStorage()` waits for record writes still in progress (#85).
- Examples: star-explorer no longer runs gameplay tests in CI or releases; it stays as the CLI's fixture
  project (#87).

## 0.6.3 — 2026-12-09

- Shadows: an app that draws only on demand keeps drawing until every shadow cascade has caught up
  with a moved light or camera, so a turned sun no longer leaves the far cascades stale (#83).

## 0.6.2 — 2026-12-08

The first published 0.6 release: everything under 0.6.1 and 0.6.0. Neither of those was published,
because the Release workflow's tests ran on a different runner image than CI and without Bun; it now
matches CI (#81).

## 0.6.1 — 2026-12-08 (not published)

Everything listed under 0.6.0, plus this fix.

- Structure: deleting a wall while walls are cut away or down no longer crashes the wall view with
  "Entity … is not alive", and a room opened by the deletion stops being cut in the same frame
  (#79).

## 0.6.0 — 2026-12-08 (not published)

Everything merged since 0.5.1. Eleven packages are new on npm: `characters`, `handles`, `hlod`,
`nature` (experimental), `partition`, `ragdoll`, `sky`, `vehicle`, `water`, `weather` and `wind`
(each under `@aethervtt/shard-`).

Changes that can break existing projects:

- Walls that share an end point are now cut to meet (0138): a mitred L, a T's stem stopping at the
  run's face, a hub at an X. Scenes with joined walls draw different geometry than in 0.5.1. A full
  structure build of the max fixture is about 9% slower; editing a wall costs the same.
- Multiplayer protocol version 2 (0113): 0.5.1 clients and servers don't connect to 0.6.0 ones.
- Wind moved to `@aethervtt/shard-wind` (0096): `scatter/Wind` stays one release as a view of
  `wind/Wind`; `applyWind`, `windMaterials` and `SWAY_WGSL` are gone, and material files that set the
  old wind fields load with them ignored.

Building (Aether's build mode):

- Stretchable meshes (0136): `stretchMesh` resizes per axis with rigid caps and a middle that
  stretches, tiles, or tiles then stretches; `StretchCache` shares one mesh per size. A `wedge`
  primitive for ramps.
- Shaped openings (0137): `Opening.shape` (round, segmental, pointed), `rise` and `leaves` (0 for an
  archway, 2 for a double door). Blockers still use the opening's bounding rectangle.
- Wall graph (0138): `wallFaces` finds the rooms of joined walls, `wallJoint` cuts their ends.
- Parametric stairs (0139): straight, L, U and spiral, with rails on open sides only. Pure
  geometry: no `Stairs` component, colliders or nav yet.
- Handles (0140, `@aethervtt/shard-handles`): arrows, double arrows, a move cross, a round button
  and turn rings, the same size on screen at any zoom, faint behind walls, drawn by
  `Handles.draw` and hit-tested (`hitHandles`, 44 px targets) and dragged (`dragHandle`: along an
  axis, in a plane, or about a normal) from the same list. Labels stay DOM.
- `Outline.fill`: where something hides an outlined surface, its silhouette fills with this colour,
  an x-ray. Outlines without one link the same WGSL as before.
- Part outlines (0141): an `Outline` on a `Wall`, `Opening`, `Floor` or `Roof` rings that part
  alone; `structurePartMesh` gives its geometry.
- A material per wall face (0142): `Wall.leftMaterial` and `Wall.rightMaterial` paint one side;
  tops, ends and reveals keep `material`.
- Walls up, cutaway or down (0143): `WallView` on a camera cuts the walls in front of the rooms to a
  low height as the camera orbits; `KeepWallUp` keeps one standing. Drawing only: colliders, nav
  and sight use the real walls.

Worlds:

- Water: oceans and lakes (0097), ocean waves (0098), rivers (0123); shared wind (0096).
- Terrain editing and layer normal maps (0104, 0105); generated terrain, holes, scatter fields and
  sweeps (0119–0122).
- Procedural trees (0095, experimental).
- Sky and time of day, clouds, volumetric fog, weather and surface weather (0130–0134), first
  visual pass.
- Streaming generated worlds from a server (0113), HLOD for streamed cells (0073).

Rendering:

- Toon shading and ink (0108); refracting materials (0129); `shard::shader_data` (0127).
- Shadow casters culled per cascade, cached static shadow layers, occlusion culling (0116).
- Generated LODs and compressed textures for imported models (0103, 0107).
- One rule for the camera that drives view-dependent work (0106).

Gameplay:

- Structure that blocks: colliders, nav gates, budgeted navmesh rebakes (0112); breaching (0114).
- Representation tiers for crowds (0115), ragdolls (0117), wheeled vehicles (0118).
- Characters: `moveAndSlide`, riders on moving platforms (0029). Particle bursts (0128).
- Net: replicate a Transform relative to a parent (0126).

Tools:

- `shard export` for the web, servers and Tauri desktop apps (0110, 0111).
- `UiTextInput.password`; sharp UI on PixelPerfect cameras.

Fixes: `collect()` no longer frees assets live entities draw; the wheel no longer reaches gestures
while the UI has the pointer; a wall shorter than an opening's sill no longer draws a piece taller
than itself.

## 0.5.1 — 2026-10-31

0.5.0 was tagged but never published: a star-explorer gameplay test timed out during release
validation, which ran every test on one runner. 0.5.1 contains everything listed under 0.5.0,
plus:

- The Release workflow runs the tests as CI does (four runners for the packages, a serial lane for
  the examples and playground) and publishes only after all of them pass.

## 0.5.0 — 2026-10-31 (not published)

UI effects (0094): HUD looks that used to need textures are now style fields, settable from themes
and state variants.

- Gradients: `gradient` (`linear` at `gradientAngle`, CSS degrees, or `radial`) from `background`
  to `gradientColor`, ramped over `gradientRange`. Equal values give a hard stripe.
- Cut corners: `cut` and `cutHeight` per corner, for chamfers, slanted ends, and diamonds. Borders,
  gradients, shadows, and images follow the shape.
- Drop shadows (`shadowOffset`, `shadowBlur`, `shadowSpread`, `shadowColor`), not drawn under the
  box, and additive glows (`glowBlur`, `glowSpread`, `glowColor`).
- UI text outlines (`outlineWidth`, `outlineColor`) and shadows (`textShadowOffset`,
  `textShadowSoftness`, `textShadowColor`).
- `QUAD_FLOATS` (`@aethervtt/shard-ui`) is now 44: UI quad records carry corner cuts, a second
  color, and effect parameters.

## 0.4.1 — 2026-10-29

The first complete release since 0.2.2. 0.3.0 was published partway (a transient npm provenance
error stopped it; deprecate it), and 0.4.0 was tagged but never published (a test teardown timed
out during validation). 0.4.1 contains everything listed under 0.4.0 and 0.3.0, plus:

- `shard test` gives setup and teardown hooks 60 s, like tests.
- The Release workflow skips versions already on npm and retries a failed publish once.

## 0.4.0 — 2026-10-28 (not published)

The `shard` command is on npm: `@aethervtt/shard-cli` (0093).

- `npx @aethervtt/shard-cli init my-game` makes a project pinned to this version; inside it,
  `npx shard <command>` runs every command (`dev`, `test`, `server`, `lobby`, `run --net`, …).
- `shard dev`, `shard docs` and `shard test` find the engine in any install layout (the repository,
  npm, pnpm) through `enginePackages` (`@aethervtt/shard-node`).
- Playwright is an optional peer of the CLI: only browser-driven commands need it.
- `commands()` and `sendEvent` work in apps without networking, so a multiplayer project's server
  systems run in a plain `shard run`.
- `pnpm release --check` installs the CLI from the tarballs and runs a project with it.

## 0.3.0 — 2026-10-28 (partially published)

50 packages, including three new ones: `net`, `net-websocket` and `net-webrtc` (each under
`@aethervtt/shard-`).

- Multiplayer (0086): transports behind one interface with seeded latency/loss simulation, a
  handshake that refuses mismatched builds, a tick clock, and an in-process test harness
  (`@aethervtt/shard-net/testing`).
- Replication (0087): a schema-derived binary codec in core (`createRowCodec`), net ids, acked
  deltas, server-side interest (owner, grid, team) and per-component redaction, a per-player
  bandwidth budget, and interpolation of remote entities.
- Commands, events and hidden information (0089): validated client commands answered by the
  server, per-recipient events, and per-player card zone views with placeholders (`cards/net`).
- Accounts and persistence (0090): async `accept` with the peer's account, and load/spawn/
  capture/store player hooks that save every player when the server stops.
- Peer to peer (0091): WebRTC data channels with a truly unreliable channel, a lobby with room
  codes and signaling, and `startHost` for hosting from a browser.
- Multiplayer projects (0092): `project.net(...)`, `buildApp({ display: false })` without a GPU,
  and `loadHeadlessCode` for servers and headless clients.
- Runtime: `FixedTime.tick` and `FixedTime.rate`, and `intervalRunner` for servers and hosts.

## 0.2.2 — 2026-10-19

- Break the audio music/checkpoint initialization cycle without changing schema identity (0085).
- Reset cached dice presentation fade/result state, and restore the WebGL2 default draw buffer
  when presenting resized/shared surfaces (0085).
- Support OpenType's CommonJS and ESM exports, ship statically discoverable Basis assets, fix
  ETC1S quality, and keep Node codec imports outside browser bundles through a conditional host
  entry. WebP uses its fully specified module path; noise uses the same host boundary (0085).
- Advance timed on-demand presentation clocks by elapsed time while keeping fixed-step wake
  behavior. Existing `App.update(delta)` callers retain their timing (0052, 0085).
- Exercise packed packages in Node/Bun, Vite, webpack and Next, including browser codecs,
  transparent shared surfaces and dice workers. Ship Vite module-worker setup instructions (0085).

## 0.2.1

- Preserve and relocate the text package's reference to its bundled `opentype.js` declarations
  in emitted `.d.ts` files. Strict TypeScript consumers of text, dice, cards, and related APIs no longer need
  to supply an additional ambient declaration (0056).
- Expand the packed consumer's declaration check to cover audio, the audio editor and preview,
  cards, dice, effects, scatter, and text, in addition to the renderer example (0056).

## 0.2.0 — 2026-10-18

47 packages, including five new packages: `audio-editor`, `audio-preview`, `cards`, `effects`,
and `scatter` (each under `@aethervtt/shard-`).

- Scatter, foliage, and procedural meshes (0045); heightfield terrain with incremental baking,
  streaming, physics, navigation, and scatter integration (0071).
- CPU, GPU, worker, and asset profiling (0074), named performance budgets and scenario captures
  (0075), and post-processing/render-pass performance improvements.
- Cards and decks with PBR materials and extensible foil finishes (0076).
- Authored audio events, parameters, preparation, and voice ownership (0077); mixers, inserts,
  sends, snapshots, and acoustics (0078); adaptive music, preview, and export (0079).
- Embeddable audio authoring panels with host-owned assets and persistence, light/dark themes,
  and layouts that support 300 px docks (0080). The editor remains an early version.
- Reusable effect sequences with preparation, binding, and cancellation (0081), trails and beams
  (0082), and projected color decals on rigid mesh receivers (0083).
- Authored dice impact, entrance, and result audio with parameter-driven layers and independent
  mixing, while retaining procedural defaults (0084).

Upgrade all installed Shard packages together. Review each feature's spec and package documentation
when upgrading from 0.1.0; this release does not promise API compatibility with 0.1.x.

## 0.1.0 — 2026-10-07

42 packages. Specs 0057–0070, including the WebGL2 baseline backend (0064).
Ten packages first published: `controls`, `dice`, `fog`, `gpu-webgl2`, `grid`, `mirror`, `scenes`,
`structure`, `vector`, and `verify`.

## 0.0.1 — 2026-09-28

Initial public engine packages and modular JavaScript/declaration packaging (0056).
