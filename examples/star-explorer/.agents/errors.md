# Error codes

Every engine error is a `ShardError` with one of these codes.

| Code | Source | Hint |
|---|---|---|
| `animation/invalid-bake` | @aethervtt/shard-animation |  |
| `animation/invalid-clip` | @aethervtt/shard-animation |  |
| `animation/invalid-flat-pose` | @aethervtt/shard-animation |  |
| `animation/invalid-flat-skeleton` | @aethervtt/shard-animation | Build it with flatSkeleton(skin). |
| `animation/invalid-joint-map` | @aethervtt/shard-animation |  |
| `animation/invalid-mask` | @aethervtt/shard-animation |  |
| `animation/no-entity` | @aethervtt/shard-animation |  |
| `animation/no-model` | @aethervtt/shard-animation | Clips from .anim.json animate whatever plays them: preview the scene that uses it with a screenshot. |
| `animation/no-player` | @aethervtt/shard-animation | Add animation/AnimationPlayer to the model root first. |
| `animation/unknown-socket` | @aethervtt/shard-animation | Put animation/BoneSocket { "name": ... } on the joint; on a model, add it with a SceneInstance override on the joint path. |
| `animgraph/bad-blend` | @aethervtt/shard-animation | Give each clip its own threshold. |
| `animgraph/bad-condition` | @aethervtt/shard-animation | Conditions use parameter names, numbers, !, &&, \|\|, and comparisons: "grounded && speed > 0.1". |
| `animgraph/bad-parameter` | @aethervtt/shard-animation | Use letters, digits, _ and ., starting with a letter. |
| `animgraph/bad-state` | @aethervtt/shard-animation |  |
| `animgraph/bad-transition` | @aethervtt/shard-animation | Without either it would fire every frame. |
| `animgraph/duplicate-layer` | @aethervtt/shard-animation |  |
| `animgraph/invalid-json` | @aethervtt/shard-animation |  |
| `animgraph/no-animator` | @aethervtt/shard-animation | Add animation/Animator (with a graph) to the entity first. |
| `animgraph/unknown-clip` | @aethervtt/shard-animation | glTF clips are "assets/model.glb#Animation/Name"; get_asset on the model lists them. |
| `animgraph/unknown-component` | @aethervtt/shard-animation |  |
| `animgraph/unknown-field` | @aethervtt/shard-animation |  |
| `animgraph/unknown-mask` | @aethervtt/shard-animation | Masks are *.mask.json files; check the path. |
| `animgraph/unknown-parameter` | @aethervtt/shard-animation |  |
| `animgraph/unknown-state` | @aethervtt/shard-animation |  |
| `animgraph/unreachable-state` | @aethervtt/shard-animation | Add a transition into it, or remove it. |
| `app/duplicate-method` | @aethervtt/shard-runtime |  |
| `app/duplicate-plugin` | @aethervtt/shard-runtime | Unload it first (unloadPlugin). |
| `app/duplicate-system` | @aethervtt/shard-runtime | System names must be unique across all schedules. |
| `app/invalid-state` | @aethervtt/shard-runtime |  |
| `app/missing-plugin` | @aethervtt/shard-runtime |  |
| `app/not-initialized` | @aethervtt/shard-runtime | Await app.init() (or app.run()) first. |
| `app/plugin-cycle` | @aethervtt/shard-runtime |  |
| `app/system-cycle` | @aethervtt/shard-core | Remove one of the after/before constraints in this cycle. |
| `app/system-failed` | @aethervtt/shard-core |  |
| `asset/not-found` | @aethervtt/shard-cli | Pass a *.material.json path inside the project. |
| `assets/dependency-failed` | @aethervtt/shard-assets | Fix that file first; this one re-imports with it. |
| `assets/duplicate-extension` | @aethervtt/shard-assets | Every data type needs its own extension. Pick another one. |
| `assets/import-cycle` | @aethervtt/shard-assets | An asset can’t depend on itself, directly or through others. |
| `assets/import-failed` | @aethervtt/shard-assets |  |
| `assets/invalid-importer` | @aethervtt/shard-assets |  |
| `assets/invalid-meta` | @aethervtt/shard-assets | Delete the .meta to get a new guid (references by guid will break), or restore it. |
| `assets/load-failed` | @aethervtt/shard-assets |  |
| `assets/move-target-exists` | @aethervtt/shard-assets |  |
| `assets/no-listing` | @aethervtt/shard-assets | Import on a host with file listing (the CLI, the dev server, Studio). |
| `assets/no-source` | @aethervtt/shard-assets | Only assets imported from project files can be written back. |
| `assets/not-found` | @aethervtt/shard-assets | Check the path; it starts at the project root, e.g. "data/weapons/laser.weapon.json". |
| `assets/not-loaded` | @aethervtt/shard-assets |  |
| `assets/outside-roots` | @aethervtt/shard-assets |  |
| `assets/read-only` | @aethervtt/shard-assets | Use the CLI or Studio, which can write to the project folder. |
| `assets/registry-conflict` | @aethervtt/shard-assets | Two definitions (two apps or bundles) share the name. Rename one, or share the definition. |
| `assets/unknown-importer` | @aethervtt/shard-assets | Remove "importer" from the .meta to pick one by file extension. |
| `assets/unknown-type` | @aethervtt/shard-assets | Define it (project.dataAsset) before loading its files. |
| `audio-editor/asset-unavailable` | @aethervtt/shard-audio-editor | Import it into a project asset root first. |
| `audio-editor/conflict` | @aethervtt/shard-audio-editor | Reload the remote version before saving. |
| `audio-editor/disposed` | @aethervtt/shard-audio-editor | Use an active editor preview session. |
| `audio-editor/invalid-document` | @aethervtt/shard-audio-editor | Restore its GUID or re-import the source through the project host. |
| `audio-editor/playback-blocked` | @aethervtt/shard-audio-editor | Check the host audio device and browser permission, then press Play again. |
| `audio-editor/read-only` | @aethervtt/shard-audio-editor | The host must explicitly grant live audio control. |
| `audio-editor/unsupported-capability` | @aethervtt/shard-audio-editor | Choose a decoded catalog asset for deterministic offline rendering. |
| `audio-editor/unsupported-schema` | @aethervtt/shard-audio-editor |  |
| `audio-preview/disposed` | @aethervtt/shard-audio-preview |  |
| `audio-preview/unsupported-capability` | @aethervtt/shard-audio-preview | Use a browser with OfflineAudioContext suspend/resume, or provide a host export adapter. |
| `audio/bus-cycle` | @aethervtt/shard-audio | Route every bus to master without cycles. |
| `audio/capacity` | @aethervtt/shard-audio | Stop or virtualize a voice before starting another. |
| `audio/decode-failed` | @aethervtt/shard-audio | Re-import the file (shard import --json). |
| `audio/invalid-collection` | @aethervtt/shard-audio |  |
| `audio/invalid-duck` | @aethervtt/shard-audio | by is the share of gain taken away: 0.3 plays the bus at 70%. |
| `audio/invalid-effect` | @aethervtt/shard-audio |  |
| `audio/invalid-event` | @aethervtt/shard-audio |  |
| `audio/invalid-range` | @aethervtt/shard-audio | Use a finite value in the declared range and units. |
| `audio/invalid-snapshot` | @aethervtt/shard-audio |  |
| `audio/invalid-zone` | @aethervtt/shard-audio |  |
| `audio/memory-budget` | @aethervtt/shard-audio | Release unused preparation leases or increase decodedBudgetMiB. |
| `audio/mixer-capacity` | @aethervtt/shard-platform-web | Reduce sends/effects or increase maxNodes; independent user categories require independent effect state. |
| `audio/mixer-cycle` | @aethervtt/shard-audio |  |
| `audio/music-capacity` | @aethervtt/shard-audio |  |
| `audio/music-invalid` | @aethervtt/shard-audio |  |
| `audio/music-late` | @aethervtt/shard-platform-web |  |
| `audio/music-restore` | @aethervtt/shard-audio |  |
| `audio/music-stale-command` | @aethervtt/shard-audio |  |
| `audio/music-unprepared` | @aethervtt/shard-audio |  |
| `audio/no-plugin` | @aethervtt/shard-audio | Add "audio" to plugins in shard.json (or app.addPlugin(audioPlugin())). |
| `audio/prepare-failed` | @aethervtt/shard-audio |  |
| `audio/preview-unavailable` | @aethervtt/shard-cli | Run pnpm exec playwright install chromium in apps/cli. |
| `audio/restore` | @aethervtt/shard-audio |  |
| `audio/stale-handle` | @aethervtt/shard-audio |  |
| `audio/unknown-bus` | @aethervtt/shard-audio |  |
| `audio/unknown-parameter` | @aethervtt/shard-audio | Release its users before replacing the schema. |
| `audio/unsupported-capability` | @aethervtt/shard-audio | Control the category containing this nested bus; sends share that category gate. |
| `audio/unsupported-format` | @aethervtt/shard-audio | Audio clips are WAV (PCM or float), Ogg Vorbis, Ogg Opus, MP3, or FLAC. |
| `cards/capacity` | @aethervtt/shard-cards |  |
| `cards/disposed` | @aethervtt/shard-cards |  |
| `cards/duplicate-finish` | @aethervtt/shard-cards |  |
| `cards/duplicate-id` | @aethervtt/shard-cards |  |
| `cards/finish-animation` | @aethervtt/shard-cards |  |
| `cards/finish-fields` | @aethervtt/shard-cards |  |
| `cards/invalid-finish` | @aethervtt/shard-cards |  |
| `cards/invalid-index` | @aethervtt/shard-cards |  |
| `cards/invalid-layer` | @aethervtt/shard-cards |  |
| `cards/invalid-size` | @aethervtt/shard-cards | Use dimensions in metres; poker is [0.063, 0.088]. |
| `cards/invalid-transfer` | @aethervtt/shard-cards |  |
| `cards/layer-limit` | @aethervtt/shard-cards |  |
| `cards/texture-budget` | @aethervtt/shard-cards | Use a visible subset or a smaller resolution; prepare an inspection page separately. |
| `cards/texture-size` | @aethervtt/shard-cards |  |
| `cards/unknown-finish` | @aethervtt/shard-cards |  |
| `characters/merge-material` | @aethervtt/shard-characters | Merge only parts that share one material. |
| `characters/no-character` | @aethervtt/shard-characters | characters.describe without an entity lists counts for every character. |
| `characters/skeleton-mismatch` | @aethervtt/shard-characters | Parts need the same joint names, in order, and the same inverse bind matrices (within 1e-4). |
| `characters/too-many-looks` | @aethervtt/shard-characters |  |
| `characters/unknown-build` | @aethervtt/shard-characters |  |
| `characters/unknown-look` | @aethervtt/shard-characters | Register looks with characterLooks(world, [...]) first. |
| `characters/unknown-rig` | @aethervtt/shard-characters | Load the model (assets.load) before createCharacterRig. |
| `cli/exists` | @aethervtt/shard-cli | Pass --force to overwrite it, or --out another file. |
| `cli/missing-playwright` | @aethervtt/shard-cli | Install it next to the CLI: npm install -D playwright && npx playwright install chromium. |
| `cli/no-response` | @aethervtt/shard-cli |  |
| `cli/no-target` | @aethervtt/shard-cli | Start the app (shard dev, Studio) with the hub address, then run this again. |
| `cli/not-empty` | @aethervtt/shard-cli | Pick an empty folder or pass --force. |
| `cli/unavailable` | @aethervtt/shard-cli |  |
| `cli/unknown-resource` | @aethervtt/shard-cli |  |
| `cli/usage` | @aethervtt/shard-cli | Run it on a machine doing nothing else: the budgets are exact. |
| `controls/no-controls` | @aethervtt/shard-controls | syncViews takes two cameras that each have a control. |
| `controls/no-plugin` | @aethervtt/shard-controls | Add "controls" to plugins in shard.json (or app.addPlugin(controlsPlugin)). |
| `controls/not-draggable` | @aethervtt/shard-controls | PlaneDrag moves an entity by its Transform. |
| `core/owner-invalid` | @aethervtt/shard-core | An Owner is a grant from host code; it cannot be constructed or copied. |
| `core/owner-not-authorable` | @aethervtt/shard-core | Ownership is a grant from host code: spawn with world.owners.spawn(owner, ...) or world.owners.adopt(owner, entity). |
| `core/owner-quota` | @aethervtt/shard-core |  |
| `core/owner-released` | @aethervtt/shard-core | Create a new owner; a released one holds nothing and accepts nothing. |
| `data/extends-cycle` | @aethervtt/shard-assets | Point "$extends" at a file that does not extend this one. |
| `data/extends-type-mismatch` | @aethervtt/shard-assets |  |
| `dice/attachment-budget` | @aethervtt/shard-dice | Draw fewer vertices, split the effect, or raise it with setDiceBudgets first. |
| `dice/audio-bus` | @aethervtt/shard-dice | Add dice under master in the host mixer before rolling. |
| `dice/audio-changed` | @aethervtt/shard-dice | Start a new roll to prepare the changed event and validate its routing and inputs. |
| `dice/audio-event` | @aethervtt/shard-dice |  |
| `dice/audio-events-missing` | @aethervtt/shard-dice | Install audioEventsPlugin alongside audioPlugin, or remove the event bindings. |
| `dice/audio-not-prepared` | @aethervtt/shard-dice |  |
| `dice/audio-parameter` | @aethervtt/shard-dice | Use writable numeric inputs; strength and pitch must be continuous. |
| `dice/busy` | @aethervtt/shard-dice | Queue rolls in the host, dismiss this one, or pass { replace: true }. |
| `dice/device-lost` | @aethervtt/shard-dice | The renderer recreates the device; roll again. |
| `dice/disposed` | @aethervtt/shard-dice |  |
| `dice/entrance-budget` | @aethervtt/shard-dice | Trim the scene, or raise DICE_BUDGETS with setDiceBudgets before defining it. |
| `dice/failed` | @aethervtt/shard-dice |  |
| `dice/family-field-clash` | @aethervtt/shard-dice | Give the field another name: the dice fields are shared by every family. |
| `dice/invalid-definition` | @aethervtt/shard-dice |  |
| `dice/invalid-entrance` | @aethervtt/shard-dice | landAtMs is when the die lands: between 0 and durationMs. |
| `dice/invalid-family` | @aethervtt/shard-dice | Give a WGSL `surface` snippet, or a `shader` module overriding pbr_input. |
| `dice/invalid-glyph` | @aethervtt/shard-dice | Glyph paths are SVG path data (M, L, H, V, C, S, Q, T, A, Z). |
| `dice/invalid-recipe` | @aethervtt/shard-dice |  |
| `dice/invalid-roll` | @aethervtt/shard-dice | Pass the tray the camera shows, e.g. { halfWidth: 5.4, halfDepth: 3.15 }. |
| `dice/invalid-skin` | @aethervtt/shard-dice |  |
| `dice/invalid-value` | @aethervtt/shard-dice | The host decides the result; pass one the die has. |
| `dice/layout-missing-value` | @aethervtt/shard-dice |  |
| `dice/recipe-bounds` | @aethervtt/shard-dice |  |
| `dice/registry-conflict` | @aethervtt/shard-dice | Give the new attachment its own name. |
| `dice/reserved-param` | @aethervtt/shard-dice | Dropped dice, fades and results are the presentation’s; the mark atlas is baked from the layout. |
| `dice/thumbnail-failed` | @aethervtt/shard-dice |  |
| `dice/unknown-die` | @aethervtt/shard-dice |  |
| `dice/unknown-family` | @aethervtt/shard-dice | Families: dice/SolidDice, dice/ResinDice, dice/MetalDice, dice/GlassDice, and those the host defines with defineDiceFamily. |
| `dice/unknown-layout` | @aethervtt/shard-dice |  |
| `dice/unknown-recipe` | @aethervtt/shard-dice |  |
| `dice/unknown-skin` | @aethervtt/shard-dice | Load the skin (or add it to DiceSkin.store) first. |
| `ecs/dead-entity` | @aethervtt/shard-core | It was despawned, or the id is stale. Check world.isAlive(entity) first. |
| `ecs/entity-limit` | @aethervtt/shard-core | High-count data (particles, foliage, tiles) belongs in buffers, not entities. |
| `ecs/missing-component` | @aethervtt/shard-core | Check world.has(entity, component) first, or use tryGet. |
| `ecs/missing-resource` | @aethervtt/shard-core | Insert it with insertResource, or add the plugin that provides it. |
| `ecs/no-resource-init` | @aethervtt/shard-core | Use insertResource with a value instead. |
| `effects/invalid-sequence` | @aethervtt/shard-effects |  |
| `export/bad-out` | @aethervtt/shard-cli | Export to a folder of its own, such as dist/web. |
| `export/bundle-failed` | @aethervtt/shard-cli |  |
| `export/compile-failed` | @aethervtt/shard-cli |  |
| `export/missing-tool` | @aethervtt/shard-cli | Install Bun (https://bun.sh), or export without --compile/--sidecar. |
| `export/net-url-missing` | @aethervtt/shard-cli | Set export.net.url in shard.json: "local" with --sidecar, a wss:// server, or a lobby. |
| `export/no-tauri-app` | @aethervtt/shard-cli | Add --init to scaffold one, or set export.tauri.app to yours. |
| `export/not-a-build` | @aethervtt/shard-node | Pass the folder `shard export` wrote (dist/web by default). |
| `export/not-imported` | @aethervtt/shard-cli | Run `shard import` first. |
| `export/plugin-missing` | @aethervtt/shard-cli |  |
| `export/two-engines` | @aethervtt/shard-cli | Install the same engine version as @aethervtt/shard-cli (one version of every @aethervtt/shard-* package). |
| `export/unknown-target` | @aethervtt/shard-cli | Targets: web, server, tauri. Electron follows (spec 0111). |
| `export/validate-failed` | @aethervtt/shard-cli | Run `shard import` to see which, and fix them. |
| `fog/invalid-regions` | @aethervtt/shard-fog | { rev, regions: [{ op: "hide" \| "reveal", strength?, feather?, shape }] } with shapes rect, polygon, multipolygon or brush. |
| `gltf/accessor-out-of-range` | @aethervtt/shard-gltf | The file is truncated or its byteOffset/count are wrong. |
| `gltf/buffer-missing` | @aethervtt/shard-gltf | Keep .bin files next to the .gltf, under the same name the file references. |
| `gltf/invalid` | @aethervtt/shard-gltf | Only glTF 2.0 files are supported. |
| `gltf/tangents-unavailable` | @aethervtt/shard-gltf |  |
| `gltf/unsupported-extension` | @aethervtt/shard-gltf |  |
| `gltf/write-invalid` | @aethervtt/shard-gltf |  |
| `gltf/write-unsupported` | @aethervtt/shard-cli | GLB export embeds PNG and JPEG source files. |
| `gpu-webgl2/lost` | @aethervtt/shard-gpu-webgl2 |  |
| `gpu-webgl2/naga-crashed` | @aethervtt/shard-gpu-webgl2 | Report the shader: naga should return an error, not crash. |
| `gpu-webgl2/naga-load-failed` | @aethervtt/shard-gpu-webgl2 | packages/gpu-webgl2/wasm must be served with the app (rebuild with `pnpm build:wasm`). |
| `gpu-webgl2/translate` | @aethervtt/shard-gpu-webgl2 |  |
| `gpu-webgl2/unsupported` | @aethervtt/shard-gpu-webgl2 |  |
| `gpu/duplicate-surface` | @aethervtt/shard-gpu | Share the Surface itself (renderPlugin({ gpu, surface })), or remove it first. |
| `gpu/missing-feature` | @aethervtt/shard-gpu |  |
| `gpu/no-adapter` | @aethervtt/shard-gpu |  |
| `gpu/no-context` | @aethervtt/shard-gpu |  |
| `gpu/recovery-failed` | @aethervtt/shard-gpu | Tell the user 3D is unavailable; reloading the page tries again. |
| `gpu/unsupported` | @aethervtt/shard-gpu | Use a browser or webview with WebGPU, or pass `gpu` (e.g. from the `webgpu` package in Node). |
| `ik/not-a-chain` | @aethervtt/shard-animation | Each joint must be an ancestor of the next (root → mid → tip; chain entries top first, above the joint). |
| `ik/unknown-joint` | @aethervtt/shard-animation | Joint fields are paths under the IK entity or an ancestor (the model root): "Armature/Hips/UpLeg_L". animation_describe on the model lists what bound. |
| `input/unknown-action` | @aethervtt/shard-input | Use "<map name>.<action>", e.g. "game/Controls.jump". |
| `input/unknown-binding` | @aethervtt/shard-input | Use Gamepad:LeftStick, Gamepad:RightStick, { composite: "wasd" \| "arrows" }, or { up, down, left, right }. |
| `input/unknown-gesture` | @aethervtt/shard-input | Simulate { drag }, { pinch }, { wheel }, { tap } or { wait }. |
| `locale/bad-locale` | @aethervtt/shard-text | Name tables by BCP 47 tag: locales/en.strings.json, locales/pt-BR.strings.json (or hud.pt-BR.strings.json). |
| `locale/bad-plural` | @aethervtt/shard-text | "other" is the form every locale falls back to. |
| `locale/invalid-table` | @aethervtt/shard-text | Map keys to strings: { "hud.fuel": "Fuel: {amount}%" }. |
| `locale/missing-key` | @aethervtt/shard-text |  |
| `locale/param-mismatch` | @aethervtt/shard-text | Every locale gets the same params: use the same {placeholders} in each. |
| `mesh/bad-lod` | @aethervtt/shard-mesh | lods: [0.5, 0.2] keeps about half, then a fifth, of the triangles. |
| `mesh/bad-proxy` | @aethervtt/shard-mesh | levelSizes starts with 0 and increases. |
| `mesh/bad-shape` | @aethervtt/shard-mesh | curve: [x0, y0, z0, x1, y1, z1, …]. |
| `mesh/bad-stretch` | @aethervtt/shard-mesh | cut: [a, b] with a ≤ b, in mesh space. |
| `mesh/invalid` | @aethervtt/shard-mesh | positions/normals: 3 per vertex, uvs/uvs1: 2, colors/tangents/joints/weights: 4; indices must be < vertex count. |
| `mesh/invalid-artifact` | @aethervtt/shard-mesh | Re-import the source (`shard import --force`). |
| `mesh/not-gpu` | @aethervtt/shard-mesh | Change a CPU mesh with update(). |
| `mesh/simplifier-not-loaded` | @aethervtt/shard-mesh | await loadMeshSimplifier() once (generators get it loaded for them) before simplifying. |
| `mirror/duplicate-key` | @aethervtt/shard-mirror | Keys are the host ids of documents: each may appear once per list. |
| `mirror/no-diff` | @aethervtt/shard-mirror | Pass rev: (doc) => doc.rev when documents carry a revision (cheapest), or equal(prev, next). |
| `nature/bad-species` | @aethervtt/shard-nature | levels[0] is the trunk; each further entry is a level of branches. |
| `nature/too-big` | @aethervtt/shard-nature | Fewer children per branch, fewer leaves per twig, or fewer sections and segments. |
| `nav/bad-cache` | @aethervtt/shard-nav |  |
| `nav/bake-failed` | @aethervtt/shard-nav | Check the NavSource geometry has upward faces flatter than maxSlope, wide enough for agentRadius. |
| `nav/flow-unreachable` | @aethervtt/shard-nav | Move the goal onto the navmesh, or check the field’s filter and nav. |
| `nav/gate-unmatched` | @aethervtt/shard-nav | The opening may be too narrow for the agent radius and cell size, or off the walkable surface. |
| `nav/invalid-filter` | @aethervtt/shard-nav | Fix it in nav/Filters: until then navmeshes leave it out, and agents naming it path with the default. |
| `nav/invalid-gate` | @aethervtt/shard-nav | Area 0 is the ground every source bakes with: a gate's polygons need an area of their own. Areas 32 to 62 are shut gates' (0114). |
| `nav/invalid-grid` | @aethervtt/shard-nav |  |
| `nav/no-navmesh` | @aethervtt/shard-nav | Check nav.describe: the grid may be waiting for data, or the navmesh for sources. |
| `nav/not-ready` | @aethervtt/shard-nav | Add the nav plugin (or nav/grid for grids only) and await app.init(). |
| `nav/out-of-bounds` | @aethervtt/shard-nav | nav.describe lists each grid and navmesh with its bounds. |
| `nav/reserved-area` | @aethervtt/shard-nav | Give NavSource and OffMeshLink areas 0 to 31. |
| `nav/too-many-filters` | @aethervtt/shard-nav | Detour's crowd has 16 filter slots, and the default filter takes one. |
| `nav/unknown-filter` | @aethervtt/shard-nav | Add it to nav/Filters, or clear NavAgent.filter. It paths with the default. |
| `nav/workers-unavailable` | @aethervtt/shard-nav | They build on the main thread instead. A bundled server needs recast-navigation where nav-worker.js can import it. |
| `net/address-in-use` | @aethervtt/shard-net |  |
| `net/bad-interval` | @aethervtt/shard-net |  |
| `net/bad-message` | @aethervtt/shard-net | Both sides must run the same build; the connection is closed. |
| `net/cannot-listen` | @aethervtt/shard-net | Servers need a transport with listen(), such as webSocketServer() or loopback(). |
| `net/connect-failed` | @aethervtt/shard-net | Start the server (role: "server") before connecting clients. |
| `net/disconnected` | @aethervtt/shard-net |  |
| `net/duplicate-type` | @aethervtt/shard-net |  |
| `net/full` | @aethervtt/shard-net |  |
| `net/join-timeout` | @aethervtt/shard-net | accept and players.load must settle within joinTimeout. |
| `net/lobby-closed` | @aethervtt/shard-net-webrtc |  |
| `net/message-too-large` | @aethervtt/shard-net | Reliable messages are split automatically; keep unreliable ones under maxMessage. |
| `net/no-conditions` | @aethervtt/shard-net | Wrap the transport with simulateConditions(). |
| `net/no-lobby` | @aethervtt/shard-cli | Add ?lobby=<url>, or set export.net.lobby in shard.json (written to config.json). |
| `net/no-session` | @aethervtt/shard-net | Add netPlugin({ role }) to the app. |
| `net/no-webrtc` | @aethervtt/shard-net-webrtc | In Node, pass one: webRtcLobby({ RTCPeerConnection }) from node-datachannel/polyfill. |
| `net/no-websocket` | @aethervtt/shard-net-websocket | Pass one: webSocketTransport({ WebSocket }). |
| `net/not-authority` | @aethervtt/shard-net | Run this in a system gated with onServer. |
| `net/not-connected` | @aethervtt/shard-net |  |
| `net/not-replicable` | @aethervtt/shard-net | Replicate the components it is computed from. |
| `net/schema-mismatch` | @aethervtt/shard-net | Run the same build of the game on both sides. |
| `net/tick-rate` | @aethervtt/shard-net | Use a network rate that divides the fixed rate: 60 Hz takes 60, 30, 20, 15 or 10. |
| `net/transport-closed` | @aethervtt/shard-net |  |
| `net/unknown-command` | @aethervtt/shard-net | List every net command in the plugin options on both sides. |
| `net/unknown-event` | @aethervtt/shard-net | List every net event in the plugin options on both sides. |
| `net/webrtc-failed` | @aethervtt/shard-net-webrtc | Peers on different networks need STUN (and TURN behind strict NATs) in iceServers. |
| `noise/arity` | @aethervtt/shard-noise | Give it two or more inputs: node names, inline nodes, or numbers, e.g. ["a", "b"]. |
| `noise/cycle` | @aethervtt/shard-noise | A node can’t depend on itself; break the loop with a separate node. |
| `noise/domain-mismatch` | @aethervtt/shard-noise | Set "dimensions": 4 on the graph and sample it with a w coordinate, or use dims 3. |
| `noise/frequency-too-high` | @aethervtt/shard-noise | Lower the frequency or octaves: features that fine are invisible anywhere they apply at this extent. |
| `noise/invalid-graph` | @aethervtt/shard-noise | Start from { "output": "height", "nodes": { … } }. |
| `noise/invalid-node` | @aethervtt/shard-noise | For example { "fbm": { "octaves": 5 } }. |
| `noise/invalid-param` | @aethervtt/shard-noise | Check the parameter against .shard/schemas/noise.schema.json. |
| `noise/kernel-load-failed` | @aethervtt/shard-noise | The .wasm files live in packages/noise/wasm; the dev server must serve them. |
| `noise/kernel-not-loaded` | @aethervtt/shard-noise | await loadNoiseKernel() (or load a NoiseGraph asset, which does) before sampling synchronously. |
| `noise/not-a-graph` | @aethervtt/shard-noise | asset.list shows NoiseGraph assets (*.noise.json). |
| `noise/not-loaded` | @aethervtt/shard-noise | asset.status shows why. |
| `noise/out-too-small` | @aethervtt/shard-noise | Size out to one value per point (resolution² for patches, nx × ny for grids). |
| `noise/too-many-octaves` | @aethervtt/shard-noise | Past 16 octaves the extra detail is below a pixel anywhere; raise frequency instead. |
| `noise/too-many-points` | @aethervtt/shard-noise | Split the points over several calls, or use noise.stats for a summary of a whole domain. |
| `noise/unknown-node` | @aethervtt/shard-noise |  |
| `noise/unknown-type` | @aethervtt/shard-noise | Types: value, perlin, simplex, cellular, fbm, ridged, billow, add, multiply, min, max, lerp, select, remap, clamp, curve, terrace, abs, power, constant, warp, scale, translate. |
| `particles/invalid-effect` | @aethervtt/shard-particles |  |
| `partition/bad-levels` | @aethervtt/shard-partition | Levels run near to far with increasing ranges, and simulate covers the first. |
| `partition/cell-loaded` | @aethervtt/shard-partition | Dormant entities move between unloaded cells; a loaded cell simulates its own. |
| `partition/generated-replicated` | @aethervtt/shard-partition | Change generated entities on the server and let the cell's delta carry it; put secrets in the grid's secrets components. |
| `partition/generator-mismatch` | @aethervtt/shard-partition | Clients and the server must run the same generator version and code. |
| `partition/late-commit` | @aethervtt/shard-partition | Await partitionSettled(world) before each step when commits are deterministic. |
| `partition/no-dormant` | @aethervtt/shard-partition |  |
| `partition/no-instance` | @aethervtt/shard-partition | Spawn partition/PartitionInstance, or call cellHashOf with a partition and seed. |
| `partition/nondeterministic-generator` | @aethervtt/shard-partition | Cells are generated on every client, in V8, SpiderMonkey and JavaScriptCore: use dsin, dcos, datan2, dexp, dlog and dpow from @aethervtt/shard-mesh, and set deterministicMath: true. |
| `partition/secret-in-fragment` | @aethervtt/shard-partition | Clients generate this fragment: write secret components from the secrets generator instead. |
| `partition/unknown-grid` | @aethervtt/shard-partition |  |
| `partition/unknown-partition` | @aethervtt/shard-partition | Define it with definePartition before spawning its PartitionInstance. |
| `perf/async-overflow` | @aethervtt/shard-core | Every beginAsync(span, key) needs an endAsync(span, key), even when the work fails. |
| `perf/capture-running` | @aethervtt/shard-core | Wait for it to finish (perf.capture resolves when it does), then capture again. |
| `perf/capture-truncated` | @aethervtt/shard-core | Capture fewer frames, or pass a larger "events". |
| `perf/clock-coarse` | @aethervtt/shard-core | Serve it with Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: credentialless (shard dev and the playground do). |
| `perf/disabled` | @aethervtt/shard-core | Turn it on with resource.set core/ProfilerSettings { enabled: true }. |
| `perf/no-budgets` | @aethervtt/shard-core | pnpm bench passes them in SHARD_BUDGETS; run tests through it or through testFiles(). |
| `perf/no-slow-frame` | @aethervtt/shard-core | Lower "until.frameMs", or raise "timeout". |
| `perf/sampling-unavailable` | @aethervtt/shard-runtime | Node samples with node:inspector; browsers need the JS Self-Profiling API and a Document-Policy: js-profiling header (shard dev and the playground send it). |
| `perf/span-mismatch` | @aethervtt/shard-core | Every profiler.begin(span) needs one profiler.end(token), in the same frame. |
| `perf/span-overflow` | @aethervtt/shard-core | A span that begins in a loop needs its end inside the loop too. |
| `perf/too-many-spans` | @aethervtt/shard-core | Span names are fixed strings (e.g. "terrain/encode"), not per-entity or per-frame text. |
| `perf/unknown-budget` | @aethervtt/shard-core | Add it to bench/perf/budgets.json with a number for every machine and a note. |
| `physics/both-dimensions` | @aethervtt/shard-physics | Enable one physics plugin per app: physics3d for 3D games, physics2d for 2D. |
| `physics/character-has-body` | @aethervtt/shard-physics | The controller makes its own kinematic body and capsule. Remove RigidBody and Collider, or put extra colliders on a child. |
| `physics/invalid-shape` | @aethervtt/shard-physics | Check radius, halfExtents, halfHeight, points, or the mesh. |
| `physics/not-a-character` | @aethervtt/shard-physics | moveAndSlide moves CharacterController capsules. Add one, and CharacterSuspended to move it only this way. |
| `physics/not-ready` | @aethervtt/shard-physics | Add the physics3d or physics2d plugin and await app.init() before querying. |
| `physics/track-body` | @aethervtt/shard-physics |  |
| `physics/track-cancelled` | @aethervtt/shard-physics | Its signal was aborted or its client disposed: nothing to fix, record again when needed. |
| `physics/track-client-disposed` | @aethervtt/shard-physics | Create another with createTrackClient. |
| `physics/track-diverged` | @aethervtt/shard-physics | Check its speed, mass and colliders; a smaller step or ccd can help. |
| `physics/track-invalid` | @aethervtt/shard-physics | Pass the ArrayBuffer encodeTrack made, whole. |
| `physics/track-scene` | @aethervtt/shard-physics | See TrackScene in @aethervtt/shard-physics/track. |
| `physics/track-version` | @aethervtt/shard-physics | Record it again with this build, or play it with the build that recorded it. |
| `physics/unknown-settle-rule` | @aethervtt/shard-physics |  |
| `physics/unknown-surface` | @aethervtt/shard-physics | Name a *.surface.json, or a preset such as physics/gravel.surface.json. |
| `physics/unsupported-shape` | @aethervtt/shard-physics | 2D shapes: ball, cuboid, capsule, convex, trimesh, heightfield, segment, polyline. |
| `physics/worker-crashed` | @aethervtt/shard-physics | The next recording starts a new worker. |
| `platform/bad-storage-key` | @aethervtt/shard-platform-node | Keys are relative paths like "saves/slot1.json". |
| `platform/codec-fetch` | @aethervtt/shard-platform-node |  |
| `platform/fs-not-found` | @aethervtt/shard-platform | Add it to export.include in shard.json if the game loads it by a computed path. |
| `platform/fs-read-only` | @aethervtt/shard-platform-web | Writes need a writable host such as Studio or the CLI. |
| `platform/no-storage` | @aethervtt/shard-platform-web | Private browsing modes and some embedded webviews disable it. |
| `platform/node-codec` | @aethervtt/shard-platform-node |  |
| `platform/worker-crashed` | @aethervtt/shard-platform | The pool started a replacement; the job can be retried. |
| `platform/worker-no-export` | @aethervtt/shard-platform | Worker functions are named exports of the module passed to run(). |
| `platform/workers-disposed` | @aethervtt/shard-platform |  |
| `prefab/cycle` | @aethervtt/shard-scene | A prefab can’t contain or extend itself, directly or through others. |
| `prefab/duplicate-name` | @aethervtt/shard-scene | Rename the child, or change the generated one with "overrides" instead. |
| `prefab/invalid` | @aethervtt/shard-scene | Write { "version": 1, "root": { "name": "...", "components": {...}, "children": [...] } }, or a variant with "extends". |
| `prefab/invalid-component` | @aethervtt/shard-scene |  |
| `prefab/not-an-instance` | @aethervtt/shard-protocol | Pass the entity with scene/PrefabInstance or scene/SceneInstance, e.g. "player-ship". |
| `prefab/not-found` | @aethervtt/shard-scene | Pass a *.prefab.json path under an asset root (run `shard import` for new files), or register one with registerPrefab. |
| `prefab/not-loaded` | @aethervtt/shard-scene | Preload it with `await loadPrefab(world, path)`, or place it with scene/PrefabInstance, which waits for it to load. |
| `prefab/read-only` | @aethervtt/shard-scene | Apply from the CLI or Studio, which can write the project folder. |
| `prefab/stale-override` | @aethervtt/shard-scene | The prefab changed (a renamed or removed entity?). The override is kept in the file; fix or delete it. |
| `prefab/unknown-field` | @aethervtt/shard-scene | A prefab has "root" (an entity), or "extends" plus "rootComponents", "overrides", and "children" (a variant). |
| `prefab/unknown-path` | @aethervtt/shard-scene | Override paths are relative to the root, e.g. "Hull" or "Hull/Cockpit". |
| `prefab/unsupported-version` | @aethervtt/shard-scene |  |
| `procgen/bad-file` | @aethervtt/shard-procgen | A generator file has "generator", "seed", and "params". |
| `procgen/bad-mesh` | @aethervtt/shard-procgen | Detail 6 is already 40 962 vertices. |
| `procgen/bad-name` | @aethervtt/shard-procgen | Generator names are "<namespace>/<Name>", e.g. "star-explorer/Rock". |
| `procgen/bad-output` | @aethervtt/shard-procgen | Use "mesh", "texture", "data", "entities", or a data type (project.dataAsset). |
| `procgen/bad-params` | @aethervtt/shard-procgen | Seeds are integers from 0 to 4294967295; derive child seeds with ctx.childSeed. |
| `procgen/cycle` | @aethervtt/shard-procgen | A generator that calls itself needs different params or a different seed (ctx.childSeed) each level. |
| `procgen/dependency-failed` | @aethervtt/shard-procgen | Add the plugin that defines the asset type to the project. |
| `procgen/generator-failed` | @aethervtt/shard-procgen | The error is in the generator; procgen.run with the same seed and params reproduces it. |
| `procgen/no-preview` | @aethervtt/shard-procgen | procgen.run returns the value summary; asset.get shows it. |
| `procgen/nondeterministic` | @aethervtt/shard-procgen | Generators are pure: use ctx.rng for randomness and pass times in as params. |
| `procgen/not-generated` | @aethervtt/shard-procgen | Pass the ref generate() returned, a gen: guid, or a procedural: path. |
| `procgen/output-mismatch` | @aethervtt/shard-procgen | Use its output as a handle instead (a mesh: render/Mesh3d { "mesh": { "path": "procedural:…" } }). |
| `procgen/undeclared-dependency` | @aethervtt/shard-procgen | ctx.load takes the handles in the params (declare a t.handle param and pass the asset in). |
| `procgen/unknown-generator` | @aethervtt/shard-procgen | Name a generator ("star-explorer/StarSystem") or a *.gen.json#Generator. |
| `procgen/unknown-task` | @aethervtt/shard-procgen | The worker module runs the project code that registers it: rebuild it (`shard dev` does on save), or check the host bundles `@aethervtt/shard-procgen/worker`’s runTask. |
| `procgen/worker-bundle-failed` | @aethervtt/shard-node | The project code has to bundle for browsers (no Node built-ins). |
| `project/bundle-failed` | @aethervtt/shard-node |  |
| `project/entry-failed` | @aethervtt/shard-node | The entry must be a module whose default export is defineProject({...}). |
| `project/entry-invalid` | @aethervtt/shard-node | End the file with `export default project`, where project = defineProject({...}). |
| `project/invalid-json` | @aethervtt/shard-project |  |
| `project/invalid-manifest` | @aethervtt/shard-project |  |
| `project/invalid-name` | @aethervtt/shard-project | Use lowercase letters, digits, and dashes, starting with a letter (e.g. "star-explorer"). |
| `project/migration-failed` | @aethervtt/shard-project | Bump the component version and convert the old value in `migrate`, or change the field back. |
| `project/namespace` | @aethervtt/shard-project |  |
| `project/no-bundler` | @aethervtt/shard-project | Pass "url" with a built bundle. |
| `project/not-found` | @aethervtt/shard-project | Run `shard init <dir>` to create a project, or run from a project folder. |
| `project/not-multiplayer` | @aethervtt/shard-node | Call project.net({ replicate, commands, … }) in the entry to make it multiplayer. |
| `project/reload-failed` | @aethervtt/shard-project |  |
| `project/unknown-plugin` | @aethervtt/shard-project |  |
| `protocol/internal` | @aethervtt/shard-protocol |  |
| `protocol/invalid-components` | @aethervtt/shard-protocol |  |
| `protocol/invalid-params` | @aethervtt/shard-protocol |  |
| `protocol/invalid-position64` | @aethervtt/shard-protocol | Pass { "position64": [x, y, z], "grid": <grid> } together. |
| `protocol/method-not-allowed` | @aethervtt/shard-protocol |  |
| `protocol/no-files` | @aethervtt/shard-protocol |  |
| `protocol/no-preview` | @aethervtt/shard-protocol | Previews exist for textures, materials, meshes, scenes, and types that register one. |
| `protocol/no-renderer` | @aethervtt/shard-protocol |  |
| `protocol/no-view` | @aethervtt/shard-protocol |  |
| `protocol/not-a-grid` | @aethervtt/shard-protocol | Pass "grid": the id or path of an entity with transform/Grid. |
| `protocol/unknown-component` | @aethervtt/shard-protocol | schema.list returns every component name. |
| `protocol/unknown-debug-view` | @aethervtt/shard-protocol | Use 'clusters', 'cascades', 'lod', 'culling', 'none', 'shadow-map:<light>', or one a plugin adds (water's 'water-info'). |
| `protocol/unknown-entity` | @aethervtt/shard-protocol | Pass an entity id from world.query, or a scene path like "ship/camera". |
| `protocol/unknown-overlay` | @aethervtt/shard-protocol |  |
| `protocol/unknown-owner` | @aethervtt/shard-protocol | owners.describe with no name lists every live owner. |
| `protocol/unknown-resource` | @aethervtt/shard-protocol |  |
| `protocol/unsettable-resource` | @aethervtt/shard-protocol | Only resources that are plain JSON objects can be set. |
| `ragdoll/bad-hit` | @aethervtt/shard-ragdoll |  |
| `ragdoll/bad-limit` | @aethervtt/shard-ragdoll |  |
| `ragdoll/invalid-asset` | @aethervtt/shard-ragdoll |  |
| `ragdoll/no-asset` | @aethervtt/shard-ragdoll | ragdoll.describe without an entity lists every simulated ragdoll. |
| `ragdoll/skeleton-mismatch` | @aethervtt/shard-ragdoll | Every body but one needs a body among its joint’s ancestors (or a declared parent). |
| `ragdoll/unknown-joint` | @aethervtt/shard-ragdoll | Body names are joint names (the last segment of the skin’s joint paths). |
| `render/atmosphere-inside-ground` | @aethervtt/shard-render | Give it a positive thickness (Earth 60 000 m). |
| `render/bad-vector` | @aethervtt/shard-render |  |
| `render/capture-format` | @aethervtt/shard-render |  |
| `render/data-textures-not-loaded` | @aethervtt/shard-render | Await loadDataTextures() before making DataStores on a baseline device. |
| `render/disposed` | @aethervtt/shard-render |  |
| `render/duplicate-node` | @aethervtt/shard-render |  |
| `render/feature-missing` | @aethervtt/shard-render | Add materialNoisePlugin from '@aethervtt/shard-render/noise'. |
| `render/foliage-meshes` | @aethervtt/shard-render | Fewer variants: 4–8 read as unique once scaled and rotated. |
| `render/foliage-patch` | @aethervtt/shard-render | positions and normals: 3 floats per grid point; density: 1. |
| `render/globals-full` | @aethervtt/shard-render | Plugins share shard::globals’ data array; reserve fewer slots. |
| `render/gpu-timing-unavailable` | @aethervtt/shard-render | Ablation reads gpu:frame, which needs the 'timestamp-query' feature. |
| `render/graph-cycle` | @aethervtt/shard-render | Check reads/writes and `after` on these nodes. |
| `render/invalid-persistent-block` | @aethervtt/shard-render | Free exactly what allocPersistent returned, once. |
| `render/invalid-persistent-size` | @aethervtt/shard-render | Allocate at least one vec4. |
| `render/invalid-screen-effect` | @aethervtt/shard-render | A screen effect has a kind, a radius of at least 0, and at most 8 params. |
| `render/material-field-clash` | @aethervtt/shard-render | Give the field another name, or use extends: "none". |
| `render/material-noise-name` | @aethervtt/shard-render | Use lowercase letters, digits, and underscores: { detail: "assets/noise/rock.noise.json" }. |
| `render/missing-resource` | @aethervtt/shard-render | Declare it in a node's `writes` (as a transient texture) or with graph.declare. |
| `render/morph-target-range` | @aethervtt/shard-render | Pack only targets every part's mesh has; the part draws without morphs. |
| `render/no-positions` | @aethervtt/shard-render |  |
| `render/no-shadow-map` | @aethervtt/shard-render | Set shadows: true on the light, and check render.describe for the shadow budget. |
| `render/no-slot` | @aethervtt/shard-render | Run a frame after spawning it. |
| `render/no-view` | @aethervtt/shard-render | Spawn an entity with Camera3d, or pass the camera to pick from. |
| `render/noise-graph-missing` | @aethervtt/shard-render | noise paths name *.noise.json assets, e.g. { detail: "assets/noise/rock.noise.json" }. |
| `render/not-an-atmosphere` | @aethervtt/shard-render | Pass the entity that has render/Atmosphere (render.describe lists each camera’s). |
| `render/not-ready` | @aethervtt/shard-render | Await app.init() so the render plugin can create the GPU device. |
| `render/out-too-small` | @aethervtt/shard-render |  |
| `render/persistent-double-free` | @aethervtt/shard-render | Free each block once, with the size it was allocated with. |
| `render/refraction-blend` | @aethervtt/shard-render | Leave blend out (or "mask"): mix in what is behind it in the shader, with shard::refraction. |
| `render/registry-conflict` | @aethervtt/shard-render | Two definitions (two apps or bundles) share the name. Rename one, or share the definition. |
| `render/shader-data-full` | @aethervtt/shard-render | A game’s materials share shard::shader_data’s 1024 slots; reserve fewer, or pack values tighter. |
| `render/surface-device` | @aethervtt/shard-render | Pass the GpuContext the surface was added to (surface.gpu), or omit gpu. |
| `render/texture-color-space-mismatch` | @aethervtt/shard-render | Set its usage to match the slot in its .meta, and the copy goes. |
| `render/too-many-joints` | @aethervtt/shard-render | Split the mesh, or remove helper bones before exporting. It draws in bind pose. |
| `render/unknown-buffer` | @aethervtt/shard-render |  |
| `render/unknown-camera` | @aethervtt/shard-render | Pass a Camera3d entity that has rendered at least one frame. |
| `render/unknown-material-type` | @aethervtt/shard-render |  |
| `render/unknown-node` | @aethervtt/shard-render |  |
| `render/unknown-variant-source` | @aethervtt/shard-render |  |
| `render/variant-entry` | @aethervtt/shard-render |  |
| `render/variant-material` | @aethervtt/shard-render |  |
| `render/view-binding-collision` | @aethervtt/shard-render | Take a binding of the view group from VIEW_BINDINGS (view-bindings.ts), and add new ones there. |
| `render/which-atmosphere` | @aethervtt/shard-render | Pass entity: an entity with render/Atmosphere. |
| `retarget/unmapped-root` | @aethervtt/shard-animation | Add it to the joint map (*.jointmap.json): { "joints": { "<source>": "<target>" } }. |
| `runtime/disposed` | @aethervtt/shard-runtime | Create a new App; a disposed one has released its GPU objects and listeners. |
| `save/bad-slot` | @aethervtt/shard-save | Slots are letters, digits, "-", and "_" (e.g. "slot1", "autosave"). |
| `save/invalid` | @aethervtt/shard-save |  |
| `save/invalid-settings` | @aethervtt/shard-save |  |
| `save/missing-scene` | @aethervtt/shard-save | The scene file was moved or deleted since the save was made. |
| `save/not-found` | @aethervtt/shard-save | save.list shows the saved slots. |
| `save/section-failed` | @aethervtt/shard-save |  |
| `save/stale-entity` | @aethervtt/shard-save | The prefab was moved or deleted since the save was made. |
| `save/stale-field` | @aethervtt/shard-save | Give the component a version and a migrate that renames or drops the field. |
| `save/unknown-component` | @aethervtt/shard-save | The component was renamed or removed from the code; its saved data is skipped. |
| `save/unknown-resource` | @aethervtt/shard-save | The resource was renamed, removed, or lost its persist option; its saved value is skipped. |
| `save/unknown-section` | @aethervtt/shard-save | The section is defined with defineSaveSection; was it renamed, or is its plugin missing? Its saved data is skipped. |
| `save/unknown-settings` | @aethervtt/shard-save |  |
| `save/version-mismatch` | @aethervtt/shard-save |  |
| `scatter/bad-point` | @aethervtt/shard-scatter | Pass an entity id or a scene path. |
| `scatter/density-too-high` | @aethervtt/shard-scatter | Lower the density or the spacing: items keep `spacing` apart on a jittered lattice. |
| `scatter/duplicate-rule` | @aethervtt/shard-scatter | Rule names are unique within a set: saves and `avoid` refer to them. |
| `scatter/item-not-mesh` | @aethervtt/shard-scatter | Set "generator" (a mesh generator) or "prefab". |
| `scatter/no-items` | @aethervtt/shard-scatter | Add an item: { "generator": "shard/Rock" } or { "prefab": { "path": "…" } }. |
| `scatter/no-surface` | @aethervtt/shard-scatter | Give a Planet (or a Biome) a scatter set, or add scatter/ScatterSurface to a mesh entity; and add the scatter plugin. |
| `scatter/not-a-surface` | @aethervtt/shard-scatter | scatter.describe lists every surface with its entity and scene path. |
| `scatter/not-ready` | @aethervtt/shard-scatter | Sets and item meshes load asynchronously; step a frame and ask again. |
| `scatter/unknown-field` | @aethervtt/shard-scatter |  |
| `scatter/unknown-rule` | @aethervtt/shard-scatter |  |
| `scatter/which-surface` | @aethervtt/shard-scatter | Pass surface: an entity id or a scene path (scatter.describe lists them). |
| `scene/already-loaded` | @aethervtt/shard-scene | Use reloadScene to replace it, or pass a different id. |
| `scene/asset-unavailable` | @aethervtt/shard-scene |  |
| `scene/conflicting-fields` | @aethervtt/shard-scene |  |
| `scene/derived-component` | @aethervtt/shard-scene |  |
| `scene/duplicate-name` | @aethervtt/shard-scene | Names must be unique among siblings; they form entity paths. |
| `scene/invalid` | @aethervtt/shard-scene |  |
| `scene/invalid-asset` | @aethervtt/shard-scene | Materials: { "type": "Material", "value": {...} }. Meshes: { "type": "Mesh", "procedural": "sphere", "params": {...} }. |
| `scene/invalid-name` | @aethervtt/shard-scene |  |
| `scene/invalid-procedural-param` | @aethervtt/shard-scene |  |
| `scene/not-loaded` | @aethervtt/shard-scene |  |
| `scene/unknown-component` | @aethervtt/shard-scene | Use a registered name like "core/Transform" or "render/Camera3d" (see .agents/components.md). |
| `scene/unknown-entity-path` | @aethervtt/shard-scene |  |
| `scene/unknown-field` | @aethervtt/shard-scene |  |
| `scene/unknown-procedural` | @aethervtt/shard-scene |  |
| `scene/unknown-procedural-param` | @aethervtt/shard-scene |  |
| `scene/unknown-resource` | @aethervtt/shard-scene |  |
| `scene/unsupported-version` | @aethervtt/shard-scene |  |
| `schema/ambiguous-name` | @aethervtt/shard-core | Two modules define the same name. Rename one, or import the shared definition. |
| `schema/asset-not-found` | @aethervtt/shard-core | Check the path, or that the asset has been imported. |
| `schema/asset-type-mismatch` | @aethervtt/shard-core |  |
| `schema/binary-missing-component` | @aethervtt/shard-core | Add the component before decoding into the row. |
| `schema/binary-truncated` | @aethervtt/shard-core | The data was cut short, or written by a different schema. |
| `schema/duplicate-name` | @aethervtt/shard-core | Two definitions share a name. Rename one, or import the existing definition. |
| `schema/future-version` | @aethervtt/shard-core |  |
| `schema/invalid-enum` | @aethervtt/shard-core |  |
| `schema/invalid-field` | @aethervtt/shard-core |  |
| `schema/invalid-name` | @aethervtt/shard-core | Use "namespace/PascalName", e.g. "game/Health". |
| `schema/invalid-quantize` | @aethervtt/shard-core | Use a positive step, such as 0.01. |
| `schema/invalid-version` | @aethervtt/shard-core | Versions are integers starting at 1. |
| `schema/missing-field` | @aethervtt/shard-core | Give a "guid", a "path", or both. |
| `schema/missing-migration` | @aethervtt/shard-core |  |
| `schema/out-of-range` | @aethervtt/shard-core |  |
| `schema/persist-needs-schema` | @aethervtt/shard-core | Give it a schema (defineSchema) so saves can validate and migrate it. |
| `schema/redefinition-active` | @aethervtt/shard-core |  |
| `schema/type-mismatch` | @aethervtt/shard-assets | Give the base file by path: { "path": "data/weapons/laser.weapon.json" }. |
| `schema/unknown-field` | @aethervtt/shard-ui |  |
| `schema/unknown-preset` | @aethervtt/shard-core |  |
| `schema/unresolved-entity` | @aethervtt/shard-core | Entity paths are resolved by the scene loader; check the path exists. |
| `shader/bake-version` | @aethervtt/shard-shader | Bake again with this version of Shard. |
| `shader/baseline-data` | @aethervtt/shard-shader |  |
| `shader/compile` | @aethervtt/shard-shader |  |
| `shader/data-misplaced` | @aethervtt/shard-shader | @data @group(2) @binding(0) var<storage, read> name: array<T>; |
| `shader/fragment-kernel` | @aethervtt/shard-shader | Only image kernels run as fragment passes: one storage texture, stored at the invocation id. |
| `shader/hook-signature-mismatch` | @aethervtt/shard-shader |  |
| `shader/invalid-path` | @aethervtt/shard-shader | Use lowercase `package::dir::name`, e.g. `project::water`. |
| `shader/link` | @aethervtt/shard-shader |  |
| `shader/link-unknown-module` | @aethervtt/shard-shader | Check the import path, or register the module. |
| `shader/link-unresolved` | @aethervtt/shard-shader |  |
| `shader/unknown-hook` | @aethervtt/shard-shader | Only functions marked @hook can be overridden. |
| `shader/unsupported-field` | @aethervtt/shard-shader | GPU structs take numbers, bools, enums, vectors, colors, matrices, and structs with a `wgsl` option. f64 fields are not allowed; other object fields are skipped. |
| `shader/watch-unsupported` | @aethervtt/shard-shader |  |
| `sky/bad-time` | @aethervtt/shard-sky | Use "18:30", "6pm", "6:15am", "0630", or a number of hours. |
| `sprite/atlas-too-large` | @aethervtt/shard-sprite | Raise maxSize, or split the images into several atlases. |
| `sprite/bad-chunk` | @aethervtt/shard-sprite |  |
| `sprite/bad-flag` | @aethervtt/shard-sprite | Flags are fx, fy and r90, joined by +. |
| `sprite/duplicate-region` | @aethervtt/shard-sprite | Region names are unique within an atlas. |
| `sprite/invalid-occluder` | @aethervtt/shard-sprite | Give polygons 3+ points without crossing edges, boxes a nonzero size, and collider occluders a cuboid, ball, capsule, or convex Collider. |
| `sprite/invalid-tilemap` | @aethervtt/shard-sprite | Chunk keys are "cx,cy": the chunk column and row from the top left. |
| `sprite/no-atlas` | @aethervtt/shard-sprite |  |
| `sprite/no-layer` | @aethervtt/shard-sprite |  |
| `sprite/no-palette` | @aethervtt/shard-sprite | Save it once with its atlas (tilemapToJson(data, { atlas })) to give it a palette. |
| `sprite/no-texture` | @aethervtt/shard-sprite |  |
| `sprite/not-a-tilemap` | @aethervtt/shard-sprite |  |
| `sprite/tile-out-of-range` | @aethervtt/shard-sprite |  |
| `sprite/tilemap-needs-atlas` | @aethervtt/shard-sprite | Its tiles are atlas regions: pass the atlas so they can be named (the palette). |
| `sprite/tilemap-not-loaded` | @aethervtt/shard-sprite | Wait for its TilemapData asset, or create one with TilemapData.create. |
| `sprite/unencodable-tile` | @aethervtt/shard-sprite | Region names in rows have no spaces, ":", "*" or "+". Save with encoding base64. |
| `sprite/unknown-tile` | @aethervtt/shard-sprite | Rename it to a region the atlas has, or add the region to the atlas. |
| `sprite/unknown-tilemap` | @aethervtt/shard-sprite | Name a *.tilemap.json asset by path or guid that a Tilemap in the world uses. |
| `sprite/unsupported-image` | @aethervtt/shard-sprite |  |
| `structure/breach-overlaps-opening` | @aethervtt/shard-structure | Move or narrow the Breach: an opening is already a way through (a door or window gate). |
| `structure/door-too-narrow` | @aethervtt/shard-structure | Widen the door, or give the NavMesh a smaller agentRadius or cellSize: an opening needs 2·⌈r/cs⌉·cs + 4·cs to pass at any alignment. |
| `structure/too-many-blocked-lights` | @aethervtt/shard-structure | Raise StructureSettings.interior.maxBlockedLights, or block fewer lights (each row costs one texture row). |
| `terrain/bad-direction` | @aethervtt/shard-terrain | Pass a direction from the planet’s center in its frame, e.g. the position of a point on it. |
| `terrain/bad-edit` | @aethervtt/shard-terrain | e.g. { "edit": { "shape": { "circle": { "at": [300, 300], "radius": 10 } }, "raise": 2 } } or { "stroke": { "brush": "smooth", "radius": 8, "strength": 0.5, "points": [[300, 300], [340, 310]] } }. |
| `terrain/bad-generator` | @aethervtt/shard-terrain | Names are "<namespace>/<Name>", e.g. "risen/Ground". |
| `terrain/bad-generator-output` | @aethervtt/shard-terrain | Heights are metres and weights 0–1, for every sample of the area it was asked for. |
| `terrain/bad-points` | @aethervtt/shard-terrain | Points are metres from the terrain’s corner, e.g. { "points": [[120, 300]] }. |
| `terrain/bad-resolution` | @aethervtt/shard-terrain | Use 17, 33 (the default), 65, or 129 vertices per chunk edge. |
| `terrain/bad-size` | @aethervtt/shard-terrain | Terrains run from 256 m to 64 km a side. Bigger worlds are planets (0043). |
| `terrain/bad-source` | @aethervtt/shard-terrain | A source made in code finds its noise graphs, heightmaps and textures by path in the asset server: import them first. |
| `terrain/bad-spacing` | @aethervtt/shard-terrain | Sample spacing is the leaf vertex spacing: 1 m for most open worlds, 0.5 m for detailed ground. |
| `terrain/bake-failed` | @aethervtt/shard-terrain | Check the project cache is writable (.shard/cache/terrain), then run `shard terrain bake --force`. |
| `terrain/climate-outputs` | @aethervtt/shard-terrain | Name the two climate layers "temperature" and "moisture"; each should stay in [−1, 1]. |
| `terrain/corrupt-pack` | @aethervtt/shard-terrain | The pack is damaged or from another bake: `shard terrain bake --force` rewrites it. |
| `terrain/edits-mismatch` | @aethervtt/shard-terrain | Edits load into the terrain they were saved from; its size and spacings must match. |
| `terrain/generator-failed` | @aethervtt/shard-terrain | Terrain generators run on workers and the main thread; they must not throw for any (x, z). |
| `terrain/heightmap-format` | @aethervtt/shard-terrain | Heightmaps are 16-bit grayscale PNGs, or .r16/.r32 raw files with "width" and "height" in their .meta settings. An 8-bit PNG is a texture, not a heightmap. |
| `terrain/missing-pack` | @aethervtt/shard-terrain | The terrain isn’t baked (or was baked for another grid): `shard terrain bake`. |
| `terrain/no-planet` | @aethervtt/shard-terrain | Add terrain/Planet (with a Grid) to an entity, and the terrain plugin to the app. |
| `terrain/no-source` | @aethervtt/shard-cli | Terrain sources are *.terrain.json files under the asset roots; `shard import` lists failures. |
| `terrain/no-terrain` | @aethervtt/shard-terrain | Add terrain/Terrain (with a Grid and a *.terrain.json source) to an entity. |
| `terrain/not-a-planet` | @aethervtt/shard-terrain | Add terrain/Planet (and a Grid) to the planet entity, and the terrain plugin to the app. |
| `terrain/not-a-terrain` | @aethervtt/shard-terrain | terrain.describe lists every terrain with its entity and scene path. |
| `terrain/not-ready` | @aethervtt/shard-terrain | Its graphs and biomes load asynchronously; step a frame (or await the asset loads) first. |
| `terrain/out-of-bounds` | @aethervtt/shard-terrain | Points are metres from the terrain’s corner in its frame. |
| `terrain/out-of-range` | @aethervtt/shard-terrain | Widen heightRange to cover them (heights are 16-bit over it), or lower the layers that push past it. |
| `terrain/radius-too-large` | @aethervtt/shard-terrain | Rocky planets go up to about 16 000 km; gas giants have no surface (spec 0046 renders them). |
| `terrain/stale-page` | @aethervtt/shard-terrain | Nothing to do: the page bakes again from the new stack when it is wanted. |
| `terrain/too-many-biomes` | @aethervtt/shard-terrain | Merge similar biomes, or split the planet’s surface into fewer, broader ones. |
| `terrain/too-many-layers` | @aethervtt/shard-terrain | Merge layers that look alike, or share texture array layers between them. |
| `terrain/unknown-field` | @aethervtt/shard-terrain |  |
| `terrain/unknown-generator` | @aethervtt/shard-terrain | Define it with defineTerrainGenerator in the project’s scripts, which run before the terrain bakes (and in the worker module). |
| `terrain/unknown-layer` | @aethervtt/shard-terrain |  |
| `terrain/unknown-spline` | @aethervtt/shard-terrain | Define it under "splines". |
| `terrain/which-planet` | @aethervtt/shard-terrain | Pass planet: an entity id or a scene path (terrain.describe lists them). |
| `terrain/which-terrain` | @aethervtt/shard-terrain | Pass terrain: an entity id or a scene path (terrain.describe lists them). |
| `testing/missing-component` | @aethervtt/shard-testing |  |
| `testing/unknown-entity` | @aethervtt/shard-testing | Use a scene path like "ship/camera" or an entity id. |
| `text/font-parse-failed` | @aethervtt/shard-text | Fonts import from .ttf and .otf files (TrueType or CFF outlines). |
| `text/import-failed` | @aethervtt/shard-text |  |
| `text/invalid-metrics` | @aethervtt/shard-text | Re-import the font (`shard import`). |
| `text/not-loaded` | @aethervtt/shard-protocol | asset.list shows fonts (type Font); pass a .ttf or .otf path. |
| `texture/decode-failed` | @aethervtt/shard-texture |  |
| `texture/invalid` | @aethervtt/shard-texture |  |
| `texture/invalid-array` | @aethervtt/shard-texture |  |
| `texture/normal-map-mismatch` | @aethervtt/shard-sprite | A normal-map companion must match its image pixel for pixel. |
| `texture/nothing-to-pack` | @aethervtt/shard-texture | Without either, leave metallicRoughnessTexture empty: the scalar factors apply. |
| `texture/transcoder-unavailable` | @aethervtt/shard-texture | Basis Universal ships in @aethervtt/shard-texture/vendor/basis; check the files are present. |
| `texture/unsupported-format` | @aethervtt/shard-texture | Use a 2D image, a 2D array (*.texarray.json), or a cube map (6 faces). |
| `texture/wrong-kind` | @aethervtt/shard-texture | Decode them as RGBA8 (kind "u8"). |
| `transform/cell-outside-grid` | @aethervtt/shard-scene | Nest the entity directly under an entity with transform/Grid, or remove its GridCell. |
| `transform/grid-cycle` | @aethervtt/shard-transform | Check the ChildOf chain of your Grid entities. |
| `transform/multiple-origins` | @aethervtt/shard-scene | Keep one transform/FloatingOrigin per world, usually on the camera. |
| `transform/not-a-grid` | @aethervtt/shard-transform | Pass an entity that has the transform/Grid component. |
| `transform/translation-outside-cell` | @aethervtt/shard-scene | Split the position into transform/GridCell (whole cells) plus a translation under one cell, or place it with entity.patch { "position64": [x, y, z], "grid": <grid> }. |
| `ui/ambiguous-path` | @aethervtt/shard-ui |  |
| `ui/disabled` | @aethervtt/shard-ui | Set disabled to false on its UiButton or UiToggle first. |
| `ui/hidden` | @aethervtt/shard-ui | A node with display none, under a hidden anchor, or outside a root can't be clicked. |
| `ui/invalid-length` | @aethervtt/shard-ui | Use pixels (120 or "120"), a percent of the parent ("50%"), or "auto". |
| `ui/no-root` | @aethervtt/shard-ui | Parent it (ChildOf) under an entity with ui/UiRoot, or add UiRoot to the top node. |
| `ui/not-clickable` | @aethervtt/shard-ui | ui.click takes the path of a node with ui/UiButton or ui/UiToggle (see ui.describe). |
| `ui/not-focusable` | @aethervtt/shard-ui | Focus takes a node with UiButton, UiToggle, UiSlider, or UiTextInput. |
| `ui/unknown-node` | @aethervtt/shard-ui | Pass an entity id or a scene path of a node under a UiRoot (ui.describe lists them). |
| `ui/unknown-state` | @aethervtt/shard-ui |  |
| `ui/unknown-style` | @aethervtt/shard-ui | Add it to the root's *.theme.json styles, or fix UiNode.style (ui.describe shows each node's). |
| `vector/invalid-geometry` | @aethervtt/shard-vector | A region shape is { kind: 'rect' \| 'polygon' \| 'multipolygon' \| 'brush', ... } in world (x, z). |
| `vehicle/bad-axle` | @aethervtt/shard-vehicle | VehicleWheel.axle indexes Vehicle.axles (0 is the first). |
| `vehicle/bad-curve` | @aethervtt/shard-vehicle | VehicleEngine.torque: (rpm, N·m) points, rpm increasing. |
| `vehicle/bad-gears` | @aethervtt/shard-vehicle | Forward ratios descend; raise upshift, lower downshift, or space the ratios closer. |
| `vehicle/bad-sprung-mass` | @aethervtt/shard-vehicle | Move physics/Mass.centerOfMass between the wheels (or hitch a trailer with a Joint). |
| `vehicle/no-wheels` | @aethervtt/shard-vehicle | Name wheel nodes wheel_fl, wheel_fr… (or tire_*), or keep them as separate round meshes at the bottom of the model. |
| `vehicle/not-a-vehicle` | @aethervtt/shard-vehicle | vehicle.describe without an entity lists every vehicle. |
| `vehicle/not-dynamic` | @aethervtt/shard-vehicle | A vehicle chassis is a RigidBody { kind: "dynamic" } with colliders and Mass. |
| `vehicle/seat-taken` | @aethervtt/shard-vehicle | Pick another VehicleSeat, or exitVehicle the occupant first. |
| `vehicle/unknown-tire` | @aethervtt/shard-vehicle |  |
| `verify/approval-needs-reason` | @aethervtt/shard-verify | Say why it looks the way it does: shard approve <shot> --reason "Shadows are softer since 0058". |
| `verify/idle-timeout` | @aethervtt/shard-verify | Holding nothing: it was slow, not stuck; raise the plan's timeoutMs. |
| `verify/invalid-json` | @aethervtt/shard-verify |  |
| `verify/invalid-plan` | @aethervtt/shard-verify | Plans follow .shard/schemas/capture-plan.schema.json. |
| `verify/invalid-record` | @aethervtt/shard-verify | Records follow .shard/schemas/perf-record.schema.json. |
| `verify/no-browser` | @aethervtt/shard-verify |  |
| `verify/no-canvas` | @aethervtt/shard-verify |  |
| `verify/no-metrics` | @aethervtt/shard-verify | Add metricsPlugin() from @aethervtt/shard-verify/metrics to the app. |
| `verify/not-found` | @aethervtt/shard-verify |  |
| `verify/not-ready` | @aethervtt/shard-verify |  |
| `verify/not-usable` | @aethervtt/shard-verify | The host calls app.markUsable() once the scene is interactive; records start after the frame that follows. |
| `verify/size-mismatch` | @aethervtt/shard-verify | Check the viewport and DPR in the plan, or approve the new size with a reason. |
| `verify/unknown-shot` | @aethervtt/shard-verify |  |
| `verify/unknown-step` | @aethervtt/shard-verify |  |
| `water/bad-cascades` | @aethervtt/shard-water | Give 1–4 cascades, largest first, e.g. [{ "length": 250 }, { "length": 17 }, { "length": 5 }], and a resolution of 128, 256 or 512. |
| `water/bad-spline` | @aethervtt/shard-water |  |
| `water/unknown-optics` | @aethervtt/shard-water |  |
| `water/waves-need-ocean` | @aethervtt/shard-water | Put OceanWaves on an ocean or lake body. |
| `wind/bad-direction` | @aethervtt/shard-wind | Give wind/Wind a non-zero direction, or set speed to 0 for calm. It is calm until then. |
