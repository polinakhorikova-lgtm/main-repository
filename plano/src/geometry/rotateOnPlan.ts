import { size, type Item, type Project } from "../model";

export function positionOnPlan(
  item: Item,
  room: Pick<Project, "w" | "d">,
  x: number,
  y: number,
) {
  const footprint = size(item);
  const right = room.w - footprint.w;
  const bottom = room.d - footprint.d;
  if (item.locked || right < 0 || bottom < 0) return null;
  return {
    x: Math.max(0, Math.min(x, right)),
    y: Math.max(0, Math.min(y, bottom)),
  };
}

export function rotateOnPlan(item: Item, room: Pick<Project, "w" | "d">) {
  const angle = (item.angle + 90) % 360;
  const position = positionOnPlan({ ...item, angle }, room, item.x, item.y);
  return position ? { angle, ...position } : null;
}
