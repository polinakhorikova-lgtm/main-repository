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
import {ProductPhoto as Photo, Rotation} from "./ProductView";
import Brand from "./Brand";
import FitStage from "./FitStage";
import "./showroom.css";

const ordered = [
  catalog[2],
  catalog[0],
  catalog[1],
  catalog[3],
  catalog[4],
  catalog[5],
];
const departments = ["Все", "Кресла", "Диваны", "Столы", "Хранение"];
const group: Record<Kind, string> = {
  chair: "Кресла",
  sofa: "Диваны",
  table: "Столы",
  desk: "Столы",
  shelf: "Хранение",
  cabinet: "Хранение",
};
const desc: Record<Kind, string> = {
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
  uploadPlan,
  add, roomWidth,
}: {
  roomWidth:number; plan: () => void;
  uploadPlan?: (file?: File) => void;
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
    [fav, favorite] = useState<Kind[]>(() => read("forma-likes", [])),
    [angle, turn] = useState(45),
    [view, showModel] = useState(false),
    [backTo, remember] = useState<"home" | "favorites">("home"),
    [notice, tell] = useState("");
  const spin = useRef<{x:number;start:number}|null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => tell(""), 3400);
    return () => clearTimeout(t);
  }, [notice]);
  const top = () => window.scrollTo(0, 0);
  function browse(next: "home" | "favorites") {
    setPage(next);
    top();
  }
  function detail(item: Product) {
    remember(page === "favorites" ? "favorites" : "home");
    choose(item);
    turn(item.kind==="chair"?45:26);
    showModel(false);
    setPage("details");
    top();
  }
  function like(k: Kind) {
    const next = fav.includes(k) ? fav.filter((x) => x !== k) : [...fav, k];
    favorite(next);
    try {
      localStorage.setItem("forma-likes", JSON.stringify(next));
    } catch {
      tell("Избранное сохранено только до закрытия страницы");
    }
  }
  function tryOn() {
    setPage("fit");
    top();
  }
  const shown = ordered.filter(
    (i) =>
      (page !== "favorites" || fav.includes(i.kind)) &&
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
          <Brand onClick={() => browse("home")} />
          <button className="sf-room" onClick={plan}>
            <House />
            Моя комната
          </button>
        </div>
        {page === "home" || page === "favorites" ? (
          <>
            {page === "home" && (
              <section className="sf-hero">
                <div className="sf-hero-copy">
                  <h1>Спланируйте свою комнату</h1>
                  <p>
                    Задайте размеры, расставьте мебель на плане и проверьте,
                    хватит ли места для проходов.
                  </p>
                  <button className="sf-light" onClick={plan}>
                    Открыть планировщик <ArrowUpRight />
                  </button>
                </div>
                <div className="sf-hero-preview" aria-hidden="true">
                  <div className="sf-preview-scene">
                    <span className="sf-preview-width">4,2 м</span>
                    <span className="sf-preview-depth">3,4 м</span>
                    <div className="sf-preview-room">
                      <i className="sf-preview-window" />
                      <i className="sf-preview-door" />
                      <i className="sf-preview-rug" />
                      <i className="sf-preview-sofa" />
                      <i className="sf-preview-table" />
                      <i className="sf-preview-chair" />
                      <i className="sf-preview-cabinet" />
                      <i className="sf-preview-plant" />
                    </div>
                  </div>
                </div>
              </section>
            )}
            <div className="sf-title">
              <h2>{page === "favorites" ? "Избранное" : "Каталог мебели"}</h2>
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
                <article key={i.kind}>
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
                        "sf-like " + (fav.includes(i.kind) ? "liked" : "")
                      }
                      aria-label={"В избранное · " + i.name}
                      aria-pressed={fav.includes(i.kind)}
                      onClick={() => like(i.kind)}
                    >
                      <Heart />
                    </button>
                  </div>
                  <div className="sf-cardinfo">
                    {shopButton(i)}
                    <button onClick={() => detail(i)}>{i.name}</button>
                    <small>{i.w} × {i.d} × {i.h} см</small><b>{money(i.price)}</b>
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
                  page === "fit" ? setPage("details") : browse(backTo);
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
                  {view ? (
                    <Rotation p={p} angle={angle}/>
                  ) : (
                    <Photo p={p} />
                  )}
                  <button
                    className="sf-switch"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => showModel(!view)}
                  >
                    {view ? <Images /> : <Rotate3D />}
                    {view ? "Фото" : "Вид 360°"}
                  </button>
                </div>
                <div className="sf-copy">
                  <h1>{p.name}</h1>
                  <strong>{money(p.price)}</strong>
                  <p>{desc[p.kind]}</p>
                  <div className="sf-spec">
                    <span>Ш × Г × В</span>
                    <b>
                      {p.w} × {p.d} × {p.h} см
                    </b>
                    <span>Материал</span>
                    <b>{p.material}</b>
                  </div>
                  <label className="sf-range">
                    {p.kind==="chair"?"Фотопросмотр · 8 ракурсов":"Поворот модели"} <b>{p.kind==="chair"?Math.round(angle/45)*45:Math.round(angle)}°</b>
                    <input
                      type="range"
                      min="0"
                      max="360"
                      step={p.kind==="chair"?45:1}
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
                    <Layers />
                    Добавить на план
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
                    {p.shop==="Ozon"?"Габариты из карточки Ozon · артикул 1345210373. Иллюстрация и цена для примера.":"Демонстрационный товар. Габариты, цена и наличие — пример."}
                  </small>
                </div>
              </div>
            ) : (
              <FitStage p={p} angle={p.kind==="chair"?Math.round(angle/45)*45:angle} roomWidth={roomWidth} tell={tell} toPlan={()=>{add(p);plan()}}/>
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
          <button onClick={plan}>
            <House />
            Комната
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
