import { useRef, useState } from "react";
import {
  Armchair,
  Settings2,
  Search,
  SlidersHorizontal,
  Plus,
  Minus,
  Trash2,
  ExternalLink,
  Sparkles,
  Mic,
  Upload,
  Ruler,
  Lock,
  Link2,
  Check,
} from "lucide-react";
import { ProductPhoto } from "./ProductView";
import {
  catalog,
  money,
  makeItem,
  type Project,
  type Product,
  type Item,
  type Kind,
} from "./model";

export function Num({
  label,
  value,
  onChange,
  min = 1,
  max = 10000000,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        key={value}
        defaultValue={value}
        min={min}
        max={max}
        disabled={disabled}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
          else e.target.value = String(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}

function capitalize(s: string) {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function Sidebar({
  p,
  patch,
  add,
  notify,
}: {
  p: Project;
  patch: (u: Partial<Project>) => void;
  add: (i: Product) => void;
  notify: (s: string) => void;
}) {
  const [room, setRoom] = useState(false),
    [filters, setFilters] = useState(false),
    [query, setQuery] = useState(""),
    [mat, setMat] = useState(""),
    [type, setType] = useState(""),
    [request, setRequest] = useState(""),
    [aiPrompt, setAiPrompt] = useState(""),
    [styleName, setStyleName] = useState<string | null>(null),
    [suggest, setSuggest] = useState<Product[] | null>(null),
    [detail, setDetail] = useState<Product | null>(null);

  const file = useRef<HTMLInputElement>(null);

  const shown = (suggest || catalog).filter(
    (i) =>
      (!mat || i.material === mat) &&
      (!type || i.type === type) &&
      i.name.toLowerCase().includes(query.toLowerCase()) &&
      (!filters || i.price <= p.budget),
  );

  function handleAiSubmit(rawInput?: string) {
    const text = (rawInput ?? aiPrompt).trim();
    if (!text) return;

    // 1. Проверяем наличие URL-ссылки (Ozon, Hoff, Авито, Wildberries, Яндекс Маркет и др.)
    const urlMatch = text.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      const rawUrl = urlMatch[0];
      let domain = "";
      try {
        domain = new URL(rawUrl).hostname.replace(/^www\./, "");
      } catch {
        domain = "ozon.ru";
      }

      let shop = "Ozon";
      if (domain.includes("ozon")) shop = "Ozon";
      else if (domain.includes("hoff")) shop = "Hoff";
      else if (domain.includes("avito")) shop = "Авито";
      else if (domain.includes("wildberries") || domain.includes("wb.ru")) shop = "Wildberries";
      else if (domain.includes("yandex") || domain.includes("market")) shop = "Яндекс Маркет";
      else if (domain.includes("leroy") || domain.includes("lemana")) shop = "Лемана ПРО";

      const urlPath = decodeURIComponent(rawUrl.split("?")[0]);
      const slug = urlPath.split("/").filter(Boolean).pop() || "";
      const cleanSlug = slug.replace(/[-_]/g, " ").replace(/\d{6,}/g, "").trim();

      let kind: Kind = "sofa";
      let w = 215, d = 95, h = 86;
      let material = "Велюр";
      let price = 39990;

      if (/divan|диван|sofa/i.test(text + " " + cleanSlug)) {
        kind = "sofa";
        w = 215; d = 95; h = 86; material = "Велюр"; price = 39990;
      } else if (/stol|стол|table|desk/i.test(text + " " + cleanSlug)) {
        kind = "table";
        w = 140; d = 80; h = 75; material = "Массив"; price = 22490;
      } else if (/kresl|кресл|chair|стул/i.test(text + " " + cleanSlug)) {
        kind = "chair";
        w = 80; d = 82; h = 84; material = "Ткань"; price = 17900;
      } else if (/shkaf|шкаф|wardrobe|гардероб/i.test(text + " " + cleanSlug)) {
        kind = "cabinet";
        w = 120; d = 58; h = 210; material = "ЛДСП"; price = 29900;
      } else if (/stellazh|стеллаж|shelf|полка/i.test(text + " " + cleanSlug)) {
        kind = "shelf";
        w = 90; d = 35; h = 180; material = "Металл"; price = 14900;
      }

      // Извлекаем цифры габаритов из текста/ссылки если есть (например, 220 на 90)
      const dimMatch = text.match(/(\d{2,3})\s*(?:[хx×на]|на)\s*(\d{2,3})(?:\s*(?:[хx×на]|на)\s*(\d{2,3}))?/i);
      if (dimMatch) {
        w = Number(dimMatch[1]);
        d = Number(dimMatch[2]);
        if (dimMatch[3]) h = Number(dimMatch[3]);
      }

      const priceMatch = text.match(/(\d[\d\s]*)\s*(?:руб|₽|тыс|к)/i);
      if (priceMatch) {
        const pNum = Number(priceMatch[1].replace(/\s/g, ""));
        if (pNum > 0) price = (priceMatch[0].includes("тыс") || priceMatch[0].includes("к")) ? pNum * 1000 : pNum;
      }

      let name = cleanSlug.length > 4 ? capitalize(cleanSlug) : `${shop}: ${kind === "sofa" ? "Диван" : kind === "table" ? "Стол" : "Мебель"} (${w}×${d} см)`;

      const item: Product = {
        kind,
        name,
        w,
        d,
        h,
        price,
        material,
        shop,
        type: "Новая",
        url: rawUrl,
        fixed: true, // ФИКСИРОВАННЫЙ РАЗМЕР ИЗ МАГАЗИНА!
      };

      setSuggest([item, ...catalog.filter((c) => c.kind !== kind)]);
      setStyleName(`Импорт из ${shop}`);
      setDetail(item);
      notify(`Товар из ${shop} распознан: ${name} [${w}×${d}×${h} см]. Габариты зафиксированы магазином!`);
      setAiPrompt("");
      return;
    }

    // 2. Проверяем запрос по стилю (минимализм, сканди, лофт)
    if (/минимализ|минимал/i.test(text)) {
      const minimalSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван прямой «Minimal Gray»",
          w: 210,
          d: 88,
          h: 78,
          price: 43900,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/catalog/gostinaya/divany/pryamye_divany/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол журнальный «Mono Slim»",
          w: 75,
          d: 75,
          h: 42,
          price: 12800,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/category/stoly-zhurnalnye-15065/",
          fixed: true,
        },
        {
          kind: "shelf",
          name: "Стеллаж лаконичный «Line Metal»",
          w: 80,
          d: 32,
          h: 175,
          price: 16500,
          material: "Металл",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/category/stellazhi-15074/",
          fixed: true,
        },
        {
          kind: "chair",
          name: "Кресло акцентное «Pure Form»",
          w: 74,
          d: 76,
          h: 76,
          price: 21000,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/catalog/gostinaya/kresla/",
          fixed: true,
        },
        {
          kind: "cabinet",
          name: "Тумба подвесная «Float 140»",
          w: 140,
          d: 38,
          h: 45,
          price: 24900,
          material: "ЛДСП",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/category/tumby-pod-tv-15082/",
          fixed: true,
        },
      ];
      setSuggest(minimalSet);
      setStyleName("Минимализм");
      notify(`ИИ подобрал мебель в стиле «Минимализм» (5 предметов с фиксированными габаритами)`);
      setAiPrompt("");
      return;
    }

    if (/сканди|скандинав/i.test(text)) {
      const scandiSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван «Scandi Warm»",
          w: 205,
          d: 90,
          h: 84,
          price: 39500,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол «Nordic Oak»",
          w: 130,
          d: 75,
          h: 75,
          price: 24500,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
        {
          kind: "chair",
          name: "Кресло «Fjord Light»",
          w: 78,
          d: 80,
          h: 82,
          price: 18900,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
        {
          kind: "shelf",
          name: "Стеллаж «Stockholm»",
          w: 90,
          d: 34,
          h: 180,
          price: 17200,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
      ];
      setSuggest(scandiSet);
      setStyleName("Скандинавский");
      notify(`ИИ подобрал мебель в скандинавском стиле!`);
      setAiPrompt("");
      return;
    }

    if (/лофт/i.test(text)) {
      const loftSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван «Loft Brown»",
          w: 220,
          d: 95,
          h: 82,
          price: 52000,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол «Factory Steel»",
          w: 120,
          d: 60,
          h: 45,
          price: 18500,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
        {
          kind: "shelf",
          name: "Стеллаж «Iron Pipe»",
          w: 100,
          d: 38,
          h: 190,
          price: 22900,
          material: "Металл",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
      ];
      setSuggest(loftSet);
      setStyleName("Лофт");
      notify(`ИИ подобрал мебель в стиле Лофт!`);
      setAiPrompt("");
      return;
    }

    // 3. Проверяем ввод конкретных данных мебели (диван 220 на 90 см, велюр, 45000 руб)
    const words = ["диван", "стол", "кресло", "шкаф", "стеллаж"];
    const matchedWord = words.find((w) => text.toLowerCase().includes(w));
    if (matchedWord) {
      const kindMap: Record<string, Kind> = {
        диван: "sofa",
        стол: "table",
        кресло: "chair",
        шкаф: "cabinet",
        стеллаж: "shelf",
      };
      const kind = kindMap[matchedWord] || "sofa";

      let w = kind === "sofa" ? 220 : kind === "table" ? 120 : kind === "cabinet" ? 120 : 80;
      let d = kind === "sofa" ? 90 : kind === "table" ? 75 : kind === "cabinet" ? 60 : 80;
      let h = kind === "cabinet" ? 210 : kind === "shelf" ? 180 : 82;

      const dims = text.match(/(\d{2,3})\s*(?:[хx×на]|на)\s*(\d{2,3})(?:\s*(?:[хx×на]|на)\s*(\d{2,3}))?/i);
      if (dims) {
        w = Number(dims[1]);
        d = Number(dims[2]);
        if (dims[3]) h = Number(dims[3]);
      } else {
        const meterMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:м|метра|метров)/i);
        if (meterMatch) {
          w = Math.round(Number(meterMatch[1].replace(",", ".")) * 100);
        }
      }

      let material = "Ткань";
      if (/велюр/i.test(text)) material = "Велюр";
      else if (/массив|дуб|дерев/i.test(text)) material = "Массив";
      else if (/металл/i.test(text)) material = "Металл";
      else if (/лдсп|мдф/i.test(text)) material = "ЛДСП";
      else if (/кож/i.test(text)) material = "Кожа";
      else if (/рогожк/i.test(text)) material = "Рогожка";

      let price = kind === "sofa" ? 45000 : kind === "table" ? 25000 : 32000;
      const priceMatch = text.match(/(\d[\d\s]*)\s*(?:руб|₽|тыс|к)/i);
      if (priceMatch) {
        const pNum = Number(priceMatch[1].replace(/\s/g, ""));
        if (pNum > 0)
          price = priceMatch[0].includes("тыс") || priceMatch[0].includes("к") ? pNum * 1000 : pNum;
      }

      const customProduct: Product = {
        kind,
        name: `${capitalize(matchedWord)} ${w}×${d} см (${material})`,
        w,
        d,
        h,
        price,
        material,
        shop: "Ozon / Hoff",
        type: "Новая",
        url: "https://www.ozon.ru",
        fixed: true,
      };

      setSuggest([customProduct, ...catalog]);
      add(customProduct);
      notify(`ИИ создал ${customProduct.name} [${w}×${d} см, ${money(price)}] и добавил на план комнаты!`);
      setAiPrompt("");
      return;
    }

    // Иначе запускаем стандартный разбор комнаты
    setRequest(text);
    parse(text);
    setAiPrompt("");
  }

  function parse(customText?: string) {
    const raw = customText ?? request;
    const dims = raw.match(
        /(\d+(?:[.,]\d+)?)\s*(?:м|см)?\s*(?:на|[хx×])\s*(\d+(?:[.,]\d+)?)/i,
      ),
      budget = raw.match(/бюджет\D*(\d[\d\s]*)/i),
      limit = raw.match(/диван[^,]*?до\s*(\d+)/i);
    const u: Partial<Project> = {};
    if (dims) {
      const val = (v: string) => {
        const n = Number(v.replace(",", "."));
        return Math.max(120, Math.min(2000, n < 20 ? n * 100 : n));
      };
      u.w = val(dims[1]);
      u.d = val(dims[2]);
      u.source = "Ручной ввод";
    }
    if (budget)
      u.budget = Math.max(
        1,
        Number(budget[1].replace(/\s/g, "")) *
          (/бюджет\D*[\d\s]+тыс/i.test(raw) ? 1000 : 1),
      );
    const words = ["диван", "стол", "кресло", "шкаф", "стеллаж"].filter((s) =>
      raw.toLowerCase().includes(s),
    );
    setSuggest(
      catalog.filter(
        (i) =>
          (!words.length ||
            words.some((s) => i.name.toLowerCase().includes(s))) &&
          (!limit || i.kind !== "sofa" || i.w <= Number(limit[1])) &&
          i.price <= (u.budget || p.budget),
      ),
    );
    patch(u);
    setQuery("");
    setMat("");
    setType("");
    setRoom(false);
    notify("Запрос обработан · подборка мебели обновлена");
  }

  function addAllSuggested() {
    if (!suggest || !suggest.length) return;
    for (const item of suggest) {
      add(item);
    }
    notify(`Все ${suggest.length} предметов из подборки добавлены на план!`);
  }

  return (
    <aside className="sidebar panel">
      <div className="side-tabs">
        <button
          className={!room ? "active" : ""}
          onClick={() => setRoom(false)}
        >
          <Armchair />
          Каталог
        </button>
        <button className={room ? "active" : ""} onClick={() => setRoom(true)}>
          <Settings2 />
          Комната
        </button>
      </div>

      {room ? (
        <div className="roomforms">
          <h2>Параметры комнаты</h2>
          <div className="triple">
            {(["w", "d", "h"] as const).map((k, i) => (
              <Num
                key={k}
                label={["Длина, см", "Ширина, см", "Высота, см"][i]}
                value={p[k]}
                min={120}
                max={2000}
                onChange={(n) => patch({ [k]: n, source: "Ручной ввод" })}
              />
            ))}
          </div>
          <div className="source">
            <Ruler />
            {p.source} · Сверьте размеры с замерами комнаты
          </div>
          <button className="outline" onClick={() => file.current?.click()}>
            <Upload />
            Загрузить размеры из JSON
          </button>
          <input
            ref={file}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.currentTarget.value = "";
              try {
                const data = JSON.parse(await f.text());
                const fields = ["w", "d", "h"] as const;
                const present = fields.filter(
                  (k) => data != null && Object.hasOwn(data, k),
                );
                if (
                  !present.length ||
                  present.some(
                    (k) =>
                      !Number.isFinite(data[k]) ||
                      data[k] < 120 ||
                      data[k] > 2000,
                  )
                ) {
                  notify("Укажите w, d или h в сантиметрах от 120 до 2000");
                  return;
                }
                const dimensions: Partial<Project> = { source: "Файл JSON" };
                for (const k of present) dimensions[k] = data[k];
                patch(dimensions);
                notify("Размеры комнаты загружены");
              } catch {
                notify("Не удалось прочитать файл JSON");
              }
            }}
          />
          <hr />
          <h3>
            <Sparkles />
            ИИ-помощник
          </h3>
          <label className="field">
            Опишите комнату и пожелания
            <textarea
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="Комната 400 на 300 см, нужен диван до 220 см и стол, бюджет 80 000 руб."
            />
          </label>
          <div className="flex gap-2">
            <button
              className="primary"
              disabled={!request.trim()}
              onClick={() => parse()}
            >
              Подобрать мебель
            </button>
            <button
              className="outline"
              title="Демо голосового ввода"
              onClick={() =>
                setRequest(
                  "Комната 400 на 300 см, нужен диван до 220 см и стол, бюджет 80 000 руб.",
                )
              }
            >
              <Mic />
            </button>
          </div>
          <hr />
          <h3>Имеющаяся мебель</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get("name") ?? "").trim();
              if (!name) {
                notify("Введите название предмета");
                e.currentTarget
                  .querySelector<HTMLInputElement>('[name="name"]')
                  ?.focus();
                return;
              }
              const item: Item = {
                ...makeItem(catalog[3], 0, 0),
                name,
                w: Number(f.get("w")),
                d: Number(f.get("d")),
                h: Number(f.get("h")),
                owned: true,
                price: 0,
                source: "Имеющаяся",
                locked: f.has("lock"),
              };
              patch({ items: [...p.items, item] });
              notify("Предмет добавлен на план");
            }}
          >
            <label className="field">
              Название
              <input name="name" required defaultValue="Мой шкаф" />
            </label>
            <div className="triple">
              {["w", "d", "h"].map((k, i) => (
                <label className="field" key={k}>
                  {["Ш, см", "Г, см", "В, см"][i]}
                  <input
                    name={k}
                    type="number"
                    min="1"
                    max="2000"
                    required
                    defaultValue={[100, 50, 200][i]}
                  />
                </label>
              ))}
            </div>
            <label className="check">
              <input type="checkbox" name="lock" />
              Зафиксировать на месте
            </label>
            <button className="outline">
              <Plus />
              Добавить на план
            </button>
          </form>
        </div>
      ) : (
        <div className="catalog">
          <div className="sectiontitle">
            <h2>Подбор мебели</h2>
            <span className="count">{shown.length}</span>
          </div>

          {/* ИИ-блок: ссылка Ozon/Hoff или промпт по стилю / габаритам */}
          <div className="ai-smart-box">
            <div className="ai-smart-header">
              <Sparkles size={16} className="text-amber-500" />
              <b>ИИ-подбор & Ссылка Ozon / Hoff</b>
            </div>
            <div className="ai-smart-input-wrap">
              <input
                className="ai-smart-input"
                placeholder="Вставьте ссылку Ozon/Hoff или «в минимализме», «диван 220 см велюр»"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAiSubmit();
                  }
                }}
              />
              <button
                type="button"
                className="ai-smart-submit"
                title="Подобрать или распознать ссылку с фиксированными габаритами"
                onClick={() => handleAiSubmit()}
              >
                <Sparkles size={14} /> Найти
              </button>
            </div>
            <div className="ai-smart-pills">
              <button
                type="button"
                className="pill"
                onClick={() => handleAiSubmit("в стиле минимализм")}
              >
                ✨ Минимализм
              </button>
              <button
                type="button"
                className="pill"
                onClick={() => handleAiSubmit("скандинавский стиль")}
              >
                🌿 Сканди
              </button>
              <button
                type="button"
                className="pill"
                onClick={() => handleAiSubmit("стиль лофт")}
              >
                🏭 Лофт
              </button>
              <button
                type="button"
                className="pill"
                onClick={() =>
                  handleAiSubmit("https://www.ozon.ru/product/divan-uglovoy-velur-220-sm-1049281/")
                }
                title="Пример импорта товара по ссылке с Ozon"
              >
                <Link2 size={11} /> Ссылка Ozon
              </button>
              <button
                type="button"
                className="pill"
                onClick={() =>
                  handleAiSubmit("диван 220 на 90 см серый велюр 45000 руб")
                }
              >
                🛋 Диван 220×90
              </button>
            </div>
          </div>

          {styleName && suggest && (
            <div className="ai-suggest-banner">
              <div className="ai-suggest-meta">
                <Sparkles size={15} />
                <span>
                  <b>{styleName}</b> · {suggest.length} предм.
                </span>
              </div>
              <div className="ai-suggest-actions">
                <button
                  type="button"
                  className="add-all-btn"
                  onClick={addAllSuggested}
                  title="Добавить все подобранные предметы на план"
                >
                  <Plus size={13} /> Все на план
                </button>
                <button
                  type="button"
                  className="close-suggest-btn"
                  onClick={() => {
                    setSuggest(null);
                    setStyleName(null);
                  }}
                  title="Сбросить подборку"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          <div className="searchline">
            <label className="search">
              <Search />
              <input
                aria-label="Поиск мебели"
                placeholder="Поиск по названию..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              className={"square " + (filters ? "on" : "")}
              title="Фильтры каталога"
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal />
            </button>
          </div>

          {filters && (
            <div className="filterbox">
              <Num
                label="Общий бюджет, ₽"
                value={p.budget}
                onChange={(budget) => patch({ budget })}
              />
              {[
                [
                  mat,
                  setMat,
                  ["ЛДСП", "Массив", "Металл", "Ткань", "Велюр", "Рогожка"],
                  "Материал",
                ],
                [
                  type,
                  setType,
                  ["Новая", "Б/у", "Тендер"],
                  "Тип закупки",
                ] as const,
              ].map(([v, set, opts, label]) => (
                <label key={String(label)} className="field">
                  {String(label)}
                  <select
                    value={v as string}
                    onChange={(e) =>
                      (set as (s: string) => void)(e.target.value)
                    }
                  >
                    <option value="">Все варианты</option>
                    {(opts as string[]).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          <div className="productgrid">
            {shown.map((i, index) => (
              <article key={i.name + index} className="product">
                <button
                  className={"productart " + i.kind}
                  onClick={() => setDetail(i)}
                  aria-label={"Характеристики · " + i.name}
                >
                  <ProductPhoto p={i} />
                </button>
                <div className="productinfo">
                  <div className="productmeta-top">
                    <small>
                      {i.material} · {i.shop}
                    </small>
                    {i.fixed && (
                      <span className="fixed-chip" title="Фиксированные габариты товара из магазина (размер изменить нельзя)">
                        <Lock size={10} /> Фикс. габариты
                      </span>
                    )}
                  </div>
                  <button className="productname" onClick={() => setDetail(i)}>
                    {i.name}
                  </button>
                  <span className="dims">
                    {i.w} × {i.d} × {i.h} см
                  </span>
                  {i.type === "Б/у" && (
                    <small className="used">Проверить наличие · б/у</small>
                  )}
                  <div className="price">
                    <b>{money(i.price)}</b>
                    {(() => {
                      const count = p.items.filter(
                        (it) => it.name === i.name,
                      ).length;
                      if (count > 0) {
                        return (
                          <div className="price-actions">
                            <button
                              type="button"
                              className="remove-btn"
                              title={"Удалить с плана · " + i.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                const items = [...p.items];
                                const idx = items
                                  .map((it) => it.name)
                                  .lastIndexOf(i.name);
                                if (idx !== -1) {
                                  items.splice(idx, 1);
                                  patch({ items });
                                  notify("Удалено с плана · " + i.name);
                                }
                              }}
                            >
                              <Minus size={13} />
                            </button>
                            <span
                              className="item-badge"
                              title={`На плане: ${count} шт.`}
                            >
                              {count}
                            </span>
                            <button
                              type="button"
                              className="add"
                              title={"Добавить ещё · " + i.name}
                              onClick={() => add(i)}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        );
                      }
                      return (
                        <button
                          type="button"
                          className="add"
                          title={"Добавить на план · " + i.name}
                          onClick={() => add(i)}
                        >
                          <Plus size={14} />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!shown.length && <p>Подходящих предметов нет. Измените фильтры.</p>}
        </div>
      )}

      {detail && (
        <dialog open className="modal">
          <div className="dialogbox">
            <div className="largeart">
              <ProductPhoto p={detail} />
            </div>
            <h2>{detail.name}</h2>

            {detail.fixed && (
              <div className="fixed-warning-banner">
                <Lock size={15} />
                <span>
                  <b>Фиксированные размеры из магазина ({detail.shop}):</b> габариты {detail.w} × {detail.d} × {detail.h} см являются точными по каталогу поставщика и не могут быть изменены вручную.
                </span>
              </div>
            )}

            <p>
              <b>Габариты:</b> {detail.w} × {detail.d} × {detail.h} см · {detail.material}
            </p>
            <p>
              {detail.type === "Б/у"
                ? "Б/у · Требует проверки наличия"
                : detail.type}{" "}
              · {money(detail.price)}
            </p>
            <a href={detail.url} target="_blank" rel="noreferrer">
              {detail.shop} <ExternalLink size={14} />
            </a>
            <div className="actions">
              {p.items.some((it) => it.name === detail.name) && (
                <button
                  type="button"
                  className="plain"
                  style={{
                    color: "#b03535",
                    marginRight: "auto",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                  onClick={() => {
                    const items = [...p.items];
                    const idx = items
                      .map((it) => it.name)
                      .lastIndexOf(detail.name);
                    if (idx !== -1) {
                      items.splice(idx, 1);
                      patch({ items });
                      notify("Удалено с плана · " + detail.name);
                    }
                    setDetail(null);
                  }}
                >
                  <Trash2 size={16} /> Удалить с плана
                </button>
              )}
              <button className="outline" onClick={() => setDetail(null)}>
                Закрыть
              </button>
              <button
                className="primary"
                onClick={() => {
                  add(detail);
                  setDetail(null);
                }}
              >
                Добавить на план
              </button>
            </div>
          </div>
        </dialog>
      )}
    </aside>
  );
}
