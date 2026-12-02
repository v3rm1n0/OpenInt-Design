import { describe, expect, it } from "vitest";
import type { Project } from "./types";
import { ImportError, decodeFile, decodeString, encodeFile, encodeString } from "./codec";
import { migrate } from "./migrate";

const sample: Project = {
  version: 1,
  id: "p1",
  name: "Flat",
  unit: "cm",
  background: { image: "data:image/png;base64,AAAA", pxPerCm: 2, x: 0, y: 0, opacity: 0.5, locked: false },
  walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 10, color: "#fff" }],
  openings: [{ id: "o1", wallId: "w1", offset: 100, width: 90, kind: "door", color: "#888" }],
  objects: [{ id: "b1", kind: "block", x: 50, y: 50, w: 100, h: 60, rotation: 0, color: "#abc" }],
};

describe("codec", () => {
  it("round trips via string without background", () => {
    const { background: _bg, ...rest } = sample;
    const s = encodeString(sample);
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeString(s)).toEqual(rest);
  });

  it("round trips via file exactly", async () => {
    const blob = encodeFile(sample);
    expect(blob.type).toBe("application/json");
    expect(decodeFile(await blob.text())).toEqual(sample);
  });

  it("rejects garbage and truncated strings", () => {
    expect(() => decodeString("garbage")).toThrow(ImportError);
    const s = encodeString(sample);
    expect(() => decodeString(s.slice(0, Math.floor(s.length / 2)))).toThrow(ImportError);
    expect(() => decodeString("!!!")).toThrow(ImportError);
  });

  it("rejects invalid file text", () => {
    expect(() => decodeFile("{not json")).toThrow(ImportError);
  });
});

describe("migrate", () => {
  it("rejects newer versions", () => {
    expect(() => migrate({ ...sample, version: 99 })).toThrow(/newer/);
    expect(() => migrate({ ...sample, version: 99 })).toThrow(ImportError);
  });

  it("rejects non-objects and missing version", () => {
    expect(() => migrate(null)).toThrow(ImportError);
    expect(() => migrate("x")).toThrow(ImportError);
    expect(() => migrate({ ...sample, version: undefined })).toThrow(ImportError);
  });

  it("rejects non-finite wall numbers", () => {
    const bad = { ...sample, walls: [{ ...sample.walls[0], a: { x: Infinity, y: 0 } }] };
    expect(() => migrate(bad)).toThrow(ImportError);
    const bad2 = { ...sample, walls: [{ ...sample.walls[0], thickness: NaN }] };
    expect(() => migrate(bad2)).toThrow(ImportError);
    const bad3 = { ...sample, walls: [{ ...sample.walls[0], thickness: "10" }] };
    expect(() => migrate(bad3)).toThrow(ImportError);
  });

  it("rejects bad openings, objects, arrays and unit", () => {
    expect(() => migrate({ ...sample, openings: [{ ...sample.openings[0], width: NaN }] })).toThrow(ImportError);
    expect(() => migrate({ ...sample, objects: [{ ...sample.objects[0], w: Infinity }] })).toThrow(ImportError);
    expect(() => migrate({ ...sample, walls: undefined })).toThrow(ImportError);
    expect(() => migrate({ ...sample, unit: "yd" })).toThrow(ImportError);
  });

  it("accepts a valid project", () => {
    expect(migrate(sample)).toEqual(sample);
  });
});
