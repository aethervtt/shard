// Wall joints: where walls share an end point, their ends are cut so they meet cleanly. Each wall
// leaving the point is an arm; between two arms neighbouring by angle, the left face of one and the
// right face of the next meet at a corner point (a mitre). An L is two mitres; walls in line butt
// square; a wall meeting a straight run (a T) stops flush at the run's face; an X meets in a
// square. Whatever the arms leave uncovered in the middle (a T's or an X's centre) is the hub, which
// the owner of the joint fills. Faces at joined ends aren't drawn, so nothing z-fights and nothing
// is notched. Pure geometry in the joint's frame (the point at the origin).

/** One wall leaving a joint. */
export interface JointArm {
  /** Unit direction leaving the joint along the wall (its tangent there when curved). */
  dx: number
  dz: number
  /** Half its thickness. */
  half: number
  /** How long it is: a mitre may not reach past most of it. */
  length?: number
}

/** Where each arm's end goes, and the hub between them. */
export interface Joint {
  /**
   * Per arm (in the order given), its end's two corners relative to the joint: the left face's
   * (x, z) then the right face's. Left is (−dz, dx) of the arm's direction.
   */
  corners: Float64Array
  /** The uncovered middle, counter-clockwise (x, z), flat; empty when the ends meet edge to edge. */
  hub: Float64Array
  /** The arms by angle, counter-clockwise: the hub runs along their ends in this order. */
  order: number[]
}

/**
 * Cuts the ends of walls meeting at one point. `miterLimit` (in half thicknesses) stops a sharp
 * mitre shooting out: past it, the two faces end square at the point and the hub takes the gap.
 */
export function wallJoint(arms: readonly JointArm[], miterLimit = 4): Joint {
  const n = arms.length
  const corners = new Float64Array(n * 4)
  // Square ends by default: each face ends at the point, offset by the half thickness.
  for (let i = 0; i < n; i++) {
    const a = arms[i]!
    corners[i * 4] = -a.dz * a.half
    corners[i * 4 + 1] = a.dx * a.half
    corners[i * 4 + 2] = a.dz * a.half
    corners[i * 4 + 3] = -a.dx * a.half
  }
  if (n < 2) return { corners, hub: new Float64Array(0), order: [0] }
  const order = arms
    .map((a, i) => ({ i, angle: Math.atan2(a.dz, a.dx) }))
    .sort((p, q) => p.angle - q.angle)
    .map((o) => o.i)
  for (let k = 0; k < n; k++) {
    const i = order[k]!
    const j = order[(k + 1) % n]!
    const A = arms[i]!
    const B = arms[j]!
    // A's left face: p = la + t·da. B's right face: q = rb + u·db.
    const lax = -A.dz * A.half
    const laz = A.dx * A.half
    const rbx = B.dz * B.half
    const rbz = -B.dx * B.half
    const den = A.dx * B.dz - A.dz * B.dx
    if (Math.abs(den) < 1e-6) continue
    const wx = rbx - lax
    const wz = rbz - laz
    const t = (wx * B.dz - wz * B.dx) / den
    const u = (wx * A.dz - wz * A.dx) / den
    const px = lax + A.dx * t
    const pz = laz + A.dz * t
    const limit = miterLimit * Math.max(A.half, B.half)
    if (Math.sqrt(px * px + pz * pz) > limit) continue
    if (A.length !== undefined && t > A.length * 0.9) continue
    if (B.length !== undefined && u > B.length * 0.9) continue
    corners[i * 4] = px
    corners[i * 4 + 1] = pz
    corners[j * 4 + 2] = px
    corners[j * 4 + 3] = pz
  }
  // The hub: each arm's end from its right corner to its left, in angle order.
  const pts: number[] = []
  const push = (x: number, z: number) => {
    const m = pts.length
    if (m >= 2 && Math.abs(pts[m - 2]! - x) < 1e-7 && Math.abs(pts[m - 1]! - z) < 1e-7) return
    pts.push(x, z)
  }
  for (const i of order) {
    push(corners[i * 4 + 2]!, corners[i * 4 + 3]!)
    push(corners[i * 4]!, corners[i * 4 + 1]!)
  }
  if (
    pts.length >= 4 &&
    Math.abs(pts[0]! - pts[pts.length - 2]!) < 1e-7 &&
    Math.abs(pts[1]! - pts[pts.length - 1]!) < 1e-7
  )
    pts.length -= 2
  let area = 0
  for (let a = 0, b = pts.length / 2 - 1; a < pts.length / 2; b = a++)
    area += pts[b * 2]! * pts[a * 2 + 1]! - pts[a * 2]! * pts[b * 2 + 1]!
  return {
    corners,
    hub: pts.length >= 6 && area / 2 > 1e-6 ? Float64Array.from(pts) : new Float64Array(0),
    order,
  }
}
