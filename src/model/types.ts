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
  /** Storey index, 0 = ground; absent means 0. */
  level?: number;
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
  /** A pane is a flat floor surface: drawn beneath walls in 2D and as a thin slab on the ground in 3D. */
  kind: "block" | "circle" | "pane";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  height?: number;
  color: string;
  label?: string;
  level?: number;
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
  /** Number of storeys; absent means 1. */
  levels?: number;
}
