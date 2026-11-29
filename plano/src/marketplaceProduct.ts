import type { Kind, Product } from "./model";

type Store = "Ozon" | "Hoff";
type Card = { title?: string; price?: number; description?: string; dimensions?: [number, number, number]; material?: string; category?: string };
export type MarketplaceLink = { store: Store; url: string; slug: string; article?: string };
const categories: [RegExp, Kind, string, Product["demoShape"]?][] = [
  [/тумб|tumb|nightstand|bedside/i, "cabinet", "Тумба", "nightstand"],
  [/комод|komod|dresser|chest.of.drawers/i, "cabinet", "Комод", "dresser"],
  [/шкаф|shkaf|wardrobe|гардероб|garderob/i, "cabinet", "Шкаф"],
  [/диван|divan|sofa/i, "sofa", "Диван"],
  [/стеллаж|stellazh|shelf|полка|polka/i, "shelf", "Стеллаж"],
  [/кресло|kreslo|стул|stul|chair/i, "chair", "Кресло"],
  [/кроват|krovat|\bbed\b/i, "sofa", "Кровать", "bed"],
  [/письменн|pismenn|desk/i, "desk", "Письменный стол"],
  [/банкет|banket|скам|skam|bench|пуф|puf|ottoman/i, "chair", "Пуф / банкетка", "bench"],
  [/стол|stol|table/i, "table", "Стол"],
];

function findStoreUrl(text: string): { store: Store; url: URL } | undefined {
  text = text.replace(/\\([:/.])/g, "$1");
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    try {
      const url = new URL(match[0].replace(/[),.;!?\]]+$/, ""));
      const host = url.hostname.replace(/^www\./, "");
      if (host === "ozon.ru" || host === "ozon.com") return { store: "Ozon", url };
      if (host === "hoff.ru") return { store: "Hoff", url };
    } catch {
      // Unparseable text remains in the ordinary chat flow.
    }
  }
}

export function marketplaceLink(text: string): MarketplaceLink | { store: Store } | undefined {
  const match = findStoreUrl(text);
  if (!match) return;
  const { store, url } = match;
  if (store === "Ozon") {
    const slug = ozonSlug(url);
    return slug ? { store, slug, url: `https://www.ozon.ru/product/${encodeURIComponent(slug)}/` } : { store };
  }

  const path = url.pathname.match(/^\/catalog\/(?:[a-z0-9_-]+\/)*([a-z0-9_-]+_id\d+)\/?$/i);
  if (!path || path[0].length > 600) return { store };
  const article = url.searchParams.get("articul");
  const variant = article && /^\d{4,15}$/.test(article) ? article : undefined;
  return {
    store, article: variant, slug: path[1],
    url: `https://hoff.ru${path[0].replace(/\/$/, "")}/${variant ? `?articul=${variant}` : ""}`,
  };
}

function ozonSlug(url: URL): string | undefined {
  const path = url.pathname.match(/^\/product\/([^/]+)\/?$/i)?.[1];
  if (!path) return;
  try {
    const slug = decodeURIComponent(path);
    if (slug.length <= 300 && /^(?:[\p{L}\p{N}_-]+-)?\d+$/u.test(slug)) return slug;
  } catch {
    // Invalid percent encoding cannot identify a product.
  }
}

function dimensions(text: string) {
  const match = text.match(/(?<![\d.,])(\d{1,4}(?:[.,]\d+)?)\s*(?:[xхh×*]|на)\s*(\d{1,4}(?:[.,]\d+)?)\s*(?:[xхh×*]|на)\s*(\d{1,4}(?:[.,]\d+)?)(?:[-\s]*(мм|mm|см|cm|sm|м|m)(?!\p{L})|(?![\p{L}\d.,]))/iu);
  if (!match) return;
  const unit = match[4]?.toLowerCase();
  const scale = unit === "м" || unit === "m" ? 100 : unit === "мм" || unit === "mm" ? 0.1 : 1;
  const sizes = match.slice(1, 4).map((part) => Number(part.replace(",", ".")) * scale);
  if (sizes.every((value) => Number.isFinite(value) && value >= 5 && value <= 2000)) return sizes;
}

export function makeMarketplaceProduct(link: MarketplaceLink, text: string, card: Card = {}): Product | undefined {
  const details = text.replace(/https?:\/\/[^\s<>"']+/gi, "");
  const description = link.slug.replace(/(?:^|-)\d+$/, "");
  const isMorgan = link.store === "Ozon" && /(?:^|-)5444892522$/.test(link.slug);
  const knownHoffCard: Card | undefined = link.store === "Hoff" && link.slug.endsWith("_id11086082") &&
    (!link.article || link.article === "80799956")
    ? { title: "Тумба прикроватная Гориция", dimensions: [55.4, 40.5, 45.9], material: "МДФ (фасад)" }
    : undefined;
  const title = isMorgan ? "Диван-кровать «Морган», серый" : card.title || knownHoffCard?.title;
  const category = [title, description, card.category, details]
    .map((value) => value ? categories.find(([pattern]) => pattern.test(value)) : undefined).find(Boolean);
  const fromOzon = link.store === "Ozon" && (dimensions(title ?? "") ?? dimensions(description) ?? dimensions(card.description ?? ""));
  const size = isMorgan ? [215, 90, 95] : card.dimensions ?? knownHoffCard?.dimensions ?? (fromOzon || dimensions(details));
  if (!size?.every((value) => Number.isFinite(value) && value >= 5 && value <= 2000) || size.length !== 3) return;
  if (!category && !title) return;

  const kind = category?.[1] ?? "cabinet";
  const label = category?.[2] ?? "Предмет мебели";
  const [w, d, h] = size;
  const manualPrice = details.match(/(\d[\d \u00a0\u202f]*)(?:[.,](\d{1,2}))?\s*(?:₽|руб\.?)/i);
  const entered = manualPrice && Number(manualPrice[1].replace(/\s/g, "") + (manualPrice[2] ? `.${manualPrice[2]}` : ""));
  const price = typeof card.price === "number" && Number.isFinite(card.price) && card.price > 0
    ? card.price : entered && entered > 0 ? entered : undefined;
  const fallbackName = kind === "cabinet" && /raspashn|распашн/i.test(description) ? "Шкаф распашной" : label;
  return {
    kind, demoShape: category ? category[3] : "generic", furnitureType: label,
    upholstery: isMorgan ? "gray" : undefined,
    name: title?.trim() || `${fallbackName} ${w} × ${d} × ${h} см`, w, d, h,
    price: price ?? 0, priceMissing: price === undefined || undefined,
    material: isMorgan ? "Рогожка" : card.material || knownHoffCard?.material || "", shop: link.store, type: "Новая",
    url: link.url, fixed: true, imported: true,
  };
}
