import { deflateSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { Project } from "./types";
import { ImportError, decodeFile, decodeString, encodeFile, encodeString } from "./codec";
import { migrate } from "./migrate";

const b64url = (b: Uint8Array) =>
  btoa(Array.from(b, (c) => String.fromCharCode(c)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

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

  it("rejects empty string", () => {
    expect(() => decodeString("")).toThrow(ImportError);
  });

  it("rejects a decompression bomb and oversized input", () => {
    const bomb = b64url(deflateSync(new Uint8Array(100 * 1024 * 1024)));
    expect(() => decodeString(bomb)).toThrow(/too large/);
    expect(() => decodeString("A".repeat(5 * 1024 * 1024 + 1))).toThrow(/too large/);
  });

  it("ignores a background key in the string form", () => {
    const raw = b64url(deflateSync(new TextEncoder().encode(JSON.stringify({ ...sample, background: "junk" }))));
    const out = decodeString(raw);
    expect(out.background).toBeUndefined();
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

describe("migrate hardening", () => {
  const bg = sample.background!;
  const withBg = (b: unknown) => ({ ...sample, background: b });

  it("validates background", () => {
    expect(() => migrate(withBg("x"))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, image: "http://evil/x.png" }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, image: 5 }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, pxPerCm: 0 }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, pxPerCm: NaN }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, x: Infinity }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, y: "0" }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, opacity: 1.5 }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, opacity: -0.1 }))).toThrow(ImportError);
    expect(() => migrate(withBg({ ...bg, locked: "no" }))).toThrow(ImportError);
    expect(migrate(withBg(bg)).background).toEqual(bg);
  });

  it("rejects duplicate ids", () => {
    const w = sample.walls[0];
    expect(() => migrate({ ...sample, walls: [w, w] })).toThrow(ImportError);
    expect(() => migrate({ ...sample, objects: [{ ...sample.objects[0], id: "w1" }] })).toThrow(ImportError);
    expect(() => migrate({ ...sample, openings: [{ ...sample.openings[0], id: "w1" }] })).toThrow(ImportError);
  });

  it("drops openings with unknown wallId", () => {
    const orphan = { ...sample.openings[0], id: "o2", wallId: "nope" };
    expect(migrate({ ...sample, openings: [sample.openings[0], orphan] }).openings).toEqual(sample.openings);
  });

  it("rejects empty array items and accepts every unit", () => {
    expect(() => migrate({ ...sample, walls: [1] })).toThrow(ImportError);
    for (const unit of ["cm", "m", "ft-in"] as const) expect(migrate({ ...sample, unit }).unit).toBe(unit);
  });
});

describe("round trip of values the editor allows", () => {
  it("re-imports a project with oversized walls, furniture and long names", () => {
    const p = {
      version: 1 as const,
      id: "rt",
      name: "n".repeat(190) + " copy copy",
      unit: "m" as const,
      walls: [{ id: "w1", a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, thickness: 1500, color: "#aabbcc", label: "l".repeat(200) }],
      openings: [],
      objects: [{ id: "o1", kind: "block" as const, x: 0, y: 0, w: 900_000, h: 60, rotation: 0, color: "#123" }],
    }
    const viaFile = decodeFile(JSON.stringify(p))
    expect(viaFile.walls[0].thickness).toBe(200)
    expect(viaFile.objects[0].w).toBe(100000)
    expect(() => decodeString(encodeString(p))).not.toThrow()
  })
})
