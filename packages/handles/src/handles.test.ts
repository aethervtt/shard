import { mat4 } from '@aethervtt/shard-core'
import { describe, expect, it } from 'vitest'
import {
  dragHandle,
  type Handle,
  HandleDrag,
  HandleLayout,
  HandleView,
  hitHandles,
  layoutHandle,
} from './math'

// Handles (0140): layout, hit testing and drags against perspective and top-down views.

const W = 800
const H = 600

/** A perspective view from `eye` toward `target`, 50° high, reversed Z. */
function perspective(eye: number[], target: number[], up = [0, 1, 0]): HandleView {
  const p = mat4.perspectiveReversedZ(new Float64Array(16), (50 * Math.PI) / 180, W / H, 0.1)
  const v = mat4.lookAt(new Float64Array(16), eye, target, up)
  return new HandleView().set(mat4.multiply(new Float64Array(16), p, v), 0, 0, W, H)
}

/** Straight down from y = 50 over (x, z), `height` world units tall on screen, screen-up −z. */
function topDown(height: number, x = 0, z = 0): HandleView {
  const hw = (height * W) / H / 2
  const p = mat4.orthographicReversedZ(
    new Float64Array(16),
    -hw,
    hw,
    -height / 2,
    height / 2,
    0.1,
    100,
  )
  const v = mat4.lookAt(new Float64Array(16), [x, 50, z], [x, 0, z], [0, 0, -1])
  return new HandleView().set(mat4.multiply(new Float64Array(16), p, v), 0, 0, W, H)
}

const out = new Float64Array(3)
function px(view: HandleView, p: ArrayLike<number>): [number, number] {
  if (!view.project(p, out)) throw new Error('behind the camera')
  return [out[0]!, out[1]!]
}

function arrow(over: Partial<Handle> = {}): Handle {
  return {
    id: 'a',
    shape: 'arrow',
    position: [0, 0, 0],
    direction: [1, 0, 0],
    normal: [0, 1, 0],
    size: 60,
    color: [0, 0.7, 0.6],
    ...over,
  }
}

/** The on-screen length of a laid out handle's unit along its direction. */
function screenLength(h: Handle, view: HandleView): number {
  const l = new HandleLayout()
  expect(layoutHandle(h, view, l)).toBe(true)
  const tip = [
    l.origin[0]! + l.x[0]! * l.scale,
    l.origin[1]! + l.x[1]! * l.scale,
    l.origin[2]! + l.x[2]! * l.scale,
  ]
  const a = px(view, l.origin)
  const b = px(view, tip)
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

describe('layout', () => {
  it('keeps a 60 px arrow 60 px long at any distance in perspective', () => {
    for (const d of [3, 10, 40]) {
      const view = perspective([0, d * 0.6, d], [0, 0, 0])
      expect(Math.abs(screenLength(arrow(), view) - 60)).toBeLessThan(1)
    }
  })

  it('keeps a 60 px arrow 60 px long at any zoom in orthographic', () => {
    for (const height of [4, 20, 120]) {
      const view = topDown(height)
      expect(Math.abs(screenLength(arrow({ position: [1, 0, -1] }), view) - 60)).toBeLessThan(1)
    }
  })

  it('clamps the world size, and worldSize skips the pixel size', () => {
    const view = topDown(120)
    const l = new HandleLayout()
    layoutHandle(arrow({ clamp: [0.4, 1.2] }), view, l)
    expect(l.scale).toBeCloseTo(1.2)
    layoutHandle(arrow({ worldSize: 3 }), view, l)
    expect(l.scale).toBe(3)
  })

  it('turns a vertical arrow without a normal to face the camera', () => {
    const view = perspective([4, 3, 6], [0, 1, 0])
    const l = new HandleLayout()
    layoutHandle(arrow({ direction: [0, 1, 0], normal: undefined, position: [0, 1, 0] }), view, l)
    expect(l.x[1]).toBeCloseTo(1)
    expect(Math.abs(l.y[1]!)).toBeLessThan(1e-9)
    const toCam = [4, 0, 6]
    const len = Math.hypot(4, 6)
    expect((l.y[0]! * toCam[0]! + l.y[2]! * toCam[2]!) / len).toBeGreaterThan(0.99)
  })

  it('is false behind the camera', () => {
    const view = perspective([0, 0, 10], [0, 0, 0])
    expect(layoutHandle(arrow({ position: [0, 0, 20] }), view, new HandleLayout())).toBe(false)
  })
})

describe('hit testing', () => {
  const view = perspective([0, 8, 8], [0, 0, 0])

  it('hits inside an arrow at distance 0 and misses well outside', () => {
    const h = arrow()
    const l = new HandleLayout()
    layoutHandle(h, view, l)
    const mid = px(view, [l.scale * 0.6, 0, 0])
    const hit = hitHandles([h], view, mid[0], mid[1])
    expect(hit?.id).toBe('a')
    expect(hit?.part).toBe('arrow')
    expect(hit?.distance).toBe(0)
    expect(hit?.point[0]).toBeCloseTo(l.scale * 0.6, 4)
    const far = px(view, [l.scale * 0.6, 0, l.scale * 2])
    expect(hitHandles([h], view, far[0], far[1])).toBeUndefined()
  })

  it('makes a small button a 44 px target', () => {
    const b: Handle = { ...arrow(), id: 'b', shape: 'button', size: 10 }
    const c = px(view, [0, 0, 0])
    // Projected, it's about 10 px wide: 22 px of reach from its middle, minus a little tilt.
    expect(hitHandles([b], view, c[0] + 20, c[1])?.id).toBe('b')
    expect(hitHandles([b], view, c[0] + 30, c[1])).toBeUndefined()
    // A larger slop than the target needs wins.
    expect(hitHandles([b], view, c[0] + 30, c[1], { slop: 40 })?.id).toBe('b')
  })

  it('hits a ring on its band, not in its middle', () => {
    const r: Handle = { ...arrow(), id: 'r', shape: 'ring', worldSize: 4 }
    const edge = px(view, [2, 0, 0])
    expect(hitHandles([r], view, edge[0] + 3, edge[1])?.part).toBe('ring')
    const c = px(view, [0, 0, 0])
    expect(hitHandles([r], view, c[0], c[1])).toBeUndefined()
  })

  it('picks the nearer of two overlapping handles, and skips disabled ones', () => {
    const near: Handle = { ...arrow(), id: 'near', shape: 'button', position: [0, 0, 2] }
    const far: Handle = { ...arrow(), id: 'far', shape: 'button', position: [0, 0, 2] }
    // Put the far one on the near one's ray, farther from the camera.
    const eye = [0, 8, 8]
    const d = [0 - eye[0]!, 0 - eye[1]!, 2 - eye[2]!]
    far.position = [eye[0]! + d[0]! * 1.5, eye[1]! + d[1]! * 1.5, eye[2]! + d[2]! * 1.5]
    const c = px(view, near.position)
    expect(hitHandles([far, near], view, c[0], c[1])?.id).toBe('near')
    expect(hitHandles([near, far], view, c[0], c[1])?.id).toBe('near')
    expect(hitHandles([far, { ...near, state: 'disabled' }], view, c[0], c[1])?.id).toBe('far')
  })

  it('names a cross arm and a double arrow half', () => {
    const cross: Handle = { ...arrow(), id: 'x', shape: 'cross', size: 120 }
    const l = new HandleLayout()
    layoutHandle(cross, view, l)
    const s = l.scale
    const at = (u: number, v: number) => px(view, [u * s, 0, v * s])
    expect(hitHandles([cross], view, ...at(0, 0))?.part).toBe('center')
    expect(hitHandles([cross], view, ...at(0.35, 0))?.part).toBe('x+')
    expect(hitHandles([cross], view, ...at(-0.35, 0))?.part).toBe('x-')
    // z = x × normal = (1, 0, 0) × (0, 1, 0) = (0, 0, 1).
    expect(hitHandles([cross], view, ...at(0, 0.35))?.part).toBe('z+')
    const dbl: Handle = { ...arrow(), id: 'd', shape: 'double', size: 120 }
    layoutHandle(dbl, view, l)
    expect(hitHandles([dbl], view, ...px(view, [-0.3 * l.scale, 0, 0]))?.part).toBe('start')
    expect(hitHandles([dbl], view, ...px(view, [0.3 * l.scale, 0, 0]))?.part).toBe('end')
  })
})

describe('drags', () => {
  const drag = new HandleDrag()

  it('reads an axis drag as world distance along it, in perspective and top-down', () => {
    for (const view of [perspective([3, 6, 7], [0, 0, 0]), topDown(12)]) {
      const h = arrow({ position: [0.5, 0, 0.25], direction: [1, 0, 0] })
      const a = px(view, [0.8, 0, 0.25])
      // A pointer that wanders off the axis still reads only the part along it.
      const b = px(view, [2.3, 0, 0.6])
      expect(dragHandle(h, view, a[0], a[1], b[0], b[1], drag)).toBe(true)
      expect(drag.along).toBeCloseTo(1.5, 1)
      expect(drag.offset[0]).toBeCloseTo(1.5, 1)
      expect(drag.offset[2]).toBeCloseTo(0, 6)
    }
  })

  it('falls back to the screen direction when the axis runs along the view', () => {
    // Nearly straight down at a vertical arrow (4° off).
    const t = Math.tan((4 * Math.PI) / 180)
    const view = perspective([10 * t, 10, 0], [0, 0, 0], [0, 0, -1])
    const h = arrow({ direction: [0, 1, 0], normal: undefined })
    const a = px(view, [0, 0, 0])
    const b = px(view, [0, 0.5, 0])
    expect(dragHandle(h, view, a[0], a[1], b[0], b[1], drag)).toBe(true)
    expect(drag.along).toBeCloseTo(0.5, 1)
  })

  it('reads a plane drag as the move in the plane', () => {
    const view = perspective([0, 7, 9], [0, 0, 0])
    const h: Handle = { ...arrow(), shape: 'cross', position: [2, 0.5, 1] }
    const a = px(view, [2, 0.5, 1])
    const b = px(view, [3, 0.5, 0.5])
    expect(dragHandle(h, view, a[0], a[1], b[0], b[1], drag)).toBe(true)
    expect(drag.offset[0]).toBeCloseTo(1, 4)
    expect(drag.offset[1]).toBeCloseTo(0, 4)
    expect(drag.offset[2]).toBeCloseTo(-0.5, 4)
    expect(drag.along).toBeCloseTo(1, 4)
  })

  it('reads a turn counter-clockwise from the normal as positive, face-on and edge-on', () => {
    const ring: Handle = { ...arrow(), shape: 'ring', worldSize: 4 }
    // Face-on from above: x toward −z is counter-clockwise seen from +y.
    const view = topDown(12)
    const th = Math.PI / 6
    const a = px(view, [2, 0, 0])
    const b = px(view, [2 * Math.cos(th), 0, -2 * Math.sin(th)])
    expect(dragHandle(ring, view, a[0], a[1], b[0], b[1], drag)).toBe(true)
    expect(drag.angle).toBeCloseTo(th, 4)
    // Nearly edge-on, the normal tilted toward the camera: right to up on screen is a quarter
    // turn counter-clockwise as seen.
    const side = perspective([0, 0, 10], [0, 0, 0])
    const tilted: Handle = { ...ring, normal: [0, 1, 0.15] }
    const c = px(side, [0, 0, 0])
    expect(dragHandle(tilted, side, c[0] + 50, c[1], c[0], c[1] - 50, drag)).toBe(true)
    expect(drag.angle).toBeCloseTo(Math.PI / 2, 4)
  })

  it('reads nothing for drag none, or a plane seen edge-on', () => {
    const view = perspective([0, 0, 10], [0, 0, 0])
    const h: Handle = { ...arrow(), shape: 'button', drag: 'none' }
    expect(dragHandle(h, view, 400, 300, 420, 300, drag)).toBe(false)
    const flat: Handle = { ...arrow(), shape: 'cross' }
    expect(dragHandle(flat, view, 400, 300, 420, 300, drag)).toBe(false)
    expect(drag.offset[0]).toBe(0)
  })
})
