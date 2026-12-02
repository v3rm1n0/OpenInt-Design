export type Unit = "cm" | "m" | "ft-in";

export interface Vec2 {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  a: Vec2;
  b: Vec2;
  thickness: number;
  height?: number;
  color: string;
  label?: string;
}

export interface Opening {
  id: string;
  wallId: string;
  offset: number;
  width: number;
  kind: "door" | "window" | "walkway";
  height?: number;
  sillHeight?: number;
  color: string;
}

export interface Obj {
  id: string;
  kind: "block" | "circle";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  height?: number;
  color: string;
  label?: string;
}

export interface Background {
  image: string;
  pxPerCm: number;
  x: number;
  y: number;
  opacity: number;
  locked: boolean;
}

export interface Project {
  version: 1;
  id: string;
  name: string;
  unit: Unit;
  background?: Background;
  walls: Wall[];
  openings: Opening[];
  objects: Obj[];
}
