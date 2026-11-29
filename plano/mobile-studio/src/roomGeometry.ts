import type { Item, Project } from "./model";

export type Wall = "top" | "right" | "bottom" | "left";
export type RoomFeature = {
  id: string;
  kind: "door" | "window" | "outlet";
  wall: Wall;
  offset: number;
  width: number;
  hinge?: "start" | "end";
  outward?: boolean;
  height?: number;
};
export type Point = { x: number; y: number };
export type RoomSurvey = {
  key: string;
  ratio: number;
  name: string;
  scale?: number;
  reference?: Point[];
  corners?: Point[];
};
type Box = Point & { w: number; d: number };
export function wallLength(p: Project, wall: Wall) {
  return wall === "top" || wall === "bottom" ? p.w : p.d;
}
export function roomFeatures(p: Project): RoomFeature[] {
  const defaults: RoomFeature[] = [
    {
      id: "entry",
      kind: "door",
      wall: "bottom",
      offset: 24,
      width: Math.max(1, Math.min(86, p.w - 30, p.d)),
      hinge: "start",
    },
    {
      id: "window",
      kind: "window",
      wall: "top",
      offset: Math.round(p.w / 2),
      width: Math.round(p.w * 0.31),
      height: 90,
    },
    ...[0.28, 0.73].map((v, i): RoomFeature => ({
      id: "socket-" + i,
      kind: "outlet",
      wall: "right",
      offset: Math.round(p.d * v) - 3,
      width: 6,
      height: 30,
    })),
  ];
  return (p.features || defaults)
    .filter(
      (f) =>
        f &&
        ["door", "window", "outlet"].includes(f.kind) &&
        ["left", "right", "top", "bottom"].includes(f.wall) &&
        Number.isFinite(f.offset) &&
        Number.isFinite(f.width),
    )
    .map((f) => {
      const length = wallLength(p, f.wall),
        width = Math.min(length, Math.max(1, f.width));
      return {
        ...f,
        width,
        offset: Math.max(0, Math.min(length - width, f.offset)),
      };
    });
}
// Local x follows the opening from its hinge. Local y points into the room.
export function featureFrame(p: Project, f: RoomFeature) {
  const vertical = f.wall === "left" || f.wall === "right";
  const reversed = f.kind === "door" && f.hinge === "end";
  const t = reversed ? -1 : 1;
  const start = f.offset + (reversed ? f.width : 0);
  return {
    x: vertical ? (f.wall === "right" ? p.w : 0) : start,
    y: vertical ? start : f.wall === "bottom" ? p.d : 0,
    tx: vertical ? 0 : t,
    ty: vertical ? t : 0,
    nx: vertical ? (f.wall === "left" ? 1 : -1) : 0,
    ny: vertical ? 0 : f.wall === "top" ? 1 : -1,
  };
}
export function doorConflict(p: Project, f: RoomFeature, box: Box) {
  if (f.kind !== "door") return false;
  const b = featureFrame(p, f);
  const corners = [
    [box.x, box.y],
    [box.x + box.w, box.y + box.d],
  ].map(([x, y]) => ({
    u: (x - b.x) * b.tx + (y - b.y) * b.ty,
    v: (x - b.x) * b.nx + (y - b.y) * b.ny,
  }));
  const [u0, u1] = corners.map((c) => c.u).sort((a, b) => a - b);
  const [v0, v1] = corners.map((c) => c.v).sort((a, b) => a - b);
  if (u1 <= 0 || u0 >= f.width || v1 <= 0) return false;
  // An outward-opening door still needs a clear threshold on the room side.
  if (f.outward) return v0 < 5;
  return Math.hypot(Math.max(0, u0), Math.max(0, v0)) < f.width;
}
export function drawerBox(i: Item): Box | undefined {
  const depth = i.drawerCm ?? (i.kind === "cabinet" ? Math.min(45, i.d) : 0);
  if (!(depth > 0)) return;
  switch (((i.angle % 360) + 360) % 360) {
    case 90:
      return { x: i.x - depth, y: i.y, w: depth, d: i.w };
    case 180:
      return { x: i.x, y: i.y - depth, w: i.w, d: depth };
    case 270:
      return { x: i.x + i.d, y: i.y, w: depth, d: i.w };
    default:
      return { x: i.x, y: i.y + i.d, w: i.w, d: depth };
  }
}
export const boxesIntersect = (a: Box, b: Box) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.d && a.y + a.d > b.y;
