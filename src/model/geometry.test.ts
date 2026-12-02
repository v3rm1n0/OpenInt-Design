import { describe, expect, it } from "vitest";
import {
  clampOpening,
  planEndpointMove,
  findRooms,
  isValidWall,
  projectOnWall,
  snapPoint,
  wallLength,
} from "./geometry";
import type { Opening, Wall } from "./types";

const wall = (id: string, ax: number, ay: number, bx: number, by: number): Wall => ({
  id,
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
  thickness: 10,
  color: "#fff",
});

const square = [
  wall("w1", 0, 0, 400, 0),
  wall("w2", 400, 0, 400, 300),
  wall("w3", 400, 300, 0, 300),
  wall("w4", 0, 300, 0, 0),
];

describe("wallLength / isValidWall", () => {
  it("computes length", () => {
    expect(wallLength(wall("w", 0, 0, 300, 400))).toBe(500);
  });
  it("rejects zero-length and sub-cm walls", () => {
    expect(isValidWall({ x: 5, y: 5 }, { x: 5, y: 5 })).toBe(false);
    expect(isValidWall({ x: 0, y: 0 }, { x: 0.5, y: 0 })).toBe(false);
    expect(isValidWall({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
  });
});

describe("snapPoint", () => {
  const walls = [wall("w", 0, 0, 400, 0)];
  it("prefers an endpoint within threshold over grid", () => {
    const p = snapPoint({ x: 403, y: 4 }, { grid: 10, walls, threshold: 10 });
    expect(p).toEqual({ x: 400, y: 0 });
  });
  it("falls back to grid when no endpoint is near", () => {
    const p = snapPoint({ x: 123, y: 87 }, { grid: 10, walls, threshold: 5 });
    expect(p).toEqual({ x: 120, y: 90 });
  });
  it("snaps to 15 degrees when from is given", () => {
    const p = snapPoint(
      { x: 200, y: 50 },
      { grid: 0, walls: [], threshold: 5, from: { x: 0, y: 0 }, angleSnap: 15 },
    );
    const ang = (Math.atan2(p.y, p.x) * 180) / Math.PI;
    expect(ang).toBeCloseTo(15, 6);
  });
  it("endpoint beats angle snap", () => {
    const p = snapPoint(
      { x: 399, y: 1 },
      { grid: 10, walls, threshold: 10, from: { x: 200, y: 200 }, angleSnap: 15 },
    );
    expect(p).toEqual({ x: 400, y: 0 });
  });
});

describe("snapPoint edge and off modes", () => {
  const walls = [wall("w", 0, 0, 400, 0)];
  it("snaps onto the body of a wall within the threshold", () => {
    expect(snapPoint({ x: 137, y: 6 }, { grid: 10, walls, threshold: 10 })).toEqual({ x: 137, y: 0 });
  });
  it("prefers an endpoint over the wall body", () => {
    expect(snapPoint({ x: 396, y: 3 }, { grid: 10, walls, threshold: 10 })).toEqual({ x: 400, y: 0 });
  });
  it("ignores the wall body when edgeSnap is off", () => {
    expect(snapPoint({ x: 137, y: 6 }, { grid: 0, walls, threshold: 10, edgeSnap: false })).toEqual({ x: 137, y: 6 });
  });
  it("leaves the point free with grid 0 and angleSnap 0", () => {
    const p = snapPoint({ x: 123.4, y: 57.9 }, { grid: 0, angleSnap: 0, walls: [], threshold: 10, from: { x: 0, y: 0 } });
    expect(p).toEqual({ x: 123.4, y: 57.9 });
  });
});

describe("projectOnWall", () => {
  it("projects onto the wall and clamps to its ends", () => {
    const w = wall("w", 0, 0, 100, 0);
    expect(projectOnWall({ x: 30, y: 20 }, w)).toEqual({ offset: 30, dist: 20 });
    expect(projectOnWall({ x: 150, y: 0 }, w)).toEqual({ offset: 100, dist: 50 });
  });
});

describe("clampOpening", () => {
  const op: Opening = {
    id: "o",
    wallId: "w",
    offset: 50,
    width: 200,
    kind: "door",
    color: "#000",
  };
  it("shrinks to the wall length", () => {
    const c = clampOpening(op, wall("w", 0, 0, 100, 0));
    expect(c.width).toBe(100);
    expect(c.offset).toBe(0);
  });
  it("keeps the opening inside the wall", () => {
    const c = clampOpening({ ...op, width: 40, offset: 90 }, wall("w", 0, 0, 100, 0));
    expect(c.offset).toBe(60);
    expect(clampOpening({ ...op, width: 40, offset: -5 }, wall("w", 0, 0, 100, 0)).offset).toBe(0);
  });
});

describe("findRooms", () => {
  it("finds a closed 400x300 room", () => {
    const rooms = findRooms(square);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(120000);
    expect([...rooms[0].wallIds].sort()).toEqual(["w1", "w2", "w3", "w4"]);
  });
  it("returns nothing for an open loop", () => {
    expect(findRooms(square.slice(0, 3))).toEqual([]);
  });
  it("tolerates endpoints within 1cm and ignores dangling walls", () => {
    const walls = [
      wall("w1", 0, 0, 400, 0),
      wall("w2", 400.5, 0, 400, 300),
      wall("w3", 400, 300, 0, 300),
      wall("w4", 0, 300, 0, 0),
      wall("tail", 400, 0, 600, 0),
    ];
    const rooms = findRooms(walls);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].wallIds).not.toContain("tail");
  });
  it("splits a wall at a T-junction so a partition closes two rooms", () => {
    const walls = [
      wall("top", 0, 0, 400, 0),
      wall("right", 400, 0, 400, 300),
      wall("bottom", 400, 300, 0, 300),
      wall("left", 0, 300, 0, 0),
      wall("mid", 150, 0, 150, 300),
    ];
    const rooms = findRooms(walls);
    expect(rooms.map((r) => r.area).sort((p, q) => p - q)).toEqual([45000, 75000]);
    const small = rooms.find((r) => r.area === 45000)!;
    expect([...small.wallIds].sort()).toEqual(["bottom", "left", "mid", "top"]);
    expect(small.polygon.length).toBeGreaterThanOrEqual(4);
  });
  it("does not split a wall at a point that only matches its end", () => {
    expect(findRooms([...square, wall("tail", 400, 300, 500, 300)])).toHaveLength(1);
  });
  it("splits two adjacent rooms sharing a wall", () => {
    const split = [
      wall("a1", 0, 0, 200, 0),
      wall("a2", 200, 0, 400, 0),
      wall("b1", 400, 0, 400, 300),
      wall("c1", 400, 300, 200, 300),
      wall("c2", 200, 300, 0, 300),
      wall("d1", 0, 300, 0, 0),
      wall("mid", 200, 0, 200, 300),
    ];
    const rooms = findRooms(split);
    expect(rooms).toHaveLength(2);
    expect(rooms.map((r) => r.area).sort()).toEqual([60000, 60000]);
  });
});

describe("planEndpointMove", () => {
  const w = [wall("w1", 0, 0, 100, 0)];
  it("rejects sub-1cm results and reports overlap", () => {
    expect(planEndpointMove({ walls: w, openings: [] }, "w1", "b", { x: 0.5, y: 0 })).toEqual({ error: "zero-length" });
    const ops = [
      { id: "a", wallId: "w1", offset: 0, width: 40, kind: "door", color: "#fff" },
      { id: "b", wallId: "w1", offset: 60, width: 40, kind: "door", color: "#fff" },
    ] as Opening[];
    expect(planEndpointMove({ walls: w, openings: ops }, "w1", "b", { x: 70, y: 0 })).toEqual({ error: "overlap" });
    expect(planEndpointMove({ walls: w, openings: ops }, "w1", "b", { x: 100, y: 0 })).toBeNull();
  });
});
