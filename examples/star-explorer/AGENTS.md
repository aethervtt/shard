<!-- shard:generated -->
# star-explorer

A [Shard](https://github.com/) project. The engine is data-first: scenes are JSON validated against
component schemas, game code is ECS (components, systems) in `scripts/`.

## Commands

```sh
shard validate --json     # manifest, assets, scenes: every error with a path
shard import --json       # import new and changed asset files
shard mv <from> <to>      # move an asset and rewrite references to it
shard tiles read <map>    # tilemap cells as rows; tiles edit <map> --cell x,y=name
shard run --frames 600    # headless run
shard profile --frames 600  # capture spans: the worst frames and what grew in them
shard screenshot scenes/main.scene.json --out shot.png
shard test --json         # gameplay tests in tests/
shard check --json        # type-check scripts: file, line, column
shard gen <generator> --seeds 1-9 --out sheet.png   # preview a generator's outputs
shard dev                 # play it in a browser; saves hot reload in place
shard server --port 7000  # multiplayer (project.net): a dedicated server; shard dev --connect ws://…
shard run --net clients=2,latency=0.08   # multiplayer: a server and N headless clients, hashes
shard capture plan.json   # real-browser shots and perf records; then compare, approve, perf-check
shard export --json       # the game as static files in dist/web; --dry-run lists what ships, --pack packs the data
shard run --build dist/web  # run the export headless: same hash as `shard run`
shard export --target server --static  # multiplayer: node dist/server/server.mjs serves game and page
shard export --target tauri --init      # desktop app: src-tauri is yours after --init; --sidecar bundles the server
shard docs              # regenerate this block, .agents/, and .shard/schemas/
shard mcp                 # MCP server for this project (see .mcp.json)
```

## Where things are

- `shard.json`: manifest (start scene: `scenes/main.scene.json`, seed 1, plugins: render/forward, input, audio, ui, physics3d, terrain, scatter)
- `scripts/main.ts`: the project plugin; project types are named `star-explorer/<Name>`
- `scenes/`: scene files; `tests/`: gameplay tests; `shaders/`: `project::` shader modules
- `generators/`: `*.gen.json` generator outputs; `.agents/generators.md`: every generator and its params
- `assets/`, `materials/`, `data/`, `prefabs/`, `locales/`, `generators/`: asset files, each with a `.meta` (guid, import settings)
- `.agents/components.md`: every component and field; `.agents/assets.md`: importers and
  project data types;
  `.agents/errors.md`: error codes
- `.agents/audio.md`: authored sound, music, mixing and measured previews
- `.agents/effects.md`: reusable effect timelines, target bindings and owned lifetimes
- `.agents/vfx.md`: trails, beams, projected decals and receiver masks
- `.agents/skills/`: recipes for common tasks

Engine plugins available: `effects` (Prepared effect sequences: coordinated properties, animation, particles, audio and markers; add the feature plugins used by tracks); `render` (GPU device, render graph, views, shaders); `render/forward` (cameras, meshes, standard material, lights (includes render and core/transform)); `sprite` (sprites, atlases, frame animation, tilemaps (includes render/forward)); `text` (Text and ScreenText with imported fonts (includes render/forward)); `particles` (GPU particle effects from *.particles.json (includes render/forward)); `animation` (AnimationPlayer: glTF and .anim.json clips on joints and fields, blending, root motion; Animator graphs from .animgraph.json (includes render/forward)); `physics3d` (Rapier 3D rigid bodies, colliders, joints, raycasts (includes core/transform)); `physics2d` (Rapier 2D physics in the XY plane (includes core/transform)); `vehicle` (wheeled vehicles (0118): vehicle/Vehicle chassis with VehicleWheel children, VehicleEngine and VehicleTransmission, VehicleAssists (ABS, TCS, ESC, drift), tires (*.tire.json, presets vehicle/<road|sport|offroad|winter>.tire.json) on physics/Surface ground, seats, character hits, vehicle.describe and vehicle.test; shard vehicle gen|test (includes physics3d)); `vehicle/audio` (vehicle/VehicleAudio: engine and per-wheel tire audio events driven by rpm, load, slip and surface, one-shots on shifts, stalls, landings and hits (includes vehicle, audio/events)); `vehicle/effects` (vehicle/VehicleEffects: wheel dust, spray and smoke by surface, skid marks and tire tracks as trails (includes vehicle, particles)); `input` (keyboard, mouse, gamepad, touch, action maps); `gestures` (taps, long presses, drags, pinches, twists and the wheel as Gesture events, with claims and Escape to cancel (includes input)); `controls` (OrbitControls and MapControls on cameras, syncViews, PlaneDrag to drag entities along a plane, controls.describe (includes gestures, render/forward)); `audio` (AudioSource, AudioListener, playSound, buses and ducking, spatial audio, voice limits (includes core/transform)); `audio/events` (Authored layered events, parameters, collections and prepared voice lifetimes (includes audio)); `audio/mixer` (Hierarchical effects, sends and composable snapshots (includes audio/events)); `audio/acoustics` (Listener reverb zones and bounded injected obstruction queries (includes audio/mixer)); `audio/music` (Prepared stems, beat/bar/marker transitions and stingers (includes audio/events)); `ui` (UiNode trees under a UiRoot: flexbox layout, text, images, buttons, sliders, text fields, world-anchored markers, themes (includes core/transform)); `nav` (navigation: NavGrid A* (2D), NavMesh baked by Recast from NavSource geometry, OffMeshLink, path queries, NavAgent steering (includes core/transform)); `nav/grid` (navigation on NavGrids only, without loading the Recast WASM (includes core/transform)); `structure` (walls (straight, arc, Bézier), doors, windows, floors, roofs, cutouts and levels (0055, 0066, 0067); with render/forward it draws them, with physics3d (0112) they collide: static colliders for walls, floors and roofs, and door, window and hatch colliders that follow their state; with nav they feed navmeshes directly, doors and hatches as gates whose flags follow their state and passable windows as links, so a door toggle re-bakes nothing and nav/Filters decide who passes. Runs headless (includes core/transform)); `terrain` (planets: Planet cube-sphere terrain from noise graphs with LOD, geomorphing, oceans, biomes, collider chunks around characters, navmeshes on the surface; terrain.* methods (includes core/transform; add render/forward to draw it, physics3d for colliders)); `scatter` (props and foliage from ScatterSet rules (*.scatter.json) on planets (Planet.scatter, Biome.scatter) and ScatterSurface meshes: props as entities around cameras and anchors, GPU foliage near cameras; scatter.* methods; the engine generators shard/Rock, Tree, Bush, GrassClump and Crystal make their meshes; foliage sways with wind/Wind (includes core/transform and wind; add terrain for planets, render/forward to draw)); `nature` (experimental (0095): procedural trees and bushes: the nature/Tree generator, nature/TreeSpecies (*.tree.json) and the nature/Tree material; shard nature init copies preset species, materials and textures into assets/nature (add scatter to place them; includes wind)); `wind` (shared wind (0096): the wind/Wind resource in m/s, WindZone volumes, windAt for gameplay, shard::wind for shaders, wind.describe; replicate wind/WindState to keep clients on the server’s wind (scatter and nature include it; servers keep it)); `water` (water bodies (0097, part 1): water/WaterBody oceans and lakes (a closed water/WaterSpline), water/WaterOptics (*.water.json, presets water/<clear|ocean|coastal|lake|river|murky|pool>.water.json), waterAt for gameplay (works headless), the water pass (refraction, absorption, reflections, wind ripples), water.describe and water.sample (includes wind and core/transform; add render/forward to draw it, terrain for ground under lakes)); `water/waves` (ocean waves (0098): water/OceanWaves on an ocean or lake: a JONSWAP wind sea and swell from wind/Wind, FFT cascades on the GPU (both tiers), whitecaps and shore foam, the same sea at a tick on every machine, waterAt with waves, water.waves to preview a spectrum (includes water)); `sky` (sky and time of day (0130) and clouds (0131): sky/Sky (a tick-derived clock in sky/TimeOfDay, sun and moon DirectionalLights with shadows handed over at twilight, stars, the moon, aurora) and sky/Clouds (volumetric or 2d clouds, cloud shadows); setTimeOfDay, transitionTimeOfDay (includes wind and render/forward)); `weather` (weather (0133) and surface weather (0134): weather/Weather (presets, timed changes, random climates), weather/WeatherZone, weather/WeatherMaskBrush; drives the clouds, cameras’ Fog and the wind; rain, snow and lightning; wet, puddled, snowed and dusty surfaces; changeWeather, strikeLightning (includes sky)); `dice` (the dice table (0054): dice skins, face layouts and effect recipes as data, dice.play and dice.describe, dice/RollRequest in scenes; tracks record on the calling thread (includes render/forward)); `core/transform` (Transform and hierarchy propagation).
<!-- /shard:generated -->

## Notes

Project-specific notes for agents go here; `shard docs` keeps them.
