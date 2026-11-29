import { featureFrame, roomFeatures } from "./roomGeometry";
import { issues, size, supportedBy, type Item, type Project } from "./model";
const textile = (i: Item) => ["rug", "pillow", "throw"].includes(i.kind);
const againstWall = (i: Item) =>
  ["sofa", "cabinet", "shelf", "desk"].includes(i.kind);
const rank = (i: Item) =>
  i.locked
    ? 0
    : againstWall(i)
      ? 1
      : ["table", "chair"].includes(i.kind)
        ? 2
        : 3;
function candidates(i: Item, p: Project, placed: Item[]) {
  const out: Item[] = [];
  for (const angle of [0, 90, 180, 270]) {
    const s = size({ ...i, angle }),
      right = p.w - s.w,
      bottom = p.d - s.d;
    if (right < 0 || bottom < 0 || i.h > p.h) continue;
    const push = (x: number, y: number) =>
      out.push({
        ...i,
        angle,
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
      });
    if (["lamp", "vase", "plant"].includes(i.kind) && i.h <= 75) {
      for (const surface of placed.filter(
        (a) => ["table", "desk", "cabinet"].includes(a.kind) && a.h <= 140,
      )) {
        const top = size(surface);
        if (top.w >= s.w && top.d >= s.d)
          for (const t of [0.5, 0.15, 0.85])
            push(surface.x + (top.w - s.w) * t, surface.y + (top.d - s.d) / 2);
      }
    }
    if (["throw", "pillow"].includes(i.kind)) {
      const sofa = placed.find((a) => a.kind === "sofa" || a.kind === "chair");
      if (sofa) {
        const z = size(sofa);
        push(sofa.x + (z.w - s.w) / 2, sofa.y + (z.d - s.d) / 2);
      }
    }
    if (i.kind === "rug") push(right / 2, bottom / 2);
    for (let offset = 0; offset <= 10; offset++) {
      const t = offset / 10;
      if (angle === 0) push(right * t, 0);
      if (angle === 90) push(right, bottom * t);
      if (angle === 180) push(right * t, bottom);
      if (angle === 270) push(0, bottom * t);
    }
    if (!againstWall(i))
      for (let x = 1; x <= 5; x++)
        for (let y = 1; y <= 5; y++) push((right * x) / 6, (bottom * y) / 6);
  }
  return out;
}
function score(i: Item, p: Project, placed: Item[]) {
  const z = size(i),
    cx = i.x + z.w / 2,
    cy = i.y + z.d / 2;
  if (placed.some((a) => supportedBy(i, a))) return -10;
  if (i.kind === "desk") {
    const windows = roomFeatures(p).filter((f) => f.kind === "window");
    if (windows.length)
      return Math.min(
        ...windows.map((f) => {
          const b = featureFrame(p, f);
          return Math.hypot(
            cx - b.x - (b.tx * f.width) / 2,
            cy - b.y - (b.ty * f.width) / 2,
          );
        }),
      );
  }
  const sofa = placed.find((o) => o.kind === "sofa");
  if (sofa && i.kind === "table") {
    const a = size(sofa);
    const dx = cx - sofa.x - a.w / 2,
      dy = cy - sofa.y - a.d / 2,
      r = (sofa.angle * Math.PI) / 180;
    const forward = -Math.sin(r) * dx + Math.cos(r) * dy;
    return (
      Math.hypot(dx, dy) +
      (forward <= 0 ? 500 : 0) +
      Math.abs(dx * Math.cos(r) + dy * Math.sin(r)) * 0.4
    );
  }
  if (i.kind === "sofa")
    return (
      Math.hypot(cx - p.w / 2, cy - p.d / 2) * 0.2 + (i.angle === 180 ? 45 : 0)
    );
  if (i.kind === "rug") return Math.hypot(cx - p.w / 2, cy - p.d / 2);
  return 0;
}
export function propose(p: Project) {
  const placed = p.items.filter((i) => i.locked),
    accepted = new Map<string, Item>(),
    skipped: string[] = [];
  for (const i of [...p.items]
    .filter((i) => !i.locked)
    .sort((a, b) => rank(a) - rank(b) || b.w * b.d - a.w * a.d)) {
    let best: Item | undefined,
      cost = Infinity;
    for (const next of candidates(i, p, placed)) {
      const c = score(next, p, placed);
      if (c >= cost) continue;
      if (issues({ ...p, items: [...placed, next] })[next.id]) continue;
      best = next;
      cost = c;
    }
    if (best) {
      placed.push(best);
      accepted.set(i.id, best);
    } else {
      placed.push(i);
      skipped.push(i.name);
    }
  }
  const items = p.items.map((i) => accepted.get(i.id) || i);
  const conflicts = Object.keys(issues({ ...p, items })).length;
  return {
    items,
    skipped,
    conflicts,
    moved: items.filter(
      (i, j) =>
        i.x !== p.items[j].x ||
        i.y !== p.items[j].y ||
        i.angle !== p.items[j].angle,
    ).length,
  };
}
