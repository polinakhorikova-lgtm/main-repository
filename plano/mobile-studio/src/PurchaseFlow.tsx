import { useState, type FormEvent } from "react";
import {
  dimensions,
  issues,
  money,
  size,
  type Item,
  type Kind,
  type Product,
  type Project,
} from "./model";
import {
  buildOptions,
  defaultRules,
  labels,
  sum,
  validLink,
  type Need,
  type Option,
  type PurchaseProject,
  type Rules,
} from "./purchaseOptions";
import "./purchase.css";

function UsedOffer({ onSave }: { onSave: (v: Product) => void }) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      data = new FormData(f);
    const str = (k: string) => String(data.get(k) || "").trim();
    if (
      !validLink(str("url")) ||
      !str("seller") ||
      !str("name") ||
      !str("material")
    ) {
      setError("Укажите продавца, название, материал и ссылку на объявление.");
      return;
    }
    onSave({
      kind: str("kind") as Kind,
      name: str("name"),
      w: +str("w"),
      d: +str("d"),
      h: +str("h"),
      price: +str("price"),
      material: str("material"),
      shop: str("seller"),
      type: "Б/у",
      url: str("url"),
      sourceUrl: str("url"),
    });
    f.reset();
    setError("");
  }
  return (
    <details className="pf-details" open>
      <summary>Добавить объявление</summary>
      <form className="pf-fields" onSubmit={submit}>
        <label>
          Категория
          <select name="kind">
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {[
          ["name", "Название"],
          ["seller", "Продавец"],
          ["url", "Ссылка на объявление"],
          ["material", "Материал"],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input required name={k} type={k === "url" ? "url" : "text"} />
          </label>
        ))}
        {[
          ["w", "Ширина, см"],
          ["d", "Глубина, см"],
          ["h", "Высота, см"],
          ["price", "Цена, ₽"],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input required name={k} type="number" step="any" min="0.01" />
          </label>
        ))}
        <button type="submit">Сохранить объявление</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
function Preview({ option, p }: { option: Option; p: Project }) {
  const min = Math.max(p.w, p.d) / 140;
  return (
    <svg
      className="pf-preview"
      viewBox={`0 0 ${p.w} ${p.d}`}
      role="img"
      aria-label="Предварительная расстановка в комнате"
    >
      <rect
        width={p.w}
        height={p.d}
        fill="#f6f2e8"
        stroke="#9c9888"
        strokeWidth={4 * min}
      />
      {option.items.map((i) => {
        const s = size(i);
        return (
          <rect
            key={i.id}
            x={i.x}
            y={i.y}
            width={s.w}
            height={s.d}
            rx={min * 2}
            fill={i.locked ? "#626d67" : i.owned ? "#c9a988" : "#86a299"}
            stroke="#5d6761"
            strokeWidth={min}
          >
            <title>{i.name}</title>
          </rect>
        );
      })}
    </svg>
  );
}
function ManualLayout({
  items,
  change,
}: {
  items: Item[];
  change: (
    id: string,
    coords: Partial<Pick<Item, "x" | "y" | "angle">>,
  ) => void;
}) {
  const movable = items.filter((i) => !i.locked);
  const [active, setActive] = useState("");
  const selected = movable.find((i) => i.id === active) || movable[0];
  if (!selected) return null;
  return (
    <details className="pf-details">
      <summary>Поправить расстановку вручную</summary>
      <label>
        Предмет
        <select value={selected.id} onChange={(e) => setActive(e.target.value)}>
          {movable.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
      <div className="pf-fields">
        {(["x", "y"] as const).map((axis) => (
          <label key={axis}>
            {axis === "x" ? "От левой стены" : "От верхней стены"}, см
            <input
              type="number"
              step="any"
              value={selected[axis]}
              onChange={(e) =>
                change(selected.id, { [axis]: Number(e.target.value) })
              }
            />
          </label>
        ))}
        <label>
          Поворот
          <select
            value={selected.angle}
            onChange={(e) =>
              change(selected.id, { angle: Number(e.target.value) })
            }
          >
            {[...new Set([0, 90, 180, 270, selected.angle])]
              .sort((a, b) => a - b)
              .map((a) => (
                <option value={a} key={a}>
                  {a}°
                </option>
              ))}
          </select>
        </label>
      </div>
    </details>
  );
}
export default function PurchaseFlow({
  p,
  patch,
}: {
  p: Project;
  patch: (u: Partial<Project>) => void;
}) {
  const rules = (p as PurchaseProject).purchaseRules || defaultRules(p);
  const [result, setResult] = useState<{
    stamp: string;
    options: Option[];
  } | null>(null);
  const [quotes, setQuotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [nextKind, setNextKind] = useState<Kind>("chair");
  const stamp = JSON.stringify([p.w, p.d, p.h, p.budget, p.items, rules]);
  const options = result?.stamp === stamp ? result.options : [];
  const update = (u: Partial<Rules>) => {
    const patchData: Partial<PurchaseProject> = {
      purchaseRules: { ...rules, ...u },
    };
    if (u.mode) patchData.tender = u.mode === "Тендер";
    patch(patchData);
    setNotice("");
  };
  const changeNeed = (kind: Kind, u: Partial<Need>) =>
    update({
      needs: rules.needs.map((n) => (n.kind === kind ? { ...n, ...u } : n)),
    });
  const availableKinds = (Object.keys(labels) as Kind[]).filter(
    (k) => !rules.needs.some((n) => n.kind === k),
  );
  const newKind = availableKinds.includes(nextKind)
    ? nextKind
    : availableKinds[0];
  function editOption(
    key: string,
    id: string,
    coords: Partial<Pick<Item, "x" | "y" | "angle">>,
  ) {
    setResult((old) =>
      !old || old.stamp !== stamp
        ? old
        : {
            ...old,
            options: old.options.map((o) => {
              if (o.key !== key) return o;
              const items = o.items.map((i) =>
                i.id === id && !i.locked ? { ...i, ...coords } : i,
              );
              const faults = issues({ ...p, items });
              return {
                ...o,
                items,
                conflicts: items
                  .filter((i) => faults[i.id])
                  .map((i) => i.name + " — " + faults[i.id]),
              };
            }),
          },
    );
  }
  const confirm = (o: Option) => {
    const ids = new Set(o.added.map((i) => i.id));
    const items = o.items.map((i) =>
      ids.has(i.id) && rules.mode === "Тендер"
        ? { ...i, quote: quotes[i.url].trim() }
        : i,
    );
    patch({ items, tender: rules.mode === "Тендер" });
    setResult(null);
    setNotice("Вариант применён. Расстановку можно изменить вручную на плане.");
  };
  return (
    <section className="purchase-flow" aria-label="Подбор мебели">
      <header>
        <h2>Подбор мебели</h2>
        <p>
          Укажите, что должно поместиться в комнате. Предметы на плане уже
          входят в количество.
        </p>
      </header>
      <div className="pf-fields">
        <label>
          Бюджет комнаты, ₽
          <input
            type="number"
            min="1"
            value={p.budget}
            onChange={(e) => {
              if (+e.target.value > 0) patch({ budget: +e.target.value });
            }}
          />
        </label>
        <label>
          Способ закупки
          <select
            value={rules.mode}
            onChange={(e) => update({ mode: e.target.value as Rules["mode"] })}
          >
            {["Новая", "Б/у", "Тендер"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Материал покупки
          <input
            value={rules.material}
            placeholder="Любой материал"
            onChange={(e) => update({ material: e.target.value })}
          />
        </label>
      </div>
      <p>
        Уже в смете <strong>{money(sum(p.items))}</strong>. На новые позиции
        доступно <strong>{money(Math.max(0, p.budget - sum(p.items)))}</strong>.
      </p>
      <h3>Что нужно для комнаты</h3>
      {rules.needs.map((n) => (
        <div className="pf-need" key={n.kind}>
          <div className="pf-need-title">
            <strong>{labels[n.kind]}</strong>
            <button
              type="button"
              aria-label={"Исключить категорию " + labels[n.kind]}
              onClick={() =>
                update({ needs: rules.needs.filter((v) => v.kind !== n.kind) })
              }
            >
              Исключить
            </button>
          </div>
          <div className="pf-fields">
            <label>
              Всего, шт.
              <input
                type="number"
                min="1"
                max="20"
                value={n.count}
                onChange={(e) =>
                  changeNeed(n.kind, {
                    count: Math.max(
                      1,
                      Math.min(20, Math.floor(+e.target.value)),
                    ),
                  })
                }
              />
            </label>
            <label>
              Цена за шт., до ₽
              <input
                type="number"
                min="0"
                placeholder="Без лимита"
                value={n.cap || ""}
                onChange={(e) =>
                  changeNeed(n.kind, { cap: Math.max(0, +e.target.value) })
                }
              />
            </label>
            <label>
              Ширина, до см
              <input
                type="number"
                min="0"
                placeholder="Любая"
                value={n.maxWidth || ""}
                onChange={(e) =>
                  changeNeed(n.kind, { maxWidth: Math.max(0, +e.target.value) })
                }
              />
            </label>
          </div>
        </div>
      ))}
      {newKind && (
        <div className="pf-add">
          <select
            aria-label="Добавляемая категория"
            value={newKind}
            onChange={(e) => setNextKind(e.target.value as Kind)}
          >
            {availableKinds.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              update({
                needs: [...rules.needs, { kind: newKind, count: 1, cap: 0 }],
              })
            }
          >
            Добавить категорию
          </button>
        </div>
      )}
      {rules.mode === "Б/у" && (
        <>
          <UsedOffer
            onSave={(offer) =>
              update({
                offers: [
                  ...rules.offers.filter((i) => i.url !== offer.url),
                  offer,
                ],
              })
            }
          />
          {rules.offers.map((i) => (
            <p key={i.url}>
              <a href={i.url} target="_blank" rel="noreferrer">
                {i.name}
              </a>{" "}
              · {money(i.price)} · {dimensions(i)}
            </p>
          ))}
        </>
      )}
      {rules.mode === "Тендер" && (
        <p>
          Цены продавцов служат ориентиром. Для новой закупочной позиции
          приложите ссылку на коммерческое предложение поставщика.
        </p>
      )}
      <button
        className="pf-primary"
        onClick={() => {
          setNotice("");
          setResult({ stamp, options: buildOptions(p, rules) });
        }}
      >
        Подобрать расстановку
      </button>
      {notice && <p role="status">{notice}</p>}
      {options.length > 0 && (
        <div className="pf-results">
          <h3>Варианты расстановки</h3>
          <p>
            Сначала показаны варианты, которые закрывают больше потребностей,
            затем учтены конфликты и общая стоимость. Наличие уточняйте у
            продавца.
          </p>
          {options.map((o, idx) => {
            const needsQuote =
              rules.mode === "Тендер" &&
              o.added.some((i) => !validLink(quotes[i.url] || ""));
            return (
              <article className="pf-option" key={o.key}>
                <h4>
                  {idx + 1}. {o.strategy}
                </h4>
                <Preview p={p} option={o} />
                <strong>Смета {money(o.total)}</strong>
                <p>
                  Добавится {o.added.length} шт. на {money(sum(o.added))}.{" "}
                  {o.total > p.budget
                    ? "Смета превышает бюджет."
                    : "В пределах бюджета."}
                </p>
                {!!o.added.length && (
                  <ul>
                    {o.added.map((i) => (
                      <li key={i.id}>
                        <a href={i.url} target="_blank" rel="noreferrer">
                          {i.name}
                        </a>{" "}
                        · {i.shop} · {money(i.price)} · {dimensions(i)}
                      </li>
                    ))}
                  </ul>
                )}
                {o.omitted.length > 0 && (
                  <div className="pf-caution">
                    <strong>Не удалось подобрать</strong>
                    <ul>
                      {o.omitted.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {o.conflicts.length > 0 ? (
                  <div className="pf-caution">
                    <strong>Требуют правки на плане</strong>
                    <ul>
                      {o.conflicts.map((s, k) => (
                        <li key={k}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p>Конфликтов расстановки нет.</p>
                )}
                <ManualLayout
                  items={o.items}
                  change={(id, coords) => editOption(o.key, id, coords)}
                />
                {rules.mode === "Тендер" &&
                  [...new Map(o.added.map((i) => [i.url, i])).values()].map(
                    (i) => (
                      <label key={i.url}>
                        КП для «{i.name}»
                        <input
                          type="url"
                          placeholder="https://…"
                          value={quotes[i.url] || ""}
                          onChange={(e) =>
                            setQuotes({ ...quotes, [i.url]: e.target.value })
                          }
                        />
                      </label>
                    ),
                  )}
                <button
                  type="button"
                  disabled={
                    needsQuote || (o.total > p.budget && o.added.length > 0)
                  }
                  onClick={() => confirm(o)}
                >
                  Применить вариант
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
