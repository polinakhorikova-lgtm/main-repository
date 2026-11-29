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
  legacyCatalog,
  productKey,
  dimensions,
  money,
  makeItem,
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
export default function Sidebar({
  p,
  patch,
  add,
  notify,
  openApartment,
}: {
  p: Project;
  patch: (u: Partial<Project>) => void;
  add: (i: Product) => void;
  notify: (s: string) => void;
  openApartment: () => void;
}) {
  const [filters, setFilters] = useState(false),
    [query, setQuery] = useState(""),
    [mat, setMat] = useState(""),
    [type, setType] = useState(""),
    [detail, setDetail] = useState<Product | null>(null);
  const shown = catalog.filter(
    (i) =>
      (!mat || i.material === mat) &&
      (!type || i.type === type) &&
      i.name.toLowerCase().includes(query.toLowerCase()) &&
      (!filters || i.price <= p.budget),
  );
  return (
    <aside className="sidebar panel">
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
                [...new Set(catalog.map((p) => p.material))],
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
                  onChange={(e) => (set as (s: string) => void)(e.target.value)}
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
          {shown.map((i) => (
            <article key={productKey(i)} className="product">
              <button
                className={"productart " + i.kind}
                onClick={() => setDetail(i)}
                aria-label={"Характеристики · " + i.name}
              >
                <ProductPhoto p={i} />
              </button>
              <div className="productinfo">
                <small>
                  {i.material} · {i.shop}
                </small>
                <button className="productname" onClick={() => setDetail(i)}>
                  {i.name}
                </button>
                <span className="dims">{dimensions(i)}</span>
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
      {detail && (
        <dialog open className="modal">
          <div className="dialogbox">
            <div className="largeart">
              <ProductPhoto p={detail} />
            </div>
            <h2>{detail.name}</h2>
            <p>
              {dimensions(detail)} · {detail.material}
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
