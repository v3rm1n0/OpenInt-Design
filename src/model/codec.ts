import { Inflate, deflateSync, strFromU8, strToU8 } from "fflate";
import { ImportError } from "./errors";
import { migrate } from "./migrate";
import type { Project } from "./types";

export { ImportError };

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeString(p: Project): string {
  const { background: _background, ...rest } = p;
  return toBase64Url(deflateSync(strToU8(JSON.stringify(rest))));
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ImportError("Not valid JSON");
  }
}

const MAX_STRING_CHARS = 5 * 1024 * 1024;
const MAX_INFLATED_BYTES = 20 * 1024 * 1024;
// Deflate expands at most ~1032x, so small input slices keep each step's output bounded.
const INFLATE_SLICE = 4096;

function boundedInflate(data: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const inf = new Inflate((chunk) => {
    total += chunk.length;
    if (total > MAX_INFLATED_BYTES) throw new ImportError("Project is too large");
    chunks.push(chunk);
  });
  for (let i = 0; i < data.length; i += INFLATE_SLICE) {
    inf.push(data.subarray(i, i + INFLATE_SLICE), i + INFLATE_SLICE >= data.length);
  }
  if (data.length === 0) inf.push(data, true);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

export function decodeString(s: string): Project {
  if (s.length > MAX_STRING_CHARS) throw new ImportError("Project string is too large");
  let text: string;
  try {
    text = strFromU8(boundedInflate(fromBase64Url(s.trim())));
  } catch (e) {
    if (e instanceof ImportError) throw e;
    throw new ImportError("Project string is corrupt or incomplete");
  }
  const raw = parseJson(text);
  if (typeof raw === "object" && raw !== null) delete (raw as Record<string, unknown>).background;
  return migrate(raw);
}

export function encodeFile(p: Project): Blob {
  return new Blob([JSON.stringify(p)], { type: "application/json" });
}

export function decodeFile(text: string): Project {
  return migrate(parseJson(text));
}
