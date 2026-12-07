# 0140 — Handles: on-object arrows, crosses, buttons and rings, drawn and hit-tested from one list

- **Status:** draft (built 2026-12-07). Implemented once its criteria pass in CI.
- **Packages:** `@aethervtt/shard-handles` (new), `@aethervtt/shard-render` (`Outline.fill`)
- **Depends on:** 0007, 0020, 0057, 0064

## Context

0057 left authoring handles to the host's DOM. A build mode in the style of The Sims or Paralives
(Aether's, prototyped on `prototype/build-lab`) needs chunky handles on the object instead: arrows on
a wall's faces to push it, a vertical arrow to raise its top, a move cross, a flat arrow on a floor,
a round button, a ring to turn a piece. They have to be the same size on screen at any zoom, read
over any surface, stay visible (faintly) behind walls, and be grabbed by a finger. The prototype drew
them as lit meshes with a white rim and hit-tested them with a second, hand-written description of
the same shapes. This spec makes that an engine feature with one description for both.

## Goals

- A handle is plain data: shape, anchor, direction, optional face normal, size in CSS pixels (or
  world units), colour and state. The same list draws them and hit-tests them.
- Shapes: `arrow` (face push, height, floor arrow), `double` (slide along), `cross` (move),
  `button` (round), `ring` (turn).
- Constant size on screen in both perspective and top-down orthographic views; optional world
  clamps.
- Faint where something hides them; hover, active and disabled states; a short pop-in.
- Hit testing returns the handle, its part and the distance in pixels, with targets at least 44
  CSS px across. Drags return the pointer's motion projected on the handle's axis, its plane, or
  as an angle about its normal.
- WebGPU and the WebGL2 baseline: handles are ordinary meshes with a material (0020) and an
  `Outline` (0057), both of which run on baseline.

## Non-goals

- Text labels. The prototype's measure chips ("3 × 4 sq", "Corner") are DOM over the canvas, and
  they stay there: `worldToScreen` (0057) places them. Gizmo labels (0027) remain debug text.
- What a drag does. The app maps `along`, `offset` or `angle` to its own edit and snapping.
- Guides, snap markers and footprints: lines and fills the app draws (Gizmos, ground bands).

## Design

### Description and layout

```ts
interface Handle {
  id: string
  shape: 'arrow' | 'double' | 'cross' | 'button' | 'ring'
  position: Vec3Like      // an arrow's tail; the centre of the other shapes
  direction: Vec3Like     // mesh +x: where an arrow points; a ring's zero angle
  normal?: Vec3Like       // mesh +y (its flat face; a ring's axis). Omitted: turns about direction to face the camera
  size: number            // CSS px: an arrow's or double arrow's length, the others' diameter
  worldSize?: number      // world units instead (a ring round a footprint)
  clamp?: readonly [number, number] // world size limits
  color: ArrayLike<number>          // linear RGB
  rim?: ArrayLike<number> | null    // the outline ring, linear RGBA; default white
  state?: 'idle' | 'hover' | 'active' | 'disabled'
  drag?: 'axis' | 'plane' | 'rotate' | 'none' // default by shape
}
```

`layoutHandle(handle, view, out)` gives the world scale and an orthonormal frame (x = direction,
y = normal, z = x × y). World units per CSS pixel are measured at the anchor by unprojecting one
pixel through the view's inverse view-projection, so perspective and orthographic need no special
case. A handle with no normal takes the component of "toward the camera" perpendicular to its
direction (a vertical arrow faces the viewer). Drawing and hit testing both call it.

A `HandleView` is a view-projection and a CSS-pixel viewport. `cameraHandleView(world, camera)`
fills one from the camera's last extracted, unjittered matrices: the same ones `worldToScreen` uses.

### Shapes

Every shape is a 2D outline in its local x–z plane, unit-sized (an arrow runs from 0 to 1 along x;
the others fit a unit circle), extruded with a bevel for drawing. Hit testing projects the same
outline. The button is a disc with a raised ring; the ring is a torus whose tube is a constant
number of pixels thick (meshes are cached by tube ratio).

### Drawing

`handlesPlugin` (after `forwardPlugin`) adds the `Handles` resource. `handles.draw(camera, list,
options?)` shows a list this frame, sized for that camera; call it every frame the handles should
show (immediate mode, like Gizmos). Each handle is a pooled entity: a shared shape mesh, a material
per colour and state, `NotShadowCaster`, and an `Outline` (`occluded: 'dim'`, `fill` 0.3) so a
hidden handle still shows faintly. `options.layers` restricts the set to cameras with those
`RenderLayers`; `options.key` keeps several sets (two views) apart.

The material (`handles/Handle`, `extends: 'none'`, not pickable) lights the colour with a fixed key
light and a fresnel rim, divided by the view's exposure so the scene's brightness doesn't change it.
Hover grows a handle by 16% and brightens it, active by 12%; both ease over about 70 ms. Disabled
handles draw desaturated at the same size and are never hit. A new id pops in over 0.28 s.

`Outline.fill` (new, linear RGBA): where something hides an outlined surface, its silhouette is
filled with this colour at its alpha, an x-ray. Alpha 0, the default, keeps 0057's behaviour. The
fill rides packed (rgba8) in the style's spare parameter, and only a view with a filled style draws
the composite's `FILL` variant, so the outline WGSL without fills is byte-identical to before.

### Hit testing

`hitHandles(list, view, x, y, options?)` returns the best `{ index, id, part, distance, point }` or
undefined. Flat shapes test the projected outline (inside is distance 0); rings test the projected
circle. A handle is hit within `slop` pixels (default 4), widened so the target is at least
`minTarget` (default 44) across its narrower side. Inside beats near; among insides the nearest to
the camera wins; among the rest the smallest distance. Disabled handles are skipped.

Parts: `arrow`, `button` and `ring` are one part each; a double arrow's `start` or `end` half; a
cross's `center` or arm (`x+`, `x-`, `z+`, `z-`, in its own frame). `point` is where the pointer
meets the handle's plane (its axis for vertical arrows).

### Drags

`dragHandle(handle, view, x0, y0, x1, y1, out)` takes the handle as it was when the drag started:

- `axis`: the closest point on the handle's line to each pointer ray; `along` is the signed
  distance between them and `offset` is `along × direction`. When the line is within about 6° of
  the view ray it falls back to the pointer's motion projected on the line's screen direction.
- `plane`: each pointer ray meets the plane through the anchor with the handle's normal; `offset`
  is the difference. False when a ray grazes the plane or points away from it.
- `rotate`: the signed angle between the two plane points about the normal, counter-clockwise seen
  from the side the normal points to; edge-on, the screen angle about the projected centre.

### API sketch

```ts
handlesPlugin
Handles.draw(camera: Entity, list: readonly Handle[], options?: { key?: string; layers?: number }): void
HandleView.set(viewProj, x, y, width, height): HandleView
cameraHandleView(world, camera, out?): HandleView | undefined
layoutHandle(h: Handle, view: HandleView, out: HandleLayout): boolean
hitHandles(list, view, x, y, options?: { slop?: number; minTarget?: number }): HandleHit | undefined
dragHandle(h, view, x0, y0, x1, y1, out: HandleDrag): boolean
handleOutline(shape): Float64Array // the unit outline both use
Outline.fill: f32
```

### Agent surface

None. A handle set is per-frame app state, not scene data.

## Decisions

- **Meshes through the material path, not a raw pass.** Handles are lit 3D shapes like the approved
  prototype, they anti-alias with the scene, and baseline runs them with no new pipeline.
- **Faint when hidden is an Outline feature.** An x-ray fill is useful to any outlined object (a
  character behind a wall), and the outline pass already compares against the scene's depth.
- **Labels stay DOM.** The prototype's chips were DOM: pill shapes, the app's font, and its
  colours. An engine text path would duplicate them for no gain.
- **Sizes in CSS pixels, layout per call.** The handle's world size depends on the camera, so the
  draw and the hit test lay out from the same view rather than storing a size.

## Acceptance criteria

- [x] A 60 px arrow measures 60 ± 1 CSS px on screen at three distances in perspective and at
      three zooms in orthographic (handles.test.ts).
- [x] Hit testing: inside, outside, the 44 px minimum on a small button, a ring's band, overlap
      picks the nearer, disabled skipped, cross and double-arrow parts (handles.test.ts).
- [x] Drags: an axis drag returns the world distance moved along it (perspective and top-down),
      the steep-axis fallback, a plane drag, a rotation's sign in both methods (handles.test.ts).
- [x] Drawn: a handle shows its colour in front of a wall and a faint fill behind it, hover is
      larger than idle, on both tiers (draw.test.ts).
- [x] `Outline.fill` fills a hidden outlined box and leaves a visible one unchanged (outline.test.ts).
- [x] The playground's `handles` demo shows every shape on WebGPU and WebGL2, hover and drag.

## Open questions

- Several cameras drawing one set at different sizes: a set is sized for one camera; a second view
  uses its own key and layers.
