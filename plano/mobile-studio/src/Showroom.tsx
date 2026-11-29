import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Armchair,
  Box,
  Camera,
  Check,
  Heart,
  House,
  Images,
  Layers,
  LayoutGrid,
  Move,
  Rotate3D,
  Scan,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { catalog, money, type Kind, type Product } from "./model";
import { ProductPhoto as Photo, Rotation } from "./ProductView";
import variantFamilies from "./variants.json";
import { flushSync } from "react-dom";
import Finishes from "./Finishes";
import { productKey, dimensions, isTerra, legacyCatalog } from "./model";
import FitStage from "./FitStage";
import "./showroom.css";

const ordered = catalog;
const hero = legacyCatalog[2];
const departments = [
  "Все",
  "Диваны",
  "Стулья и кресла",
  "Столы",
  "Хранение",
  "Свет",
  "Текстиль",
  "Ковры",
  "Растения",
  "Декор",
];
const group: Record<Kind, string> = {
  chair: "Стулья и кресла",
  sofa: "Диваны",
  table: "Столы",
  desk: "Столы",
  shelf: "Хранение",
  lamp: "Свет",
  pillow: "Текстиль",
  throw: "Текстиль",
  rug: "Ковры",
  plant: "Растения",
  vase: "Декор",
  cabinet: "Хранение",
};
const desc: Partial<Record<Kind, string>> = {
  chair:
    "Глубокая посадка, округлые подлокотники и мягкая обивка оливкового цвета.",
  sofa: "Двухместный диван с объёмными подушками и светлой обивкой.",
  table: "Круглый столик с белой столешницей на чёрных металлических ножках.",
  cabinet: "Высокий двустворчатый шкаф со светлым древесным рисунком.",
  desk: "Деревянная столешница и тонкие металлические ножки для рабочего уголка.",
  shelf: "Открытые деревянные полки для книг, растений и небольших предметов.",
};
function read<T>(key: string, value: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? value;
  } catch {
    return value;
  }
}
export default function Showroom({
  plan,
  apartment,
  roomName,
  add,
  roomWidth,
}: {
  roomWidth: number;
  plan: () => void;
  apartment: () => void;
  roomName: string;
  add: (p: Product) => void;
}) {
  const [page, setPage] = useState<"home" | "favorites" | "details" | "fit">(
      "home",
    ),
    [p, choose] = useState(ordered[0]),
    [dept, setDept] = useState("Все"),
    [query, search] = useState(""),
    [seller, setSeller] = useState("Все"),
    [filters, showFilters] = useState(false),
    [fav, favorite] = useState<string[]>(() =>
      read<string[]>("forma-likes", []).map(
        (k) => legacyCatalog.find((i) => i.kind === k)?.name || k,
      ),
    ),
    [angle, turn] = useState(45),
    [view, showModel] = useState(false),
    [backTo, remember] = useState<"home" | "favorites">("home"),
    [notice, tell] = useState("");
  const spin = useRef<{ x: number; start: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => tell(""), 3400);
    return () => clearTimeout(t);
  }, [notice]);
  const variants = Object.values(variantFamilies).find((list) =>
    list.some((v) => v.sku === p.sku),
  ) as Product[] | undefined;
  const top = () => window.scrollTo(0, 0);
  function navigate(next: typeof page) {
    const update = () => {
      flushSync(() => setPage(next));
      top();
    };
    if (
      document.startViewTransition &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      document.startViewTransition(update);
    else update();
  }
  function browse(next: "home" | "favorites") {
    navigate(next);
  }
  function detail(item: Product) {
    remember(page === "favorites" ? "favorites" : "home");
    choose(item);
    turn(item.kind === "chair" ? 45 : 26);
    showModel(false);
    navigate("details");
  }
  function like(k: string) {
    const next = fav.includes(k) ? fav.filter((x) => x !== k) : [...fav, k];
    favorite(next);
    try {
      localStorage.setItem("forma-likes", JSON.stringify(next));
    } catch {
      tell("Избранное сохранено только до закрытия страницы");
    }
  }
  function tryOn() {
    navigate("fit");
  }
  const shown = ordered.filter(
    (i) =>
      (page !== "favorites" || fav.includes(productKey(i))) &&
      (dept === "Все" || group[i.kind] === dept) &&
      (seller === "Все" || seller === i.shop) &&
      (i.name + " " + i.shop).toLowerCase().includes(query.toLowerCase()),
  );
  const shopButton = (i: Product) => (
    <span
      className={
        "market " +
        (i.shop === "Ozon" ? "ozon" : i.shop === "Авито" ? "avito" : "")
      }
    >
      <i />
      {i.shop}
    </span>
  );
  return (
    <div className="sf">
      <div className="sf-wrap">
        <div className="sf-head">
          <button className="sf-brand" onClick={() => browse("home")}>
            <span>ф</span>форма.
          </button>
          <button className="sf-room" onClick={apartment}>
            <House />
            Моя квартира
          </button>
        </div>
        {page === "home" || page === "favorites" ? (
          <>
            {page === "home" && (
              <section className="sf-hero">
                <div>
                  <span className="sf-kicker">КРЕСЛО ИЗ ПОДБОРКИ</span>
                  <h1>
                    Кресло
                    <br />
                    «Терра»
                  </h1>
                  <button className="sf-light" onClick={() => detail(hero)}>
                    Рассмотреть <ArrowUpRight />
                  </button>
                </div>
              </section>
            )}
            <div className="sf-title">
              <h2>
                {page === "favorites" ? "Избранное" : "Мебель и декор"}{" "}
                <span className="result-count">{shown.length}</span>
              </h2>
              <button
                className={"sf-round " + (filters ? "enabled" : "")}
                aria-label="Фильтр площадок"
                aria-expanded={filters}
                onClick={() => showFilters(!filters)}
              >
                <SlidersHorizontal />
              </button>
            </div>
            <label className="sf-search">
              <Search />
              <input
                placeholder="Найти мебель или магазин"
                aria-label="Поиск мебели"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {query && (
                <button aria-label="Очистить поиск" onClick={() => search("")}>
                  <X />
                </button>
              )}
            </label>
            {filters && (
              <label className="sf-filter">
                Площадка
                <select
                  value={seller}
                  onChange={(e) => setSeller(e.target.value)}
                >
                  {["Все", ...new Set(catalog.map((i) => i.shop))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="sf-chips">
              {departments.map((d) => (
                <button
                  key={d}
                  aria-pressed={dept === d}
                  onClick={() => setDept(d)}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="sf-grid">
              {shown.map((i) => (
                <article key={productKey(i)}>
                  <div className="sf-tile">
                    <button
                      className="sf-productImage"
                      aria-label={"Открыть " + i.name}
                      onClick={() => detail(i)}
                    >
                      <Photo p={i} />
                    </button>
                    <button
                      className={
                        "sf-like " +
                        (fav.includes(productKey(i)) ? "liked" : "")
                      }
                      aria-label={"В избранное · " + i.name}
                      aria-pressed={fav.includes(productKey(i))}
                      onClick={() => like(productKey(i))}
                    >
                      <Heart />
                    </button>
                  </div>
                  <div className="sf-cardinfo">
                    {shopButton(i)}
                    {!i.sku && <small>Демо</small>}
                    <button onClick={() => detail(i)}>{i.name}</button>
                    <small>{dimensions(i)}</small>
                    <b>{money(i.price)}</b>
                  </div>
                </article>
              ))}
            </div>
            {!shown.length && (
              <p className="sf-empty">
                {page === "favorites" && !fav.length
                  ? "Нажмите сердечко на понравившейся мебели."
                  : "По вашему запросу ничего не найдено."}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="sf-backrow">
              <button
                className="sf-back"
                onClick={() => {
                  page === "fit" ? navigate("details") : browse(backTo);
                  top();
                }}
              >
                <ArrowLeft />
                {page === "fit" ? "К предмету" : "В подборку"}
              </button>
              {shopButton(p)}
            </div>
            {page === "details" ? (
              <div className="sf-detail">
                <div
                  className="sf-gallery"
                  onPointerDown={(e) => {
                    spin.current = { x: e.clientX, start: angle };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (
                      spin.current &&
                      Math.abs(e.clientX - spin.current.x) > 2
                    ) {
                      showModel(true);
                      turn(
                        (spin.current.start +
                          (e.clientX - spin.current.x) * 0.85 +
                          720) %
                          360,
                      );
                    }
                  }}
                  onPointerUp={() => (spin.current = null)}
                  onPointerCancel={() => (spin.current = null)}
                >
                  {view ? <Rotation p={p} angle={angle} /> : <Photo p={p} />}
                  <button
                    className="sf-switch"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => showModel(!view)}
                  >
                    {view ? <Images /> : <Rotate3D />}
                    {view ? "Исходный вид" : "Вид 360°"}
                  </button>
                </div>
                <div className="sf-copy">
                  <h1>{p.name}</h1>
                  <strong>{money(p.price)}</strong>
                  <p>
                    {p.sku
                      ? [group[p.kind], p.finish].filter(Boolean).join(" · ")
                      : desc[p.kind]}
                  </p>
                  <div className="sf-spec">
                    <span>Ш × Г × В</span>
                    <b>{dimensions(p)}</b>
                    <span>Материал</span>
                    <b>{p.material}</b>
                  </div>
                  {p.dimensionNote && <small>{p.dimensionNote}</small>}
                  {variants && (
                    <fieldset className="seller-finishes">
                      <legend>Варианты у продавца</legend>
                      {variants.map((v) => (
                        <button
                          key={v.sku}
                          aria-pressed={p.sku === v.sku}
                          onClick={() => {
                            choose({ ...v });
                            showModel(true);
                          }}
                        >
                          <i style={{ background: v.color }} />
                          {v.finish}
                        </button>
                      ))}
                    </fieldset>
                  )}
                  <Finishes
                    product={p}
                    change={(u) => {
                      choose({
                        ...p,
                        ...u,
                        color:
                          u.color ||
                          variants?.find((v) => v.sku === p.sku)?.color ||
                          catalog.find((v) => productKey(v) === productKey(p))
                            ?.color,
                      });
                      showModel(true);
                    }}
                  />
                  <label className="sf-range">
                    {isTerra(p)
                      ? "Фотопросмотр · 8 ракурсов"
                      : "Поворот модели"}{" "}
                    <b>
                      {isTerra(p)
                        ? Math.round(angle / 45) * 45
                        : Math.round(angle)}
                      °
                    </b>
                    <input
                      type="range"
                      min="0"
                      max="360"
                      step={isTerra(p) ? 45 : 1}
                      value={angle}
                      onChange={(e) => {
                        showModel(true);
                        turn(+e.target.value);
                      }}
                    />
                  </label>
                  <button className="sf-action" onClick={tryOn}>
                    <Scan />
                    Примерить в комнате
                  </button>
                  <button
                    className="sf-secondary"
                    onClick={() => {
                      add(p);
                      plan();
                    }}
                  >
                    <Layers />В комнату «{roomName}»
                  </button>
                  <a
                    className="sf-out"
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Открыть {p.shop}
                    <ArrowUpRight />
                  </a>
                  <small>
                    {p.sku
                      ? p.shop +
                        " · артикул " +
                        p.sku +
                        ". Цена из каталога продавца на момент подборки. Визуализация приблизительная."
                      : "Демонстрационный товар. Габариты, цена и наличие — пример."}
                  </small>
                </div>
              </div>
            ) : (
              <FitStage
                p={p}
                angle={isTerra(p) ? Math.round(angle / 45) * 45 : angle}
                roomWidth={roomWidth}
                tell={tell}
                toPlan={() => {
                  add(p);
                  plan();
                }}
              />
            )}
          </>
        )}
        <div className="sf-nav">
          <button
            className={page !== "favorites" ? "current" : ""}
            onClick={() => browse("home")}
          >
            <LayoutGrid />
            Каталог
          </button>
          <button
            className={page === "favorites" ? "current" : ""}
            onClick={() => {
              setDept("Все");
              setSeller("Все");
              search("");
              browse("favorites");
            }}
          >
            <Heart />
            Избранное
          </button>
          <button onClick={apartment}>
            <House />
            Квартира
          </button>
        </div>
        {notice && (
          <div className="sf-toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
