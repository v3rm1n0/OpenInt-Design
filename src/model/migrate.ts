import { ImportError } from "./errors";
import type { Project } from "./types";

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function num(o: Rec, key: string, where: string, optional = false): void {
  const v = o[key];
  if (v === undefined && optional) return;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ImportError(`Invalid ${where}.${key}: expected a finite number`);
  }
}

function str(o: Rec, key: string, where: string): void {
  if (typeof o[key] !== "string") throw new ImportError(`Invalid ${where}.${key}: expected a string`);
}

function list(raw: Rec, key: string): Rec[] {
  const v = raw[key];
  if (!Array.isArray(v)) throw new ImportError(`Invalid project: ${key} must be an array`);
  return v.map((item, i) => {
    if (!isRec(item)) throw new ImportError(`Invalid ${key}[${i}]: expected an object`);
    return item;
  });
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
  str(raw, "name", "project");
  if (raw.unit !== "cm" && raw.unit !== "m" && raw.unit !== "ft-in") {
    throw new ImportError("Invalid project.unit");
  }

  list(raw, "walls").forEach((w, i) => {
    const where = `walls[${i}]`;
    str(w, "id", where);
    str(w, "color", where);
    for (const k of ["a", "b"]) {
      const p = w[k];
      if (!isRec(p)) throw new ImportError(`Invalid ${where}.${k}: expected a point`);
      num(p, "x", `${where}.${k}`);
      num(p, "y", `${where}.${k}`);
    }
    num(w, "thickness", where);
    num(w, "height", where, true);
  });
  list(raw, "openings").forEach((o, i) => {
    const where = `openings[${i}]`;
    str(o, "id", where);
    str(o, "wallId", where);
    str(o, "color", where);
    if (o.kind !== "door" && o.kind !== "window" && o.kind !== "walkway") {
      throw new ImportError(`Invalid ${where}.kind`);
    }
    num(o, "offset", where);
    num(o, "width", where);
    num(o, "height", where, true);
    num(o, "sillHeight", where, true);
  });
  list(raw, "objects").forEach((o, i) => {
    const where = `objects[${i}]`;
    str(o, "id", where);
    str(o, "color", where);
    if (o.kind !== "block" && o.kind !== "circle") throw new ImportError(`Invalid ${where}.kind`);
    for (const k of ["x", "y", "w", "h", "rotation"]) num(o, k, where);
    num(o, "height", where, true);
  });

  return raw as unknown as Project;
}
