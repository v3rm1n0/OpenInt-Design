import type { Opening, Project, Vec2, Wall } from "./types";

const NODE_TOLERANCE = 1;

export function wallLength(w: Wall): number {
  return Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
}

export function isValidWall(a: Vec2, b: Vec2): boolean {
  return Math.hypot(b.x - a.x, b.y - a.y) >= 1;
}

interface SnapOptions {
  grid: number;
  walls: Wall[];
  threshold: number;
  from?: Vec2;
  angleSnap?: number;
  /** Snap to the nearest point along a wall's body (T-junctions). On by default. */
  edgeSnap?: boolean;
}

/** Offset along the wall when `p` lies within `tol` of its body, away from both ends. */
function interiorOffset(p: Vec2, w: Wall, tol: number): number | null {
  const len = wallLength(w);
  const { offset, dist } = projectOnWall(p, w);
  return dist <= tol && offset > NODE_TOLERANCE && offset < len - NODE_TOLERANCE ? offset : null;
}

export function snapPoint(p: Vec2, opts: SnapOptions): Vec2 {
  const { grid, walls, threshold, from, angleSnap = 15, edgeSnap = true } = opts;

  let best: Vec2 | null = null;
  let bestDist = threshold;
  for (const w of walls) {
    for (const e of [w.a, w.b]) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= bestDist) {
        best = e;
        bestDist = d;
      }
    }
  }
  if (best) return { x: best.x, y: best.y };

  if (edgeSnap) {
    let hit: Vec2 | null = null;
    let hitDist = threshold;
    for (const w of walls) {
      const offset = interiorOffset(p, w, hitDist);
      if (offset === null) continue;
      const len = wallLength(w);
      const q = { x: w.a.x + ((w.b.x - w.a.x) / len) * offset, y: w.a.y + ((w.b.y - w.a.y) / len) * offset };
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= hitDist) {
        hit = q;
        hitDist = d;
      }
    }
    if (hit) return hit;
  }

  const snapGrid = (v: number) => (grid > 0 ? Math.round(v / grid) * grid : v);

  if (from && angleSnap > 0) {
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const step = (angleSnap * Math.PI) / 180;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    const len = snapGrid(Math.hypot(dx, dy));
    return { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len };
  }

  return { x: snapGrid(p.x), y: snapGrid(p.y) };
}

export function projectOnWall(p: Vec2, w: Wall): { offset: number; dist: number } {
  const len = wallLength(w);
  if (len === 0) return { offset: 0, dist: Math.hypot(p.x - w.a.x, p.y - w.a.y) };
  const ux = (w.b.x - w.a.x) / len;
  const uy = (w.b.y - w.a.y) / len;
  const t = (p.x - w.a.x) * ux + (p.y - w.a.y) * uy;
  const offset = Math.min(Math.max(t, 0), len);
  const dist = Math.hypot(p.x - (w.a.x + ux * offset), p.y - (w.a.y + uy * offset));
  return { offset, dist };
}

export function clampOpening(o: Opening, w: Wall): Opening {
  const len = wallLength(w);
  const width = Math.min(o.width, len);
  const offset = Math.min(Math.max(o.offset, 0), len - width);
  return { ...o, width, offset };
}

const OVERLAP_TOLERANCE = 1;

export function openingsOverlap(openings: Opening[]): boolean {
  const sorted = [...openings].sort((p, q) => p.wallId.localeCompare(q.wallId) || p.offset - q.offset);
  return sorted.some((o, i) => {
    const n = sorted[i + 1];
    return !!n && n.wallId === o.wallId && o.offset + o.width - n.offset > OVERLAP_TOLERANCE;
  });
}

export type EndpointPlan = { walls: Wall[]; openings: Opening[] };
export type EndpointMoveError = { error: "zero-length" | "overlap" };

/**
 * Moving one endpoint drags every other wall endpoint within NODE_TOLERANCE of
 * the old point. Returns the resulting walls and re-clamped openings (only the
 * changed ones), null if nothing moves, or an error if any wall would become
 * zero-length or re-clamping would make openings overlap.
 */
export function planEndpointMove(
  p: Pick<Project, "walls" | "openings">,
  wallId: string,
  which: "a" | "b",
  to: Vec2,
): EndpointPlan | EndpointMoveError | null {
  const target = p.walls.find((w) => w.id === wallId);
  if (!target || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return null;
  const old = target[which];
  if (old.x === to.x && old.y === to.y) return null;
  const near = (q: Vec2) => Math.hypot(q.x - old.x, q.y - old.y) <= NODE_TOLERANCE;
  const walls: Wall[] = [];
  for (const w of p.walls) {
    const isTarget = w.id === wallId;
    const moveA = isTarget ? which === "a" : near(w.a);
    const moveB = isTarget ? which === "b" : near(w.b);
    if (!moveA && !moveB) continue;
    const next = { ...w, a: moveA ? to : w.a, b: moveB ? to : w.b };
    if (!isValidWall(next.a, next.b)) return { error: "zero-length" };
    walls.push(next);
  }
  const byId = new Map(walls.map((w) => [w.id, w]));
  const openings: Opening[] = [];
  const affected: Opening[] = [];
  for (const o of p.openings) {
    const w = byId.get(o.wallId);
    if (!w) continue;
    const c = clampOpening(o, w);
    affected.push(c);
    if (c.offset !== o.offset || c.width !== o.width) openings.push(c);
  }
  if (openingsOverlap(affected)) return { error: "overlap" };
  return { walls, openings };
}

interface HalfEdge {
  wallId: string;
  seg: number;
  from: number;
  to: number;
  angle: number;
}

/**
 * Traces faces of the planar graph formed by wall centerlines. Each face is
 * walked with the face on the left, so interior faces come out with positive
 * signed area and the unbounded face with negative. Bridges (walls with the
 * same face on both sides, e.g. dangling walls) are dropped from wallIds.
 * A wall whose body another wall's endpoint touches (a T-junction) is split
 * there. Walls that cross without sharing an endpoint are not split.
 * `polygon` is the room outline in walk order.
 */
export function findRooms(walls: Wall[]): { wallIds: string[]; area: number; polygon: Vec2[] }[] {
  const nodes: Vec2[] = [];
  const nodeFor = (p: Vec2): number => {
    const i = nodes.findIndex((n) => Math.hypot(n.x - p.x, n.y - p.y) <= NODE_TOLERANCE);
    if (i >= 0) return i;
    nodes.push({ x: p.x, y: p.y });
    return nodes.length - 1;
  };

  const ends = walls.flatMap((w) => [w.a, w.b]);
  const out: HalfEdge[][] = [];
  const edges: HalfEdge[] = [];
  let seg = 0;
  for (const w of walls) {
    const touching = ends
      .map((q) => ({ q, offset: interiorOffset(q, w, NODE_TOLERANCE) }))
      .filter((t): t is { q: Vec2; offset: number } => t.offset !== null)
      .sort((m, n) => m.offset - n.offset);
    const path = [w.a, ...touching.map((t) => t.q), w.b];
    for (let i = 0; i + 1 < path.length; i++) {
      const a = nodeFor(path[i]);
      const b = nodeFor(path[i + 1]);
      if (a === b) continue;
      const dir = (f: number, t: number) =>
        Math.atan2(nodes[t].y - nodes[f].y, nodes[t].x - nodes[f].x);
      const id = seg++;
      const fwd: HalfEdge = { wallId: w.id, seg: id, from: a, to: b, angle: dir(a, b) };
      const back: HalfEdge = { wallId: w.id, seg: id, from: b, to: a, angle: dir(b, a) };
      edges.push(fwd, back);
      (out[a] ??= []).push(fwd);
      (out[b] ??= []).push(back);
    }
  }
  for (const list of out) list?.sort((p, q) => p.angle - q.angle);

  const twin = (e: HalfEdge) => edges[edges.indexOf(e) ^ 1];
  const next = (e: HalfEdge): HalfEdge => {
    const list = out[e.to];
    const idx = list.indexOf(twin(e));
    return list[(idx - 1 + list.length) % list.length];
  };

  const visited = new Set<HalfEdge>();
  const rooms: { wallIds: string[]; area: number; polygon: Vec2[] }[] = [];
  for (const start of edges) {
    if (visited.has(start)) continue;
    const face: HalfEdge[] = [];
    let e = start;
    do {
      visited.add(e);
      face.push(e);
      e = next(e);
    } while (e !== start && !visited.has(e));

    let twice = 0;
    for (let i = 0; i < face.length; i++) {
      const p = nodes[face[i].from];
      const q = nodes[face[i].to];
      twice += p.x * q.y - q.x * p.y;
    }
    const area = twice / 2;
    if (area <= 1e-6) continue;

    const counts = new Map<number, { wallId: string; n: number }>();
    for (const h of face) counts.set(h.seg, { wallId: h.wallId, n: (counts.get(h.seg)?.n ?? 0) + 1 });
    const wallIds = [...new Set([...counts.values()].filter((c) => c.n === 1).map((c) => c.wallId))];
    rooms.push({ wallIds, area, polygon: face.map((h) => nodes[h.from]) });
  }
  return rooms;
}
