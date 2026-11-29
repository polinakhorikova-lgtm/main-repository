import {
  roomFeatures,
  doorConflict,
  drawerBox,
  boxesIntersect,
  type RoomFeature,
  type RoomSurvey,
} from "./roomGeometry";
export { roomFeatures, drawerBox } from "./roomGeometry";
export type { RoomFeature, RoomSurvey } from "./roomGeometry";
import retail from "./retail.json";
export type Kind =
  | "lamp"
  | "pillow"
  | "throw"
  | "plant"
  | "rug"
  | "vase"
  | "sofa"
  | "table"
  | "cabinet"
  | "chair"
  | "desk"
  | "shelf";
export type Product = {
  kind: Kind;
  sku?: string;
  sourceUrl?: string;
  finish?: string;
  color?: string;
  colorName?: string;
  dimensionNote?: string;
  name: string;
  w: number;
  d: number;
  h: number;
  price: number;
  material: string;
  shop: string;
  type: string;
  url: string;
};
export type Item = Product & {
  drawerCm?: number;
  id: string;
  x: number;
  y: number;
  angle: number;
  locked: boolean;
  owned: boolean;
  source: string;
  supplier: string;
  quote: string;
  reason: string;
};
export type Pin = { id: string; x: number; y: number; text: string };
export type Project = {
  features?: RoomFeature[];
  survey?: RoomSurvey;
  grid?: boolean;
  name?: string;
  w: number;
  d: number;
  h: number;
  budget: number;
  source: string;
  tender: boolean;
  purpose: string;
  person: string;
  article: string;
  items: Item[];
  pins: Pin[];
};
export const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
const product = (
  kind: Kind,
  name: string,
  w: number,
  d: number,
  h: number,
  price: number,
  material: string,
  shop: string,
  type: string,
  url: string,
): Product => ({ kind, name, w, d, h, price, material, shop, type, url });
export const legacyCatalog = [
  product(
    "sofa",
    "Диван «Осло»",
    210,
    90,
    82,
    42900,
    "Ткань",
    "Divan.ru",
    "Новая",
    "https://www.divan.ru/",
  ),
  product(
    "table",
    "Столик «МояМебель»",
    50,
    50,
    50,
    6945,
    "Металл",
    "Ozon",
    "Новая",
    "https://www.ozon.ru/product/stolik-zhurnalnyy-stolik-kofeynyy-prikrovatnyy-kruglyy-diametr-50-sm-vysota-50-sm-tsvet-belyy-1345210373/",
  ),
  product(
    "chair",
    "Кресло «Терра»",
    78,
    82,
    79,
    16700,
    "Ткань",
    "Авито",
    "Б/у",
    "https://www.avito.ru/",
  ),
  product(
    "cabinet",
    "Шкаф «Линеа»",
    120,
    55,
    210,
    28900,
    "ЛДСП",
    "Hoff",
    "Новая",
    "https://hoff.ru/",
  ),
  product(
    "desk",
    "Стол «Бюро»",
    120,
    65,
    75,
    21900,
    "Металл",
    "Комус",
    "Тендер",
    "https://www.komus.ru/",
  ),
  product(
    "shelf",
    "Стеллаж «Форма»",
    80,
    36,
    160,
    9800,
    "ЛДСП",
    "Комус",
    "Тендер",
    "https://www.komus.ru/",
  ),
];
export const catalog: Product[] = [
  ...(retail as Product[]),
  ...legacyCatalog.filter((i) => !retail.some((r) => r.url === i.url)),
];
export const productKey = (p: Product) => (p.sku ? String(p.sku) : p.name);
export const dimensions = (p: Product) =>
  [p.w, p.d, ...(p.h > 0 ? [p.h] : [])].join(" × ") + " см";
export const isTerra = (p: Product) =>
  p.kind === "chair" && p.name.includes("Терра");
export const makeItem = (p: Product, x: number, y: number): Item => ({
  ...p,
  id: crypto.randomUUID(),
  x,
  y,
  angle: 0,
  locked: false,
  owned: false,
  source: p.type,
  supplier: p.shop,
  quote: "",
  reason: "",
});
export function demo(): Project {
  const cabinet = {
    ...makeItem(legacyCatalog[3], 365, 95),
    w: 120,
    d: 55,
    angle: 90,
    name: "Шкаф «Линеа»",
    owned: true,
    locked: true,
    price: 0,
    source: "Имеющаяся",
  };
  return {
    w: 420,
    d: 340,
    h: 275,
    budget: 80000,
    source: "Ручной ввод",
    tender: false,
    purpose: "",
    person: "",
    article: "",
    pins: [],
    items: [
      makeItem(legacyCatalog[0], 60, 0),
      makeItem(legacyCatalog[1], 108, 166),
      cabinet,
    ],
  };
}
export const size = (i: Item) =>
  i.angle % 180 ? { w: i.d, d: i.w } : { w: i.w, d: i.d };
export function supportedBy(a: Item, b: Item) {
  if (
    !["lamp", "plant", "vase"].includes(a.kind) ||
    a.h > 75 ||
    !["table", "desk", "cabinet"].includes(b.kind) ||
    b.h > 140
  )
    return false;
  const top = size(b),
    base = size(a);
  return (
    a.x >= b.x &&
    a.y >= b.y &&
    a.x + base.w <= b.x + top.w + 0.01 &&
    a.y + base.d <= b.y + top.d + 0.01
  );
}
export function issues(p: Project) {
  const problems: Record<string, string> = {};
  const soft = (i: Item) => ["rug", "pillow", "throw"].includes(i.kind);
  const features = roomFeatures(p);
  for (const a of p.items) {
    const { w, d } = size(a);
    if (a.x < 0 || a.y < 0 || a.x + w > p.w || a.y + d > p.d) {
      problems[a.id] = "Предмет выходит за стену";
      continue;
    }
    if (a.h > p.h) {
      problems[a.id] = "Предмет выше потолка";
      continue;
    }
    if (soft(a)) continue;
    const support = p.items.find((b) => b.id !== a.id && supportedBy(a, b));
    if (support) {
      if (support.h + a.h > p.h)
        problems[a.id] = "Предмет на поверхности выше потолка";
      for (const other of p.items) {
        if (other.id === a.id || !supportedBy(other, support)) continue;
        const box = size(other);
        if (
          a.x < other.x + box.w &&
          a.x + w > other.x &&
          a.y < other.y + box.d &&
          a.y + d > other.y
        )
          problems[a.id] = "Предметы пересекаются на поверхности";
      }
      continue;
    }
    const box = { x: a.x, y: a.y, w, d };
    if (features.some((f) => doorConflict(p, f, box))) {
      problems[a.id] = "Перекрыта зона открывания двери";
      continue;
    }
    const drawer = drawerBox(a);
    if (
      drawer &&
      (drawer.x < 0 ||
        drawer.y < 0 ||
        drawer.x + drawer.w > p.w ||
        drawer.y + drawer.d > p.d ||
        features.some((f) => doorConflict(p, f, drawer)) ||
        p.items.some(
          (other) =>
            other.id !== a.id &&
            !soft(other) &&
            !supportedBy(other, a) &&
            boxesIntersect(drawer, { x: other.x, y: other.y, ...size(other) }),
        ))
    ) {
      problems[a.id] = "Недостаточно места для выдвижения ящика";
      continue;
    }
    if (
      p.items.some((other) => {
        const zone = other.id !== a.id && drawerBox(other);
        return zone && boxesIntersect(zone, box);
      })
    ) {
      problems[a.id] = "Предмет блокирует выдвижение ящика";
      continue;
    }
    for (const b of p.items.filter(
      (i) => i.id !== a.id && !soft(i) && !supportedBy(i, a),
    )) {
      const s = size(b),
        gx = Math.max(b.x - a.x - w, a.x - b.x - s.w),
        gy = Math.max(b.y - a.y - d, a.y - b.y - s.d);
      if (gx < 0 && gy < 0) {
        problems[a.id] = "Предметы пересекаются";
        break;
      }
      if ((gx < 0 && gy < 60) || (gy < 0 && gx < 60)) {
        problems[a.id] =
          "Проход между предметами " +
          Math.round(Math.max(gx, gy)) +
          " см при минимуме 60 см";
      }
    }
    for (const gap of [a.x, a.y, p.w - a.x - w, p.d - a.y - d])
      if (gap > 0 && gap < 60 && !problems[a.id])
        problems[a.id] =
          "Между стеной и мебелью " + gap + " см при минимуме 60 см";
  }
  return problems;
}
export const key = "forma-project-v1";
function valid(p: Project) {
  return (
    p &&
    [p.w, p.d, p.h, p.budget].every((n) => Number.isFinite(n) && n > 0) &&
    Array.isArray(p.items) &&
    p.items.every(
      (i) =>
        i &&
        catalog.some((c) => c.kind === i.kind) &&
        [i.w, i.d, i.h, i.price, i.x, i.y, i.angle].every(Number.isFinite),
    ) &&
    Array.isArray(p.pins) &&
    p.pins.every(
      (pin) =>
        pin &&
        typeof pin.text === "string" &&
        Number.isFinite(pin.x) &&
        Number.isFinite(pin.y),
    )
  );
}
export function load(): Project {
  for (const read of [
    () =>
      location.hash.startsWith("#plan=")
        ? decodeURIComponent(location.hash.slice(6))
        : "",
    () => localStorage.getItem(key),
  ]) {
    try {
      const p = JSON.parse(read() || "null");
      if (valid(p))
        return {
          ...p,
          items: (p as Project).items.map((i) => {
            const c =
              !i.owned &&
              catalog.find((c) =>
                i.sku
                  ? String(c.sku) === String(i.sku)
                  : c.kind === i.kind && c.name === i.name,
              );
            return c && i.source !== "Ручная корректировка"
              ? { ...i, w: c.w, d: c.d, h: c.h }
              : i;
          }),
        };
    } catch {}
  }
  return demo();
}
export function csv(p: Project) {
  const rows: (string | number)[][] = [
    ["Комната", p.name || "Гостиная"],
    ["Бюджет", p.budget],
  ];
  if (p.tender)
    rows.push(
      ["Назначение помещения", p.purpose],
      ["Ответственное лицо", p.person],
      ["Статья бюджета", p.article],
    );
  rows.push([
    "Группа",
    "Название",
    "Ширина, см",
    "Глубина, см",
    "Высота, см",
    "Цена, ₽",
    "Источник",
    "Проверка",
    "Магазин",
    "Наличие",
    "Вариант цвета",
    "Ссылка",
    ...(p.tender ? ["Поставщик", "Ссылка на КП", "Обоснование"] : []),
  ]);
  p.items.forEach((i) =>
    rows.push([
      i.owned ? "Имеющаяся мебель" : "К закупке",
      i.name,
      i.w,
      i.d,
      i.h,
      i.owned ? 0 : i.price,
      i.source,
      (i as Item & { verified?: boolean }).verified
        ? "Проверено"
        : "Требует проверки",
      i.shop,
      i.owned ? "Имеется" : "Уточнить у продавца",
      i.colorName || i.finish || "",
      i.url,
      ...(p.tender ? [i.supplier, i.quote, i.reason] : []),
    ]),
  );
  rows.push([
    "Итого",
    p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0),
  ]);
  const contents = rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@-]/, "'$&")
              .replace(/"/g, '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", contents], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Смета — " + (p.name || "Гостиная") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
