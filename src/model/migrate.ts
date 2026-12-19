import { ImportError } from "./errors";
import { clampOpening } from "./geometry";
import { MAX_LEVELS } from "./levels";
import type { Obj, Opening, Project, Wall } from "./types";

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function num(o: Rec, key: string, where: string, optional = false): void {
  const v = o[key];
  if (v === undefined && optional) return;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ImportError(`Invalid ${where}.${key}: expected a finite number`);
  }
}

const MAX_TEXT = 200;
const MAX_THICKNESS = 200;
const MAX_SIZE = 100000;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function str(o: Rec, key: string, where: string): void {
  if (typeof o[key] !== "string") throw new ImportError(`Invalid ${where}.${key}: expected a string`);
}

function text(o: Rec, key: string, where: string, optional = false): void {
  if (o[key] === undefined && optional) return;
  str(o, key, where);
  // The editor never produces more than this, but older or hand-edited files may; trim instead of rejecting so backups stay restorable.
  const v = o[key] as string;
  if (v.length > MAX_TEXT) o[key] = v.slice(0, MAX_TEXT).replace(/[\uD800-\uDBFF]$/, "");
}

function color(o: Rec, where: string): void {
  str(o, "color", where);
  if (!COLOR_PATTERN.test(o.color as string)) throw new ImportError(`Invalid ${where}.color: expected a hex colour`);
}

function range(o: Rec, key: string, where: string, max: number): void {
  num(o, key, where);
  const v = o[key] as number;
  if (v <= 0) throw new ImportError(`Invalid ${where}.${key}: expected a number above 0`);
  // Values above the cap are clamped rather than rejected: the editor itself allows larger sizes, and an export must always re-import.
  if (v > max) o[key] = max;
}

const defined = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

function list(raw: Rec, key: string): Rec[] {
  const v = raw[key];
  if (!Array.isArray(v)) throw new ImportError(`Invalid project: ${key} must be an array`);
  return v.map((item, i) => {
    if (!isRec(item)) throw new ImportError(`Invalid ${key}[${i}]: expected an object`);
    return item;
  });
}

function validateBackground(b: unknown): void {
  if (!isRec(b)) throw new ImportError("Invalid background: expected an object");
  if (typeof b.image !== "string" || !b.image.startsWith("data:image/")) {
    throw new ImportError("Invalid background.image: expected an image data URL");
  }
  for (const k of ["pxPerCm", "x", "y", "opacity"]) num(b, k, "background");
  if ((b.pxPerCm as number) <= 0) throw new ImportError("Invalid background.pxPerCm");
  if ((b.opacity as number) < 0 || (b.opacity as number) > 1) throw new ImportError("Invalid background.opacity");
  if (typeof b.locked !== "boolean") throw new ImportError("Invalid background.locked");
}

export function migrate(raw: unknown): Project {
  if (!isRec(raw)) throw new ImportError("Invalid project: expected an object");
  const version = raw.version;
  if (typeof version !== "number" || !Number.isFinite(version)) {
    throw new ImportError("Invalid project: missing version");
  }
  if (version > 1) throw new ImportError("This project was created by a newer version of the app");
  if (version !== 1) throw new ImportError(`Unsupported project version ${version}`);

  str(raw, "id", "project");
  text(raw, "name", "project");
  if (raw.unit !== "cm" && raw.unit !== "m" && raw.unit !== "ft-in") {
    throw new ImportError("Invalid project.unit");
  }

  let levels: number | undefined;
  if (raw.levels !== undefined) {
    num(raw, "levels", "project");
    levels = Math.min(MAX_LEVELS, Math.max(1, Math.floor(raw.levels as number)));
  }
  // Out-of-range storeys from hand-edited files fall back to the nearest valid one.
  const levelOf = (e: Rec): number | undefined => {
    const n = typeof e.level === "number" && Number.isFinite(e.level) ? Math.floor(e.level) : 0;
    const clamped = Math.min((levels ?? 1) - 1, Math.max(0, n));
    return clamped > 0 ? clamped : undefined;
  };

  const walls = list(raw, "walls");
  walls.forEach((w, i) => {
    const where = `walls[${i}]`;
    str(w, "id", where);
    color(w, where);
    text(w, "label", where, true);
    for (const k of ["a", "b"]) {
      const p = w[k];
      if (!isRec(p)) throw new ImportError(`Invalid ${where}.${k}: expected a point`);
      num(p, "x", `${where}.${k}`);
      num(p, "y", `${where}.${k}`);
    }
    range(w, "thickness", where, MAX_THICKNESS);
    num(w, "height", where, true);
  });
  const openings = list(raw, "openings");
  openings.forEach((o, i) => {
    const where = `openings[${i}]`;
    str(o, "id", where);
    str(o, "wallId", where);
    color(o, where);
    if (o.kind !== "door" && o.kind !== "window" && o.kind !== "walkway") {
      throw new ImportError(`Invalid ${where}.kind`);
    }
    num(o, "offset", where);
    num(o, "width", where);
    if ((o.width as number) <= 0) throw new ImportError(`Invalid ${where}.width: expected a number above 0`);
    num(o, "height", where, true);
    num(o, "sillHeight", where, true);
  });
  const objects = list(raw, "objects");
  objects.forEach((o, i) => {
    const where = `objects[${i}]`;
    str(o, "id", where);
    color(o, where);
    text(o, "label", where, true);
    if (o.kind !== "block" && o.kind !== "circle" && o.kind !== "pane") throw new ImportError(`Invalid ${where}.kind`);
    for (const k of ["x", "y", "rotation"]) num(o, k, where);
    for (const k of ["w", "h"]) range(o, k, where, MAX_SIZE);
    num(o, "height", where, true);
  });

  const seen = new Set<string>();
  for (const item of [...walls, ...openings, ...objects]) {
    const id = item.id as string;
    if (seen.has(id)) throw new ImportError(`Duplicate id "${id}"`);
    seen.add(id);
  }

  if (raw.background !== undefined) validateBackground(raw.background);

  // Ids end up in DOM ids and URLs, so odd legacy ids are replaced and references follow.
  const fresh = new Map<string, string>();
  const safeId = (id: string) => {
    if (ID_PATTERN.test(id)) return id;
    if (!fresh.has(id)) fresh.set(id, crypto.randomUUID());
    return fresh.get(id)!;
  };

  const outWalls: Wall[] = walls.map((w) => {
    const a = w.a as Rec;
    const b = w.b as Rec;
    return defined({
      id: safeId(w.id as string),
      a: { x: a.x as number, y: a.y as number },
      b: { x: b.x as number, y: b.y as number },
      thickness: w.thickness as number,
      height: w.height as number | undefined,
      color: w.color as string,
      label: w.label as string | undefined,
      level: levelOf(w),
    });
  });
  const wallById = new Map(outWalls.map((w) => [w.id, w]));
  const outOpenings: Opening[] = [];
  for (const o of openings) {
    const wall = wallById.get(safeId(o.wallId as string));
    if (!wall) continue;
    outOpenings.push(
      clampOpening(
        defined({
          id: safeId(o.id as string),
          wallId: wall.id,
          offset: o.offset as number,
          width: o.width as number,
          kind: o.kind as Opening["kind"],
          height: o.height as number | undefined,
          sillHeight: o.sillHeight as number | undefined,
          color: o.color as string,
        }),
        wall,
      ),
    );
  }
  const outObjects: Obj[] = objects.map((o) =>
    defined({
      id: safeId(o.id as string),
      kind: o.kind as Obj["kind"],
      x: o.x as number,
      y: o.y as number,
      w: o.w as number,
      h: o.h as number,
      rotation: o.rotation as number,
      height: o.height as number | undefined,
      color: o.color as string,
      label: o.label as string | undefined,
      level: levelOf(o),
    }),
  );

  const bg = raw.background as Rec | undefined;
  return defined({
    version: 1 as const,
    id: safeId(raw.id as string),
    name: raw.name as string,
    unit: raw.unit as Project["unit"],
    background: bg && {
      image: bg.image as string,
      pxPerCm: bg.pxPerCm as number,
      x: bg.x as number,
      y: bg.y as number,
      opacity: bg.opacity as number,
      locked: bg.locked as boolean,
    },
    walls: outWalls,
    openings: outOpenings,
    objects: outObjects,
    levels: levels && levels > 1 ? levels : undefined,
  });
}
