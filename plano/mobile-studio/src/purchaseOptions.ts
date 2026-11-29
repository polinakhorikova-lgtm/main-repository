import { propose } from "./arrangement";
import {
  catalog,
  issues,
  makeItem,
  size,
  type Item,
  type Kind,
  type Product,
  type Project,
} from "./model";

export const labels: Record<Kind, string> = {
  sofa: "Диван",
  desk: "Письменный стол",
  chair: "Стул",
  cabinet: "Шкаф",
  shelf: "Стеллаж",
  table: "Журнальный стол",
  rug: "Ковёр",
  lamp: "Лампа",
  plant: "Растение",
  pillow: "Подушка",
  throw: "Плед",
  vase: "Ваза",
};
export type Need = {
  kind: Kind;
  count: number;
  cap: number;
  maxWidth?: number;
};
export type Rules = {
  mode: "Новая" | "Б/у" | "Тендер";
  material: string;
  needs: Need[];
  offers: Product[];
};
export type PurchaseProject = Project & { purchaseRules?: Rules };
export const defaultRules = (p: Project): Rules => ({
  mode: p.tender ? "Тендер" : "Новая",
  material: "",
  needs: [
    { kind: "sofa", count: 1, cap: 0 },
    { kind: "desk", count: 1, cap: 0 },
  ],
  offers: [],
});
export const validLink = (s: string) => {
  try {
    return ["https:", "http:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};
export const sum = (items: Item[]) =>
  items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
type Strategy = "Экономный" | "Компактный" | "У другой стены";
const normalize = (s: string) => s.toLocaleLowerCase("ru").replaceAll("ё", "е");
const byStrategy = (s: Strategy, a: Product, b: Product) => {
  const area = a.w * a.d - b.w * b.d;
  if (s === "Компактный") return area || a.price - b.price;
  if (s === "У другой стены") return -area || a.price - b.price;
  return a.price - b.price || area;
};
function arrange(p: Project, strategy: Strategy) {
  const base = propose(p);
  if (strategy === "Экономный") return base;
  const anchor = [...p.items]
    .filter(
      (i) =>
        !i.locked &&
        ["sofa", "desk", "cabinet", "shelf", "table", "chair"].includes(i.kind),
    )
    .sort((a, b) => b.w * b.d - a.w * a.d)[0];
  if (!anchor) return base;
  const baseline = base.items.find((i) => i.id === anchor.id)!;
  const fixed = p.items.filter((i) => i.locked);
  const directions =
    strategy === "Компактный" ? [90, 270, 0, 180] : [180, 0, 270, 90];
  for (const angle of directions) {
    const box = size({ ...anchor, angle }),
      right = p.w - box.w,
      bottom = p.d - box.d;
    if (right < 0 || bottom < 0) continue;
    for (const t of [0.5, 0, 1]) {
      const x = angle === 90 ? right : angle === 270 ? 0 : right * t;
      const y = angle === 180 ? bottom : angle === 0 ? 0 : bottom * t;
      if (
        Math.hypot(x - baseline.x, y - baseline.y) < 20 &&
        angle % 180 === baseline.angle % 180
      )
        continue;
      const alt = { ...anchor, angle, x, y, locked: true };
      if (issues({ ...p, items: [...fixed, alt] })[anchor.id]) continue;
      const result = propose({
        ...p,
        items: p.items.map((i) => (i.id === anchor.id ? alt : i)),
      });
      if (result.conflicts <= base.conflicts)
        return {
          ...result,
          items: result.items.map((i) =>
            i.id === anchor.id ? { ...i, locked: false } : i,
          ),
        };
    }
  }
  return base;
}
export function buildOptions(p: Project, rules: Rules) {
  const options = (
    ["Экономный", "Компактный", "У другой стены"] as Strategy[]
  ).map((strategy) => {
    let items = [...p.items];
    const added: Item[] = [],
      omitted: string[] = [];
    let missing = 0;
    const products =
      rules.mode === "Б/у"
        ? rules.offers
        : catalog.filter((i) => i.sku && i.sourceUrl);
    for (const need of rules.needs) {
      const existing = p.items.filter((i) => i.kind === need.kind).length;
      const wanted = Math.max(0, need.count - existing);
      const candidates = products
        .filter(
          (i) =>
            i.kind === need.kind &&
            (!need.cap || i.price <= need.cap) &&
            (!need.maxWidth || i.w <= need.maxWidth) &&
            (!rules.material ||
              (i.material !== "В источнике не указан" &&
                normalize(i.material).includes(
                  normalize(rules.material.trim()),
                ))),
        )
        .sort((a, b) => byStrategy(strategy, a, b));
      for (let n = 0; n < wanted; n++) {
        const available = candidates.filter(
          (c) => rules.mode !== "Б/у" || !items.some((i) => i.url === c.url),
        );
        const affordable = available.filter(
          (c) => sum(items) + c.price <= p.budget,
        );
        let placed = false;
        for (const c of affordable) {
          const item = { ...makeItem(c, 0, 0), source: rules.mode };
          const layout = arrange({ ...p, items: [...items, item] }, strategy);
          const faults = issues({ ...p, items: layout.items });
          if (faults[item.id] || layout.skipped.includes(item.name)) continue;
          items = layout.items;
          added.push(item);
          placed = true;
          break;
        }
        if (!placed) {
          const reason = !available.length
            ? "нет подходящего предложения"
            : !affordable.length
              ? "не хватает бюджета"
              : "нет места с учётом проходов";
          omitted.push(
            labels[need.kind] + " × " + (wanted - n) + " — " + reason,
          );
          missing += wanted - n;
          break;
        }
      }
    }
    const result = arrange({ ...p, items }, strategy);
    const faults = issues({ ...p, items: result.items });
    const conflicts = result.items
      .filter((i) => faults[i.id])
      .map((i) => i.name + " — " + faults[i.id]);
    const key = JSON.stringify(
      result.items.map((i) => [i.sku || i.name, i.x, i.y, i.angle]),
    );
    return {
      strategy,
      items: result.items,
      added,
      omitted,
      missing,
      conflicts,
      key,
      total: sum(result.items),
    };
  });
  return options
    .filter((o, i) => options.findIndex((other) => other.key === o.key) === i)
    .sort(
      (a, b) =>
        a.missing - b.missing ||
        a.conflicts.length - b.conflicts.length ||
        a.total - b.total,
    );
}
export type Option = ReturnType<typeof buildOptions>[number];
