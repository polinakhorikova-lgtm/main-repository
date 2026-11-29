export type Kind = "sofa" | "table" | "cabinet" | "chair" | "desk" | "shelf";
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
};
export type Item = Product & {
  demoShape?: "rug" | "tv" | "nightstand" | "plant";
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
    ...makeItem(catalog[3], 365, 95),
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
      makeItem(catalog[0], 60, 0),
      makeItem(catalog[1], 108, 166),
      cabinet,
    ],
  };
}
export function homepageDemo(): Project {
  const room = demo();
  return {
    ...room,
    w: 570,
    d: 490,
    items: [
      { ...makeItem(catalog[1], 137, 175), name: "Ковёр", w: 289, d: 228, h: 2, demoShape: "rug" },
      { ...room.items[0], x: 93, y: 306, angle: 180 },
      { ...makeItem(catalog[0], 443, 138), name: "Двухместный диван", w: 167, d: 79, h: 72, angle: 90 },
      { ...room.items[1], x: 231, y: 233, w: 113, d: 67, h: 41 },
      { ...makeItem(catalog[2], 98, 124), angle: 270 },
      { ...makeItem(catalog[3], 55, 241), name: "Приставной столик", w: 46, d: 43, h: 48, demoShape: "nightstand" },
      { ...makeItem(catalog[4], 352, 36), name: "Телевизор", w: 147, d: 37, h: 102, demoShape: "tv" },
      { ...makeItem(catalog[1], 28, 50), name: "Растение у окна", w: 42, d: 42, h: 119, demoShape: "plant" },
      { ...makeItem(catalog[1], 490, 66), name: "Растение в углу", w: 44, d: 44, h: 129, demoShape: "plant" },
      { ...makeItem(catalog[1], 343, 376), name: "Растение у дивана", w: 39, d: 39, h: 88, demoShape: "plant" },
    ],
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
export function keepInRoom(i: Item, { w, d }: Project): Item {
  const bounds = size(i);
  return {
    ...i,
    x: Math.max(0, Math.min(i.x, w - bounds.w)),
    y: Math.max(0, Math.min(i.y, d - bounds.d)),
  };
}
export function issues(p: Project) {
  const problems: Record<string, string> = {};
  for (const a of p.items) {
    const { w, d } = size(a);
    if (a.x < 0 || a.y < 0 || a.x + w > p.w || a.y + d > p.d) {
      problems[a.id] = "Предмет выходит за стену";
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
      if (valid(p)) {
        const room: Project = { ...p, w: roomSize(p.w), d: roomSize(p.d), h: roomSize(p.h) };
        return {
          ...room,
          items: room.items.map((i) => {
            const c = !i.owned && catalog.find((product) => product.kind === i.kind && product.name === i.name);
            return keepInRoom(c ? { ...i, w: c.w, d: c.d, h: c.h } : i, room);
          }),
        };
      }
    } catch {}
  }
  return demo();
}
export function csv(p: Project) {
  const rows: (string | number)[][] = [
    ["Проект", "Гостиная"],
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
  a.download = "Смета — Гостиная.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
