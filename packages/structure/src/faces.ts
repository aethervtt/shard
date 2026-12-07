import { polygon } from '@aethervtt/shard-core'
import { CURVE_TOLERANCE, sampleWall } from './curve'

// Rooms as the faces of the wall graph. Walls joined at shared points form a planar graph; every
// bounded face of it is a room. A half-edge walk finds them: leave each point along an edge, and at
// the far end turn onto the next edge clockwise from the way back, so each face is walked once
// with its inside on the left. Faces walked counter-clockwise are rooms; the one clockwise walk per
// connected piece is the outside. Dangling walls (a fence, a stub into a room) bound nothing and are
// pruned first. Arcs (0066) leave a point along their tangent there, and a room's outline follows
// the curve.
//
// The graph must be planar: walls meet only at shared points. A host splits a wall where another
// ends on it (a T-junction) before calling this.

/** A wall in the graph: indices of its two points, and its bow when it's an arc. */
export interface GraphEdge {
  a: number
  b: number
  /** Arc (0066): how far the middle bows off the chord, positive to the left of a → b. */
  bow?: number
}

/** One bounded face: a room. */
export interface WallFace {
  /** Point indices around it, counter-clockwise (inside on the left), each once. */
  points: number[]
  /** The edges around it in walk order, and whether each is walked a → b. */
  edges: { edge: number; forward: boolean }[]
  /** Area enclosed (positive). */
  area: number
  /** Its outline, flat (x, z), arcs sampled; counter-clockwise. */
  outline: Float64Array
}

interface Half {
  edge: number
  from: number
  to: number
  /** Leaving `from` along the edge: its angle there. */
  angle: number
  /** Samples from `from` to `to`, flat. */
  path: number[]
}

/**
 * Bounded faces of a planar graph of walls (`points` flat x, z). Duplicate edges and edges from a
 * point to itself are ignored. Faces with less than `minArea` are dropped.
 */
export function wallFaces(
  points: ArrayLike<number>,
  edges: readonly GraphEdge[],
  minArea = 1e-4,
  tolerance = CURVE_TOLERANCE,
): WallFace[] {
  const n = points.length >> 1
  // Keep each pair once, and prune chains that end in a point of degree 1.
  const alive = new Array<boolean>(edges.length).fill(false)
  const seen = new Set<string>()
  edges.forEach((e, i) => {
    if (e.a === e.b || e.a < 0 || e.b < 0 || e.a >= n || e.b >= n) return
    const key = e.a < e.b ? `${e.a},${e.b},${e.bow ?? 0}` : `${e.b},${e.a},${-(e.bow ?? 0)}`
    if (seen.has(key)) return
    seen.add(key)
    alive[i] = true
  })
  const degree = new Int32Array(n)
  edges.forEach((e, i) => {
    if (!alive[i]) return
    degree[e.a]!++
    degree[e.b]!++
  })
  let pruned = true
  while (pruned) {
    pruned = false
    edges.forEach((e, i) => {
      if (!alive[i] || (degree[e.a]! > 1 && degree[e.b]! > 1)) return
      alive[i] = false
      degree[e.a]!--
      degree[e.b]!--
      pruned = true
    })
  }
  // Half-edges, and each point's outgoing ones sorted by angle.
  const halves: Half[] = []
  const out: number[][] = Array.from({ length: n }, () => [])
  edges.forEach((e, i) => {
    if (!alive[i]) return
    const ax = points[e.a * 2]!
    const az = points[e.a * 2 + 1]!
    const bx = points[e.b * 2]!
    const bz = points[e.b * 2 + 1]!
    const line = sampleWall(
      { a: [ax, az], b: [bx, bz], shape: e.bow ? 'arc' : 'straight', bow: e.bow ?? 0 },
      tolerance,
    )
    const path: number[] = []
    for (let k = 0; k < line.count; k++) path.push(line.x[k]!, line.z[k]!)
    const back: number[] = []
    for (let k = line.count - 1; k >= 0; k--) back.push(line.x[k]!, line.z[k]!)
    const angle = (p: number[]) => Math.atan2(p[3]! - p[1]!, p[2]! - p[0]!)
    out[e.a]!.push(halves.length)
    halves.push({ edge: i, from: e.a, to: e.b, angle: angle(path), path })
    out[e.b]!.push(halves.length)
    halves.push({ edge: i, from: e.b, to: e.a, angle: angle(back), path: back })
  })
  for (const list of out) list.sort((p, q) => halves[p]!.angle - halves[q]!.angle)
  // The twin of half h is h ^ 1 (they were pushed in pairs).
  const used = new Uint8Array(halves.length)
  const faces: WallFace[] = []
  for (let start = 0; start < halves.length; start++) {
    if (used[start]) continue
    const walk: number[] = []
    let h = start
    let guard = 0
    while (!used[h] && guard++ <= halves.length) {
      used[h] = 1
      walk.push(h)
      const at = halves[h]!.to
      const twin = h ^ 1
      const list = out[at]!
      // The next edge clockwise from the way back: the one just before it in angle order.
      const k = list.indexOf(twin)
      h = list[(k - 1 + list.length) % list.length]!
    }
    if (h !== start) continue
    const flat: number[] = []
    for (const w of walk) {
      const p = halves[w]!.path
      for (let k = 0; k + 2 < p.length; k += 2) flat.push(p[k]!, p[k + 1]!)
    }
    const area = polygon.signedArea(flat)
    if (area <= minArea) continue
    faces.push({
      points: walk.map((w) => halves[w]!.from),
      edges: walk.map((w) => ({
        edge: halves[w]!.edge,
        forward: halves[w]!.from === edges[halves[w]!.edge]!.a,
      })),
      area,
      outline: Float64Array.from(flat),
    })
  }
  return faces
}
