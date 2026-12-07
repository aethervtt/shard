# Roadmap

Each milestone ends with something you can run. Specs are numbered in the order they're
expected to land; numbers are reserved when a spec is drafted, not before.

## M1 — Core loop

The engine skeleton, fully headless and tested.

| Spec | Title | Status |
|---|---|---|
| [0001](0001-ecs-core.md) | ECS core | implemented |
| [0002](0002-component-schema.md) | Component schema and reflection | implemented |
| [0003](0003-app-plugins-scheduler.md) | App, plugins, and scheduler | implemented |
| [0004](0004-math-transforms.md) | Math, transforms, hierarchy propagation | implemented |

## M2 — First pixels, the engine's way

A spinning PBR-lit cube driven by ECS, in the playground and in Studio.

| Spec | Title | Status |
|---|---|---|
| [0005](0005-gpu-render-graph.md) | GPU layer and render graph | implemented |
| [0006](0006-wgsl-modules.md) | WGSL module system (imports, defines, hooks) | implemented |
| [0007](0007-forward-renderer.md) | Cameras, meshes, basic forward renderer | implemented |
| [0008](0008-input.md) | Input and action maps | implemented |

## M3 — The agent loop

An agent builds a scene without writing engine code: it edits files, validates them, runs
headless, and checks screenshots.

| Spec | Title | Status |
|---|---|---|
| [0009](0009-project-format.md) | Project format (`shard.json`, layout, generated agent docs) | implemented |
| [0010](0010-scene-files.md) | Scene files (validation, load/save, presets, procedural refs) | implemented |
| [0011](0011-protocol.md) | Inspection and control protocol | implemented |
| [0012](0012-cli.md) | Headless CLI and gameplay tests | implemented |
| [0013](0013-mcp-server.md) | MCP server | implemented |

## M4 — Assets

| Spec | Title | Status |
|---|---|---|
| [0014](0014-asset-database.md) | Asset database (GUIDs, `.meta`, cache, invalidation, hot reload) | implemented |
| [0015](0015-gltf-loader.md) | glTF/GLB loader | implemented |
| [0016](0016-textures.md) | Textures (KTX2 pipeline, fallback, material slots, previews) | implemented |
| [0017](0017-user-scripts.md) | User scripts: bundling and hot reload | implemented |
| [0103](0103-generated-lods.md) | Generated LODs for imported meshes (seams kept, skinned and morphed, sizes from error) | implemented |
| [0107](0107-model-texture-compression.md) | Compressed textures for imported models (per-model Basis and size cap, modes by role) | implemented |

## M5 — Renderer v1

A frame that looks finished: lights by the hundred with shadows, HDR with image-based lighting and a
sky, custom materials, a deferred path, post-processing, 2D, text, particles, and the debug tools an
agent needs to see what's on screen.

| Spec | Title | Status |
|---|---|---|
| [0018](0018-lights-shadows.md) | Lights and shadows (point, spot, clustered Forward+, cascaded shadows) | implemented |
| [0019](0019-hdr-ibl-sky.md) | HDR, tonemapping, image-based lighting, and sky | implemented |
| [0020](0020-extensible-materials.md) | Extensible materials | implemented |
| [0021](0021-deferred.md) | Deferred rendering path (G-buffer, per-camera forward/deferred) | implemented |
| [0022](0022-instancing-culling-lod.md) | Instancing, GPU culling, and LOD | implemented |
| [0023](0023-post-processing.md) | Post-processing (bloom, auto exposure, DoF, motion blur, TAA, SSAO, fog, grading) | implemented |
| [0024](0024-2d.md) | 2D: sprites, atlases, tilemaps | implemented |
| [0025](0025-text.md) | Text rendering (MSDF) | implemented |
| [0026](0026-particles.md) | GPU particles | implemented |
| [0128](0128-particle-bursts.md) | One-off particle bursts (`emitParticles` at a point along a direction; an effect's bursts share one simulation) | implemented |
| [0027](0027-debug-draw-picking.md) | Debug drawing and picking | implemented |
| [0039](0039-2d-lighting.md) | 2D lighting and shadows (normal maps, occluders, soft shadows) | implemented |
| [0101](0101-screen-space-reflections.md) | Screen-space reflections (Hi-Z trace, stochastic GGX, fed into lighting; shared Hi-Z; water uses it) | draft |
| [0102](0102-reflection-probes-planar.md) | Reflection probes (baked and realtime, box-projected, local ambient) and planar reflections | draft |
| [0108](0108-toon-ink.md) | Toon shading and ink (banded lighting and comic lines per camera; skinned and nested outlines) | draft (built) |
| [0135](0135-mesh-blend.md) | Mesh blending (seams between intersecting meshes and terrain blended in the G-buffer before lighting; IDs by overlap colouring; deferred cameras) | draft |
| [0109](0109-parameter-time-and-speed.md) | Graph states placed by a parameter (distance-matched locomotion; parameter playback rate) | draft (built) |

## M6 — Gameplay systems

Things that move, collide, animate, make noise, and remember: physics and a character that walks
around a planet, prefabs and data assets for reuse, skeletal animation with graphs and IK, audio,
UI, navigation, and saves. Each one exposes its state to agents as data.

| Spec | Title | Status |
|---|---|---|
| [0028](0028-physics.md) | Physics 3D and 2D (Rapier) | implemented |
| [0029](0029-character-controller.md) | Character controller (slopes, steps, spherical gravity) | implemented |
| [0118](0118-vehicles.md) | Wheeled vehicles (suspension, slip-curve tires, drivetrain and gearboxes, surfaces, assists, audio and effect hooks, seats, driver-owned networking, `vehicle gen` and `vehicle test`) | draft (built) |
| [0030](0030-prefabs.md) | Prefabs, overrides, and variants | implemented |
| [0031](0031-data-assets.md) | Data assets (project-defined types, variants) | implemented |
| [0032](0032-skeletal-animation.md) | Skeletal animation (skinning, clips, blending, masks, morph targets, root motion) | implemented |
| [0033](0033-animation-graphs.md) | Animation state machines and blend spaces | implemented |
| [0034](0034-ik-retargeting.md) | IK, bone attachments, and retargeting | implemented |
| [0035](0035-audio.md) | Audio (Web Audio, spatial, buses, headless voices) | implemented |
| [0036](0036-ui.md) | UI and HUD (flexbox, themes, world-anchored) | implemented |
| [0094](0094-ui-effects.md) | UI effects (gradients, shadows, glow, cut corners, text outlines) | accepted |
| [0037](0037-navigation.md) | Navigation (grid A*, navmesh, agents) | implemented |
| [0038](0038-save-settings-localization.md) | Save/load, settings, and localization | implemented |
| [0077](0077-audio-events-runtime.md) | Audio events, shared parameters, reliable playback, sessions and residency | implemented |
| [0078](0078-audio-mixing-acoustics.md) | Audio mixers, snapshots, effects, reverb zones and bounded acoustics | implemented |
| [0079](0079-adaptive-music.md) | Adaptive music (synchronized stems, transport, transitions and stingers) | implemented |

Audio expansion starts with 0077's runtime corrections, then its preparation/session/event layer.
0078 and 0079 independently build on 0077; neither requires the procedural-world work. 0050
reuses their shared parameters, mixer and preview facilities for soundscapes. The intended users
include Aether/embedded applications and ordinary 2D/3D games as well as the proof project.
See the [audio audit and research](research/audio-system-2026-10-17.md) for current capabilities,
baseline gaps, primary sources and validation limits. The completed contracts and measured
acceptance evidence are mapped in [the implementation checklist](research/audio-implementation-checklist.md).

## M7 — Procedural generation and large worlds

| Spec | Title | Status |
|---|---|---|
| [0040](0040-large-world-coordinates.md) | Large-world coordinates (grids, floating origin, f64 helpers) | implemented |
| [0041](0041-noise.md) | Noise library (graphs as data, WASM kernel, WGSL codegen, worker pool) | implemented |
| [0042](0042-generators.md) | Generators as assets (seeded, cached by input hash, previews) | implemented |
| [0125](0125-procgen-record-store.md) | Generated records that keep (gzipped on disk and in storage, a storage ledger with LRU eviction across reloads, persistent browser storage) | draft (built) |
| [0043](0043-planet-terrain.md) | Planet terrain (cube-sphere, quadtree LOD, GPU chunks, biomes, streaming) | implemented |
| [0044](0044-atmosphere.md) | Atmosphere scattering (Hillaire LUTs, aerial perspective, any altitude) | implemented |
| [0045](0045-scatter-foliage-procedural-meshes.md) | Scatter, foliage, and procedural meshes | implemented |
| [0122](0122-profile-sweep.md) | A profile swept along a spline (`MeshBuilder.sweep`: roads, kerbs, fences, rails, decks on 0071's curve) | draft (built) |
| [0046](0046-star-systems-galaxy.md) | Star systems and galaxy generation | accepted |
| [0047](0047-small-bodies.md) | Small bodies (asteroids, belts, rings, comets) | accepted |
| [0048](0048-creatures.md) | Creatures (body plans, procedural locomotion, behavior, fauna) | accepted |
| [0049](0049-clouds-weather.md) | Clouds and weather (volumetric clouds, timeline weather, precipitation) | superseded by 0130–0134 |
| [0050](0050-soundscapes.md) | Soundscapes and procedural audio | accepted |
| [0051](0051-render-scale.md) | Render scale and dynamic resolution (high-DPI displays) | implemented |
| [0071](0071-heightfield-terrain.md) | Heightfield terrain (layer stack baked to pages, shared quadtree, streamed pages, heightfield colliders) | accepted |
| [0104](0104-terrain-editing.md) | Terrain editing at runtime (sculpt and paint delta layers, brushes and shapes, undo, saves, leaf rebakes, events, ray cast, preview) | draft (built) |
| [0119](0119-generated-terrain.md) | Terrain from code, baked near players (registered generators for heights and weights on the worker pool; near bakes: pages where the camera and anchors need them, coarse levels from the generator; `terrainSource`) | draft (built) |
| [0120](0120-terrain-holes.md) | Terrain holes (a generator's mask in the control pages' hole bits; masked drawing, trimesh collider tiles, nav gaps, queries) | draft (built) |
| [0121](0121-scatter-fields.md) | Scatter fields from code (a terrain generator's density and exclusion fields thin props and foliage) | draft (built) |
| [0105](0105-terrain-normal-maps.md) | Terrain layer normal maps (planar and triplanar, one table texture so baseline keeps 16) | draft (built) |
| [0106](0106-view-camera.md) | The view camera (one rule for the camera terrain, water, particles and shadows follow; offscreen cameras opt in) | draft (built) |
| [0072](0072-world-partition.md) | World partition and streaming (cells as scene files, streaming sources, diffs for unloaded cells) | accepted |
| [0073](0073-hlod.md) | HLOD (runtime merged proxies for streamed cells with part-size LODs, region meshes for near structure; offline merged and baked proxies for file cells, after 0072's importer) | accepted (part 1 built) |
| [0113](0113-streamed-generated-worlds.md) | Streamed generated worlds (cells from generators, per-cell deltas, server-driven loading, detail levels, replication by cell) | accepted (built) |
| [0116](0116-shadow-casters-occlusion.md) | Shadow casters that matter, occlusion culling, and shadow-only visibility (per-cascade caster culling, cached static layers under dynamic casters, structure shadow proxies and arena, CPU occluders on both tiers) | accepted (built) |
| [0095](0095-procedural-trees.md) | Procedural trees (EZ-Tree port in an experimental `nature` package, species assets, GLB export) | implemented |
| [0096](0096-shared-wind.md) | Shared wind (`Wind` in m/s, `windAt` on CPU and GPU, zones, synced changes) | implemented |
| [0127](0127-shader-data.md) | Shader data (1024 vec4 slots a game rewrites each frame for its materials, beside wind's globals; every pass, both tiers) | implemented |
| [0097](0097-water-bodies.md) | Water bodies and surface (ocean, lakes, spline rivers, tanks; water as a volume; masks; `waterAt`) | draft (part 1 built; rivers as 0123) |
| [0123](0123-rivers-near-bodies.md) | Rivers and water bodies chosen by distance (open-spline rivers with flow and mouths, flow-advected ripples, every body in `waterAt`, the 64 nearest drawn) | draft (built) |
| [0129](0129-refracting-materials.md) | Refracting material types (drawn after the opaque copy and reading it; in the depth and normals ink and SSAO read) | draft (built) |
| [0098](0098-ocean-waves.md) | Ocean waves (JONSWAP FFT cascades on both tiers, foam, shores, CPU evaluator, tick-synced) | implemented (shoaling open) |
| [0099](0099-underwater.md) | Underwater and water optics (per-pixel waterline, fog, Snell's window, caustics, light shafts, aquariums) | draft |
| [0100](0100-water-interaction.md) | Water interaction (buoyancy, Kelvin wakes, interaction foam, spray) | draft |

Water lands in order: 0096 (wind, which trees and grass read too), 0097 part 1 (oceans and lakes,
the opaque copy it adds to the renderer, `waterAt`; built), 0098 (built), 0097 part 2 (rivers, volumes and
sides, masks, shore foam), then 0100 and 0099, each an opt-in plugin of `@aethervtt/shard-water`. 0099 and 0100 only need 0097; with 0098 they also use its waves and foam.

Generated regions (Risen's ADR 0009) land in the order they block it: 0119 (terrain from a
generator, baked near players), 0120 (holes for basements, from the same generator), 0121 (scatter
kept off roads, pads and water by its fields), 0122 (road and fence meshes swept along the same
splines), 0123 (rivers, and any number of lakes). Their measurements at 20 × 16 km are in
[research/regions-terrain-2026-11-15.md](research/regions-terrain-2026-11-15.md).

Open worlds land in order: 0071 (terrain), 0072 (partition, its always scene holds the terrain),
then 0073 (HLOD over the partition's cells). 0113 builds 0072's runtime first, for generated cells
streamed by a server; 0072's file cells and tools plug into it. 0116 makes a streamed town
affordable to draw: shadows that cost only what changes or shows, and occlusion at street level.
0073 lands in two parts: runtime proxies for 0113's far cells (and region meshes for near
structure) first, then offline proxies for file cells once 0072's importer loads them; `baked`
uses 0045's simplifier. 2D streaming (a metroidvania's rooms) is noted in
0072's open questions and gets its own spec when a 2D project needs it.

## Sky and weather

A drop-in outdoor sky in the spirit of Unreal's Ultra Dynamic Sky: a clock, a sun and moon that
light the scene, interchangeable cloud renderers, fog that light shafts through, and weather that
drives all of it, down to wet roads and snowy roofs. It replaces 0049; planet-wide weather and
clouds from orbit come later, on the same cloud field.

| Spec | Title | Status |
|---|---|---|
| [0130](0130-sky-time-of-day.md) | Sky and time of day (a tick-derived clock, sun and moon lights with shadow handover, real sun and moon, stars, aurora, sky modes, gradient color mode, the `weather` demo) | draft (visual pass built) |
| [0131](0131-clouds.md) | Clouds (one cloud field drawn as volumetric, voxel, static, 2D or aurora; a cloud map for spatial coverage; cloud shadows; clouds in the IBL; Toon bands) | draft (visual pass built) |
| [0132](0132-volumetric-fog.md) | Volumetric fog (froxels lit by shadowed sun, moon and local lights; `FogVolume`; seamless with `Fog`; analytic baseline) | draft (visual pass built) |
| [0133](0133-weather.md) | Weather (channels and presets, schedules and random climates with seasons, deterministic commands, zones and storms, precipitation under cover, lightning, wind, audio parameters, shelter) | draft (visual pass built) |
| [0134](0134-surface-weather.md) | Surface weather (wetness, puddles and ripples, snow and dust on every built-in material through one field; `shard::weather` for custom ones) | draft (visual pass built) |

The first visual pass of all five is built: clock, sun, moon and stars; volumetric and 2d clouds
with cloud shadows; volumetric fog; weather with presets, climates, seasons, schedules, forecasts,
zones, rain with splashes, snow, lightning and audio parameters; and surface weather on every
standard material. Each spec's "As built" lists what's still to come, chiefly:

- **Storms** (0133): moving storm cells with their own weather, seen from afar as a dark cell on
  the horizon (they register in 0131's cloud map) before they arrive.
- Static, voxel and volumetric-aurora cloud modes (0131); the `space` mode and `gradient` color
  mode (0130); the WebGL2 paths of all five.
- The GPU top-down weather mask and 0069 sky visibility for shelter (0133, 0134), and the
  per-material `weather` field and terrain layers (0134).

## M8 — Proof project: No Man's Sky-style explorer

An agent builds it end to end from generators: a seeded galaxy, star systems, planets you can land
on and leave, procedural flora and creatures, a ship, a scanner, and a HUD.

## M9 — Export

Web build, desktop bundles, profiler in Studio. Mobile via Tauri, untested and non-blocking.
0074 is the engine side of the profiler. It has no dependency on the rest of M9 and can land any
time, before 0071–0073 if their streaming budgets should be checked against its spans.
0075 runs alongside it in two parts. Part A doesn't need 0074: the machines and budgets files,
`budget(key)`, converting literals and spec references, and ablation (it reads `gpu:frame`, which
exists). Part B waits for 0074: scenario tests over captures, `perf.budgets`, the overlay's
slices, and foliage adapting to its slice. 0074's automatic span names are the contract between
them: budget keys are span names.

| Spec | Title | Status |
|---|---|---|
| [0074](0074-profiler.md) | Profiler (spans, captures with attributed worst frames, Chrome traces, borrowed sampling) | implemented |
| [0075](0075-performance-budgets.md) | Performance budgets (named machines, scenario frame slices, unit costs, ablation on tile GPUs) | accepted |
| [0110](0110-export.md) | Export (static web builds, asset packs, server builds) | accepted |
| [0111](0111-desktop-shells.md) | Desktop shells (developer-owned Tauri and Electron apps, tauri-plugin-shard, the game server as a Bun sidecar) | accepted |

0110 is the export: a static web build first, then the game server and asset packs. 0111 wraps
that web build in Tauri and Electron shells.

Not yet specced: **desktop-only game code**. A game that calls its own desktop commands (the
developer's Rust commands, their sidecars) has nowhere to put that code without breaking its web
export, since game scripts are one bundle for every target. It needs entries per target (web,
server, desktop) that the export picks between, designed across all three; until then it stays
out of 0111's scope.

Not yet specced: **desktop and multiplayer project setup**, after 0111. `shard init` makes one
game project; a desktop app comes later, from `shard export --target tauri --init`. Three parts:
`shard init --desktop` (0111's scaffold at init, plus scripts and the Tauri CLI); a workspace
layout for the shape real multiplayer games take (`apps/game`, `apps/server` on Bun switching
between `openExportGame` from an export and `loadHeadlessCode` from source, `apps/desktop` bundling
that server as its sidecar); and a desktop dev loop, `tauri dev` on `shard dev`'s hot-reloading
page, which needs the dev page to use the plugin's storage and local server inside the window,
with `shard server` standing in for the sidecar.

## E1 — Embedding: Aether

Shard as a guest inside a host application: Aether (a VTT) moves its dice, and then its table,
off three.js. This runs alongside M8. Order: 0052, 0053 and 0061 first (the embedding
foundations), then 0054 dice with 0063. The table follows: 0055, 0057, 0060, 0058, 0059. 0056 and
0062 measure the result throughout. The Aether adapter that maps its documents onto these lives in
Aether. Already done outside a spec: `Camera3d.active` (0007) and `probeWebGpu` (0061). The WebGL2
fallback (0064) ran in parallel, in three stages, without blocking the WebGPU replacement. Tabletop
shaders read engine data through its `@data` declarations. Dice entrances and screen
effects (0065) build on 0054 and 0063 once 0054 is implemented. Structure grows after 0055: curved
walls (0066) and groups (0067), then surface variation (0068), per-view visibility and cutaways
(0070), and interior lighting (0069). Cards (0076) add decks, interaction and extensible foil
finishes alongside dice; they reuse the embedding, material and gesture foundations and do not
depend on the structure or open-world work. Aether's build mode adds stretchable furniture (0136),
shaped openings (0137), the wall graph (0138), stairs (0139), on-object handles (0140), outlines of
one part (0141), a material per wall face (0142) and walls up, cutaway or down (0143).

| Spec | Title | Status |
|---|---|---|
| [0052](0052-embedding.md) | Embedding (transparent surfaces, shared devices, on-demand frames, teardown) | implemented |
| [0053](0053-deterministic-physics-tracks.md) | Deterministic physics and recorded tracks (worker, cancellation) | implemented |
| [0054](0054-dice.md) | Dice (definitions, layouts, skins, tracks, landing on a supplied result) | implemented |
| [0055](0055-host-scenes-structure.md) | Host-driven scenes and incremental structure (mirror, chunks, upload accounting) | implemented |
| [0056](0056-modular-builds-size.md) | Modular builds and size budgets (no import side effects, feature plugins, three baseline) | implemented |
| [0057](0057-tabletop-layers.md) | Tabletop layers (ground bands, render layers, grids, vector shapes, outlines) | implemented |
| [0058](0058-projected-fog.md) | Projected fog (ordered regions, feathered masks, world-space composite) | implemented |
| [0059](0059-tabletop-tilemaps.md) | Tilemaps on the tabletop, and diffable tile data | implemented |
| [0060](0060-camera-controls-gestures.md) | Camera controls, gestures, and object drag | implemented |
| [0061](0061-ownership-recovery.md) | Ownership and failure recovery (owners, fallbacks, health) | implemented |
| [0062](0062-browser-verification.md) | Browser captures, approvals, and performance records | implemented |
| [0063](0063-lens-fields.md) | Screen-space lens fields (bounded post displacement from published fields) | implemented |
| [0064](0064-webgl2-fallback.md) | WebGL2 fallback and the baseline tier (one API, backend chosen at startup; staged, off the critical path) | implemented |
| [0065](0065-dice-entrances.md) | Dice entrances and screen effects (a result arriving through a host scene instead of a tumble; typed effects the table draws) | implemented |
| [0066](0066-curved-walls.md) | Curved walls and structure materials (arcs, Béziers, one subdivision for drawing and barriers; textured, normal-mapped walls) | implemented |
| [0067](0067-structure-groups.md) | Structure groups: levels, roofs and cutouts (hide a level or a roof without a rebuild; stairwells, hatches, skylights) | implemented |
| [0068](0068-surface-variation.md) | Surface variation and contact shade (repetition-breaking variation any material can use; noisy fake AO where walls meet walls and floors) | implemented |
| [0069](0069-interior-lighting.md) | Interior lighting (sky visibility from the plan, spill through openings, lights blocked by walls) | implemented |
| [0070](0070-view-visibility-cutaways.md) | Per-view visibility and cutaways (hide entities from one camera; cut roofs and walls open around reveal points) | accepted |
| [0136](0136-stretch-meshes.md) | Stretchable meshes (a 3D nine-slice: rigid caps, a middle that stretches, tiles or tiles then stretches; a size-keyed cache; a wedge primitive) | draft (built) |
| [0137](0137-shaped-openings.md) | Shaped openings (round, segmental and pointed heads, archways and double doors from one outline; cut at the wall's top, never squashed) | draft (built) |
| [0138](0138-wall-graph.md) | Wall graph: rooms as the faces of joined walls, and walls cut to meet cleanly (mitred L, flush T, X hubs) | draft (built) |
| [0139](0139-stairs.md) | Parametric stairs (straight, L, U and spiral; landings; rails on open sides only, a U's well or solid core; walking height from the same layout) | draft (built) |
| [0140](0140-handles.md) | Handles (arrows, crosses, buttons and rings at a constant size on screen, faint behind walls, hit-tested and dragged from the list that draws them; an x-ray fill for outlines) | draft (built) |
| [0141](0141-part-outlines.md) | Part outlines (an Outline on one wall, opening, floor or roof rings that part alone, through a proxy of its own geometry) | draft (built) |
| [0142](0142-wall-face-materials.md) | A material per wall face (paint the left or right side of a wall; tops, ends and reveals keep the wall's) | draft (built) |
| [0143](0143-wall-view.md) | Walls up, cutaway or down (a camera's WallView: walls in front of the rooms cut low as the camera orbits, from the wall graph's rooms) | draft (built) |
| [0076](0076-cards.md) | Cards and decks (front/back art, sizes, masked extensible foil, instanced layouts, picking and optional tilt) | draft |
| [0080](0080-audio-editor.md) | Embeddable audio editor (DOM panels, event/mixer/music authoring, isolated previews, host storage and Studio integration) | implemented |

0080 builds on implemented audio specs 0077–0079. Its independent browser widget and panels
serve websites, Aaether and Studio without a renderer dependency. It adds an optional visual
client to the existing text/API authoring model, including Studio's platform-backed project adapter.
See the [acceptance evidence](research/audio-editor-implementation-checklist.md) for browser, native,
accessibility, audio, lifecycle and performance results.

## Reusable presentation

| Spec | Title | Status |
|---|---|---|
| [0081](0081-effect-sequences.md) | Effect sequences: owned targets, field tracks, animation, particles, audio and lifecycle | implemented |
| [0082](0082-trails-beams.md) | Trails and beams: bounded ribbon history, endpoint bindings and visual sequence tracks | implemented |
| [0083](0083-projected-decals.md) | Projected decals: rigid receiver meshes, masks, clipping and fade | implemented |
| [0084](0084-dice-authored-audio.md) | Authored dice audio: event bindings, parameters, host assets and roll ownership | implemented |

0081 composes existing runtimes with host catalog assets and deterministic timeline decisions.
Its [implementation evidence](0081-effect-sequences.md#as-built-and-evidence) includes real
WebGPU/WebGL2 spell captures, measured audio, cleanup assertions and hosted performance results.


A visual timeline editor, particle-generated ribbons, deformed/PBR decals and production export follow separately.

## Published consumers

| Spec | Title | Status |
|---|---|---|
| [0085](0085-published-consumer-compatibility.md) | Aether migration regressions and installed-package gates | draft |

## N1 — Multiplayer

One networking layer for very different games: validated turns with hidden hands, MMO-style state
filtered per player, predicted shooters, and co-op hosted by a player. The authority is always a
Shard app running the game's scripts; transports and lobby services are swappable underneath it.

| Spec | Title | Status |
|---|---|---|
| [0086](0086-networking.md) | Networking foundations (transports, sessions, roles, ticks, test harness) | accepted |
| [0087](0087-replication.md) | Replication (binary codec, net ids, deltas, interest and redaction, interpolation) | accepted |
| [0088](0088-prediction-reconciliation.md) | Prediction, reconciliation, and lag compensation | accepted |
| [0089](0089-net-commands-hidden-info.md) | Net commands, events, and hidden information (cards, dice) | accepted |
| [0090](0090-net-accounts-persistence.md) | Net accounts and player persistence (async accept, join/leave hooks) | accepted |
| [0091](0091-p2p-webrtc-host.md) | Peer-to-peer sessions (WebRTC transport, lobby and signaling, host mode) | accepted |
| [0092](0092-multiplayer-projects.md) | Multiplayer projects (project net config, `shard server`, `run --net`, coin-rush example) | accepted |
| [0093](0093-published-cli.md) | Published CLI (`@aethervtt/shard-cli` on npm, engine found in any install layout) | accepted |
| [0112](0112-structure-blocking.md) | Structure that blocks (headless structure model, colliders, structure as a nav source, door gates and filters, budgeted incremental rebakes, targeted replans) | implemented |
| [0114](0114-breaching.md) | Breaching (filters that plan through shut gates at a cost, NavGateBlocked, breachable walls and barricades, slots for hordes at a gate) | implemented |
| [0115](0115-representation-tiers.md) | Representation tiers (near, mid, far and off characters; composed characters and builds; flat and baked poses; movement tiers and flow fields; hordes past replication) | accepted |
| [0117](0117-ragdolls-physical-animation.md) | Ragdolls and physical animation (ragdoll assets, partial hit reactions, knockdowns and get-ups, frozen corpses, bone hit tests, capped for crowds) | accepted |
| [0126](0126-relative-transforms.md) | Transforms replicated relative to a parent (anchors named by key on every machine, poses in their space composed with the client's own platform, eased changes of space) | draft (built) |

Phase 1 is 0086, 0087 and 0089 (built; `host` and a few items each spec marks as not built
wait): enough for turn-based card games and MMO-style state sync. 0088 follows. Later specs, designed for but not drafted: WebRTC transport and host migration, a world
snapshot for lockstep and rollback, line-of-sight interest for shooters, zone sharding, and a
dedicated-server command and export.

0112 is for server-authoritative open-world games with destructible buildings, like Project
Zomboid. It needs only the implemented structure (0055, 0066, 0067) and nav (0037). It amends
0037's poly flags, gather and repath rule, and splits 0055's structure plugin into a render-free
model and its consumers.
