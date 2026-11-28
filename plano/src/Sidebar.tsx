import { useRef, useState } from "react";
import {
  Armchair,
  Settings2,
  Search,
  SlidersHorizontal,
  Plus,
  ExternalLink,
  Sparkles,
  Mic,
  Upload,
  CheckCircle2,
} from "lucide-react";
import { ProductPhoto } from "./ProductView";
import {
  catalog,
  money,
  makeItem,
  maxRoomSize,
  minRoomSize,
  minimumRoomSide,
  type Project,
  type Product,
  type Item,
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
          if (Number.isFinite(n) && n >= min && n <= max) {
            onChange(n);
            e.target.value = String(value);
          }
          else e.target.value = String(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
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
  function parse() {
    const dims = request.match(
        /(\d+(?:[.,]\d+)?)\s*(?:м|см)?\s*(?:на|[хx×])\s*(\d+(?:[.,]\d+)?)/i,
      ),
      budget = request.match(/бюджет\D*(\d[\d\s]*)/i),
      limit = request.match(/диван[^,]*?до\s*(\d+)/i);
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
          (/бюджет\D*[\d\s]+тыс/i.test(request) ? 1000 : 1),
      );
    const words = ["диван", "стол", "кресло", "шкаф", "стеллаж"].filter((s) =>
      request.toLowerCase().includes(s),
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
    notify("Запрос обработан · подборка обновлена");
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
                min={k === "h" ? minRoomSize : minimumRoomSide(p, k)}
                max={maxRoomSize}
                onChange={(n) => patch({ [k]: n, source: "Ручной ввод" })}
              />
            ))}
          </div>
          <div className="source">
            <CheckCircle2 />
            {p.source} · Проверено
          </div>
          <button className="outline" onClick={() => file.current?.click()}>
            <Upload />
            Загрузить скан
          </button>
          <input
            ref={file}
            hidden
            type="file"
            accept=".json,.obj,image/*"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const u: Partial<Project> = {
                source: "Скан",
                w: 420,
                d: 340,
                h: 275,
              };
              if (f.name.endsWith(".json")) {
                try {
                  const r = JSON.parse(await f.text());
                  for (const k of ["w", "d", "h"] as const)
                    if (Number.isFinite(r[k]) && r[k] >= 120 && r[k] <= 2000)
                      u[k] = r[k];
                } catch {
                  notify("Не удалось прочитать JSON");
                  return;
                }
              }
              patch(u);
              notify("Демо-скан загружен");
              e.target.value = "";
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
              onClick={parse}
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
              const item: Item = {
                ...makeItem(catalog[3], 0, 0),
                name: String(f.get("name")).trim(),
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
          <div className="searchline">
            <label className="search">
              <Search />
              <input
                aria-label="Поиск мебели"
                placeholder="Поиск мебели"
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
                  ["ЛДСП", "Массив", "Металл", "Ткань"],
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
          {suggest && (
            <button className="textbtn" onClick={() => setSuggest(null)}>
              Сбросить подборку ИИ ×
            </button>
          )}
          <div className="productgrid">
            {shown.map((i) => (
              <article key={i.kind} className="product">
                <button
                  className={"productart " + i.kind}
                  onClick={() => setDetail(i)}
                  aria-label={"Характеристики · " + i.name}
                >
                  <ProductPhoto p={i}/>
                </button>
                <div className="productinfo">
                  <small>
                    {i.material} · {i.shop}
                  </small>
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
                    <button
                      className="add"
                      title={"Добавить на план · " + i.name}
                      onClick={() => add(i)}
                    >
                      <Plus />
                    </button>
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
              <ProductPhoto p={detail}/>
            </div>
            <h2>{detail.name}</h2>
            <p>
              {detail.w} × {detail.d} × {detail.h} см · {detail.material}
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
