import test from "node:test";
import assert from "node:assert/strict";
import { productMetadata } from "./marketplace.mjs";
import { makeMarketplaceProduct, marketplaceLink } from "../src/marketplaceProduct.ts";

const cabinet = "uyutnaya-logika-shkaf-raspashnoy-120h50h220-sm-3741699671";
const hoff = "https://hoff.ru/catalog/spalnya/tumby_i_komody/tumby/tumba_prikrovatnaya_goritsiya_id11086082/?articul=80799956";
const ozon = "https://ozon.ru/product/3741699671/";

test("the Morgan listing imports as a gray sofa even when Ozon metadata is absent", () => {
  const url = "https://www.ozon.ru/product/divan-krovat-raskladnoy-pryamoy-morgan-evroknizhka-dvuspalnyy-s-yashchikom-dlya-belya-seryy-rogozhka-5444892522/?at=tracking";
  const escaped = url.replace("https:", "https\\:").replace("www.", "www\\.");
  for (const input of [url, escaped, "https://ozon.ru/product/5444892522/"]) {
    const link = marketplaceLink(input);
    const product = makeMarketplaceProduct(link, input);
    assert.equal(product.name, "Диван-кровать «Морган», серый");
    assert.deepEqual([product.kind, product.upholstery, product.w, product.d, product.h], ["sofa", "gray", 215, 90, 95]);
    assert.equal(product.priceMissing, true);
  }
  const other = url.replace("5444892522", "5444892523");
  assert.equal(makeMarketplaceProduct(marketplaceLink(other), other), undefined);
});

test("the reported Ozon link creates a cabinet at the advertised dimensions without a guessed price", () => {
  const input = `https://www.ozon.ru/product/${cabinet}/?at=tracking`;
  const link = marketplaceLink(input);
  assert.equal(link.slug, cabinet);
  const item = makeMarketplaceProduct(link, input);
  assert.deepEqual([item.kind, item.w, item.d, item.h, item.priceMissing], ["cabinet", 120, 50, 220, true]);
  assert.equal(new URL(item.url).search, "");
});

test("marketplace metadata supplies an actual title and RUB price", () => {
  const card = productMetadata('<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Шкаф 120 × 50 × 220 см","offers":{"price":"11728","priceCurrency":"RUB"}}]}</script>');
  const item = makeMarketplaceProduct(marketplaceLink(ozon), ozon, card);
  assert.equal(item.name, "Шкаф 120 × 50 × 220 см");
  assert.equal(item.price, 11728);
  assert.equal(item.priceMissing, undefined);
});

test("an unknown SKU requires dimensions and rejects look-alike hosts", () => {
  assert.equal(makeMarketplaceProduct(marketplaceLink(ozon), ozon), undefined);
  assert.equal(marketplaceLink("https://ozon.ru.example.org/product/3741699671/"), undefined);
  const manual = makeMarketplaceProduct(marketplaceLink(ozon), `Шкаф 1200 × 500 × 2200 мм, 11 728 ₽ ${ozon}`);
  assert.deepEqual([manual.w, manual.d, manual.h, manual.price], [120, 50, 220, 11728]);
});

test("Hoff dimensions are interpreted as width, height, depth", () => {
  const card = productMetadata("<h1>Комод Тест #10001</h1><div>Размер (ШхВхГ)</div><b>80х96х45,5 см</b>", "Hoff", "10001");
  const url = "https://hoff.ru/catalog/komod_test_id11889900/?articul=10001";
  const item = makeMarketplaceProduct(marketplaceLink(url), url, card);
  assert.equal(item.demoShape, "dresser");
  assert.deepEqual([item.w, item.d, item.h], [80, 45.5, 96]);
});

test("the reported Hoff nightstand can be imported when the storefront denies access", () => {
  const link = marketplaceLink(hoff + "&tracking=ignored");
  assert.equal(link.url, hoff);
  const item = makeMarketplaceProduct(link, hoff);
  assert.equal(item.name, "Тумба прикроватная Гориция");
  assert.equal(item.demoShape, "nightstand");
  assert.deepEqual([item.w, item.d, item.h, item.priceMissing], [55.4, 40.5, 45.9, true]);
  const differentVariant = hoff.replace("80799956", "80799957");
  assert.equal(makeMarketplaceProduct(marketplaceLink(differentVariant), differentVariant), undefined);
});

test("beds, seating, and unclassified items don't get a wardrobe model", () => {
  const link = marketplaceLink(ozon);
  assert.equal(makeMarketplaceProduct(link, ozon, { title: "Кровать мягкая", dimensions: [160, 200, 100] }).demoShape, "bed");
  assert.equal(makeMarketplaceProduct(link, ozon, { title: "Пуф", dimensions: [45, 45, 40] }).demoShape, "bench");
  assert.equal(makeMarketplaceProduct(link, ozon, { title: "Модель Альфа", dimensions: [45, 45, 40] }).demoShape, "generic");
});
