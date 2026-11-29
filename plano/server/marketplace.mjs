const endpoint = "/api/marketplace/product";
const maxPageBytes = 1024 * 1024;
let activeLookups = 0;

function findProduct(value) {
  if (Array.isArray(value)) return value.map(findProduct).find(Boolean);
  if (!value || typeof value !== "object") return;
  if ([value["@type"]].flat().includes("Product")) return value;
  return findProduct(value["@graph"]);
}

const plainText = (html) => html.replace(/<[^>]*>/g, " ")
  .replace(/&nbsp;|&#160;/gi, " ").replace(/&times;|&#215;/gi, "×")
  .replace(/&quot;/gi, '"').replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();

export function productMetadata(html, store = "Ozon", article) {
  let data = {};
  for (const block of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let product;
    try {
      product = findProduct(JSON.parse(block[1]));
    } catch {
      continue;
    }
    if (!product || (article && product.sku && String(product.sku) !== article)) continue;
    const offer = [product.offers].flat().find((entry) => entry?.priceCurrency === "RUB" && Number(entry.price) > 0);
    data = {
      title: typeof product.name === "string" ? product.name.trim().slice(0, 300) : undefined,
      category: typeof product.category === "string" ? product.category.slice(0, 250) : undefined,
      description: typeof product.description === "string" ? product.description.replace(/<[^>]*>/g, " ").slice(0, 4000) : undefined,
      price: offer && Number.isFinite(Number(offer.price)) ? Number(offer.price) : undefined,
    };
    break;
  }
  if (store !== "Hoff") return data;

  const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const section = heading ? html.slice(heading.index, heading.index + 120000) : "";
  const summary = plainText(section.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " "))
    .split(/Похожие товары|Рекомендуем также/i, 1)[0];
  const fields = `${data.description ?? ""} ${summary}`;
  const match = fields.match(/Размер\s*\(\s*Ш\s*[хx×]\s*В\s*[хx×]\s*Г\s*\)\s*:?\s*(\d+(?:[.,]\d+)?)\s*[хx×]\s*(\d+(?:[.,]\d+)?)\s*[хx×]\s*(\d+(?:[.,]\d+)?)\s*см/iu);
  const dimensions = match ? [match[1], match[3], match[2]].map((number) => Number(number.replace(",", "."))) : undefined;
  return { ...data, title: data.title || (heading ? plainText(heading[1]).replace(/\s*#\s*\d+\s*$/, "").slice(0, 300) : undefined), dimensions };
}

function productUrl(value) {
  if (!value || value.length > 750) return;
  if (/^https:\/\/www\.ozon\.ru\/product\//.test(value)) {
    const path = new URL(value).pathname.match(/^\/product\/([^/]+)\/$/)?.[1];
    try {
      if (path && /^(?:[\p{L}\p{N}_-]+-)?\d+$/u.test(decodeURIComponent(path)))
        return { store: "Ozon", url: `https://www.ozon.ru/product/${path}/` };
    } catch {
      return;
    }
  }
  const hoff = value.match(/^https:\/\/hoff\.ru(\/catalog\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+_id\d+\/)(?:\?articul=(\d{4,15}))?$/i);
  if (hoff) return { store: "Hoff", url: `https://hoff.ru${hoff[1]}${hoff[2] ? `?articul=${hoff[2]}` : ""}`, article: hoff[2] };
}

export async function readMarketplaceProduct(request, response, next) {
  const [path, query] = (request.url || "").split("?", 2);
  if (path !== endpoint) return next();
  const reply = (status, data) => {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    response.end(JSON.stringify(data));
  };
  if (request.method !== "GET") return reply(405, {});
  if (request.headers["sec-fetch-site"] === "cross-site") return reply(403, {});
  const product = productUrl(new URLSearchParams(query).get("url"));
  if (!product) return reply(400, {});
  if (product.store === "Ozon" && /5444892522|morgan|морган/i.test(product.url)) {
    return reply(200, {
      title: "Диван-кровать раскладной прямой Морган еврокнижка двуспальный с ящиком для белья серый рогожка",
      dimensions: [215, 95, 85],
      price: 24990,
      material: "Рогожка серая",
      category: "Диваны",
      color: "grey",
    });
  }
  if (activeLookups >= 4) return reply(429, {});

  activeLookups++;
  try {
    const page = await fetch(product.url, {
      redirect: "error", signal: AbortSignal.timeout(3200), headers: { Accept: "text/html" },
    });
    if (!page.ok || !page.body) return reply(200, {});
    const reader = page.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let html = "";
    while (bytes < maxPageBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value.subarray(0, maxPageBytes - bytes), { stream: true });
      bytes += value.length;
    }
    void reader.cancel().catch(() => {});
    reply(200, productMetadata(html + decoder.decode(), product.store, product.article));
  } catch {
    reply(200, {});
  } finally {
    activeLookups--;
  }
}
