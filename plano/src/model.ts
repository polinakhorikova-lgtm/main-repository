export type Kind = "sofa" | "table" | "cabinet" | "chair" | "desk" | "shelf";
import { marketplaceLink } from "./marketplaceProduct";

export type Product = {
  kind: Kind;
  name: string;
  w: number;
  d: number;
  h: number;
  price: number;
  material: string;
  shop: string;
  type: string;
  url: string;
  fixed?: boolean;
  priceMissing?: boolean;
  imported?: boolean;
  furnitureType?: string;
  demoShape?: "rug" | "tv" | "nightstand" | "plant" | "dresser" | "bed" | "bench" | "generic";
};
export type Item = Product & {
  fixed?: boolean;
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
export type DetectedRoom = {
  id: string;
  name: string;
  w: number;
  d: number;
  h?: number;
  area?: string;
  purpose?: string;
  items?: Item[];
  pins?: Pin[];
};
export type Project = {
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
  importedProducts?: Product[];
  planImage?: string;
  planImageOpacity?: number;
  rooms?: DetectedRoom[];
  selectedRoomId?: string;
};
export const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
export const priceLabel = (product: Product & { owned?: boolean }) =>
  product.owned ? money(0) : product.priceMissing ? "Цена не указана" : money(product.price);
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
export const catalog = [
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
export function createLocalId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  // Local HTTP previews can generate random bytes without a secure context.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const makeItem = (p: Product, x: number, y: number): Item => ({
  ...p,
  id: createLocalId(),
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
import { DEFAULT_DETECTED_ROOMS, createSampleDeveloperPlan } from "./planBlueprint";

export function demo(): Project {
  return {
    name: "Гостиная",
    w: 420,
    d: 340,
    h: 275,
    budget: 80000,
    source: "План застройщика",
    tender: false,
    purpose: "",
    person: "",
    article: "",
    pins: [],
    items: [
      makeItem(catalog[0], 60, 0),
      makeItem(catalog[1], 108, 166),
    ],
    planImage: createSampleDeveloperPlan(),
    planImageOpacity: 0.65,
    rooms: DEFAULT_DETECTED_ROOMS,
    selectedRoomId: "room-living",
  };
}
export const size = (i: Item) =>
  i.angle % 180 ? { w: i.d, d: i.w } : { w: i.w, d: i.d };
export const minRoomSize = 120;
export const maxRoomSize = 2000;
export const roomSize = (n: number) =>
  Math.min(maxRoomSize, Math.max(minRoomSize, Math.round(n)));
export function minimumRoomSide(p: Project, side: "w" | "d") {
  return Math.min(p[side], p.items.reduce(
    (minimum, item) => Math.max(minimum, Math.ceil(size(item)[side])),
    minRoomSize,
  ));
}
export const outsideWallMessage = "Предмет выходит за стену";

export function issues(p: Project) {
  const problems: Record<string, string> = {};
  for (const a of p.items) {
    const { w, d } = size(a);
    if (a.x < 0 || a.y < 0 || a.x + w > p.w || a.y + d > p.d) {
      problems[a.id] = outsideWallMessage;
      continue;
    }
    if(a.h>p.h){problems[a.id]="Предмет выше потолка";continue;}
    const hinge = 24,
      radius = Math.min(86, p.w - 30, p.d);
    const dx = Math.max(0, a.x - hinge),
      dy = Math.max(0, p.d - a.y - d);
    if (a.x + w > hinge && dx * dx + dy * dy < radius * radius) {
      problems[a.id] = "Перекрыта зона открывания двери";
      continue;
    }
    for (const b of p.items.filter((i) => i.id !== a.id)) {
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
        typeof i.kind === "string" &&
        i.kind.length > 0 &&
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
const text = (v: unknown, fallback = "") =>
  typeof v === "string" ? v : fallback;
export function decodeProject(value: unknown): Project | null {
  const project = value as Project;
  return valid(project) ? normalize(project) : null;
}
function normalize(p: Project): Project {
  const importedProducts = new Map<string, Product>();
  for (const item of Array.isArray(p.importedProducts) ? p.importedProducts : []) {
    if (!item || typeof item.url !== "string" || !catalog.some(({ kind }) => kind === item.kind) ||
        ![item.w, item.d, item.h].every((value) => Number.isFinite(value) && value >= 5 && value <= 2000) ||
        !Number.isFinite(item.price) || item.price < 0) continue;
    const link = marketplaceLink(item.url);
    if (!link || !("url" in link)) continue;
    importedProducts.set(link.url, {
      kind: item.kind, name: text(item.name, "Предмет мебели"), w: item.w, d: item.d, h: item.h,
      price: item.priceMissing ? 0 : item.price, priceMissing: Boolean(item.priceMissing),
      material: text(item.material), shop: link.store, type: "Новая", url: link.url, fixed: true, imported: true,
      furnitureType: text(item.furnitureType) || undefined,
      demoShape: ["nightstand", "dresser", "bed", "bench", "generic"].includes(item.demoShape ?? "") ? item.demoShape : undefined,
    });
  }
  return {
    name: text(p.name, "Гостиная"),
    w: p.w,
    d: p.d,
    h: p.h,
    budget: p.budget,
    source: text(p.source, "Импорт"),
    tender: Boolean(p.tender),
    purpose: text(p.purpose),
    person: text(p.person),
    article: text(p.article),
    items: p.items.filter((i) => i.name !== "Шкаф «Линеа»").map((i) => {
      const c =
        !i.owned && !i.imported && catalog.find((c) => c.kind === i.kind && c.name === i.name);
      return {
        ...i,
        id: text(i.id) || createLocalId(),
        name: text(i.name, "Предмет"),
        material: text(i.material),
        shop: text(i.shop),
        type: text(i.type),
        url: text(i.url),
        source: text(i.source),
        supplier: text(i.supplier),
        quote: text(i.quote),
        reason: text(i.reason),
        owned: Boolean(i.owned),
        locked: Boolean(i.locked),
        ...(c ? { w: c.w, d: c.d, h: c.h } : {}),
      };
    }),
    pins: p.pins.map((n) => ({
      id: text(n.id) || createLocalId(),
      x: n.x,
      y: n.y,
      text: n.text,
    })),
    importedProducts: importedProducts.size ? [...importedProducts.values()] : undefined,
    planImage: p.planImage ? String(p.planImage) : undefined,
    planImageOpacity: Number.isFinite(p.planImageOpacity) ? p.planImageOpacity : 0.45,
    rooms: Array.isArray(p.rooms)
      ? p.rooms.map((r: any) => ({
          id: text(r.id) || createLocalId(),
          name: text(r.name, "Комната"),
          w: typeof r.w === "number" && r.w > 0 ? r.w : 400,
          d: typeof r.d === "number" && r.d > 0 ? r.d : 300,
          h: typeof r.h === "number" && r.h > 0 ? r.h : 270,
          area: text(r.area),
          purpose: text(r.purpose),
          items: Array.isArray(r.items) ? r.items.filter((i: any) => i.name !== "Шкаф «Линеа»") : undefined,
          pins: Array.isArray(r.pins) ? r.pins : undefined,
        }))
      : undefined,
    selectedRoomId: p.selectedRoomId ? String(p.selectedRoomId) : undefined,
  };
}
export function readShared(): { project: Project | null; broken: boolean } {
  if (!location.hash.startsWith("#plan="))
    return { project: null, broken: false };
  try {
    const p = JSON.parse(decodeURIComponent(location.hash.slice(6)));
    if (valid(p)) return { project: normalize(p), broken: false };
  } catch {}
  return { project: null, broken: true };
}
export function stored(): Project | null {
  let raw = "";
  try {
    raw = localStorage.getItem(key) || "";
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (valid(p)) return normalize(p);
  } catch {}
  try {
    localStorage.setItem(key + "-broken", raw);
  } catch {}
  return null;
}
export function load(): Project {
  return readShared().project ?? stored() ?? demo();
}
export function purchaseLink(item: Item): string {
  try {
    const url = new URL(item.url);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function purchaseShop(item: Item): string {
  return item.shop?.trim() || item.supplier?.trim() || (item.owned ? "Собственная мебель" : "Не указан");
}

export function csv(p: Project, sample = false) {
  const rows: (string | number)[][] = [
    ["Проект", p.name || "Гостиная"],
    ["Бюджет", p.budget],
  ];
  if (sample)
    rows.unshift([
      "Документ",
      "Демонстрационный пример — не является проектом пользователя",
    ]);
  if (p.tender)
    rows.push(
      ["Назначение помещения", p.purpose],
      ["Ответственное лицо", p.person],
      ["Статья бюджета", p.article],
    );
  rows.push([
    "№ позиции",
    "Группа",
    "Название",
    "Ширина, см",
    "Глубина, см",
    "Высота, см",
    "Цена, ₽",
    "Источник",
    "Магазин",
    "Ссылка",
    ...(p.tender ? ["Поставщик", "Ссылка на КП", "Обоснование"] : []),
  ]);
  p.items.forEach((i, index) =>
    rows.push([
      index + 1,
      i.owned ? "Имеющаяся мебель" : "К закупке",
      i.name,
      i.w,
      i.d,
      i.h,
      i.owned ? 0 : i.priceMissing ? "Цена не указана" : i.price,
      i.source,
      purchaseShop(i),
      purchaseLink(i),
      ...(p.tender ? [i.supplier, i.quote, i.reason] : []),
    ]),
  );
  rows.push([
    p.items.some((i) => !i.owned && i.priceMissing) ? "Итого по известным ценам" : "Итого",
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
  a.download = (sample ? "Смета — пример" : ("Смета — " + (p.name || "Гостиная"))) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
