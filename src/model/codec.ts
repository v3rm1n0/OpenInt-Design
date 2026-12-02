import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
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

export function decodeString(s: string): Project {
  let text: string;
  try {
    text = strFromU8(inflateSync(fromBase64Url(s.trim())));
  } catch {
    throw new ImportError("Project string is corrupt or incomplete");
  }
  return migrate(parseJson(text));
}

export function encodeFile(p: Project): Blob {
  return new Blob([JSON.stringify(p)], { type: "application/json" });
}

export function decodeFile(text: string): Project {
  return migrate(parseJson(text));
}
