import {
  Wallet,
  Check,
  TriangleAlert,
  Pencil,
  ReceiptText,
  LockKeyhole,
  RotateCw,
  Trash2,
  UnlockKeyhole,
  Settings2,
} from "lucide-react";
import { useState } from "react";
import { ProductPhoto } from "./ProductView";
import Finishes from "./Finishes";
import { dimensions } from "./model";
import { Num } from "./Sidebar";
import { money, type Item, type Project } from "./model";
type Props = {
  p: Project;
  selected: string;
  select: (id: string) => void;
  patch: (u: Partial<Project>) => void;
  change: (id: string, u: Partial<Item>) => void;
};
export default function Estimate({
  p,
  selected,
  select,
  patch,
  change,
}: Props) {
  const [edit, setEdit] = useState(false),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0),
    percent = Math.round((total / p.budget) * 100),
    over = total > p.budget,
    i = p.items.find((a) => a.id === selected);
  return (
    <aside className="right">
      <section className="budget panel">
        <div className="sectiontitle">
          <h2>
            <Wallet />
            Бюджет проекта
          </h2>
          <button
            title="Изменить бюджет"
            className="plain"
            onClick={() => setEdit(!edit)}
          >
            <Pencil />
          </button>
        </div>
        <div className="bigmoney">{money(total)}</div>
        {edit ? (
          <Num
            label="Лимит, ₽"
            value={p.budget}
            onChange={(budget) => {
              patch({ budget });
              setEdit(false);
            }}
          />
        ) : (
          <p>из {money(p.budget)}</p>
        )}
        <div className={"progress " + (over ? "over" : "")}>
          <i style={{ width: Math.min(100, percent) + "%" }} />
        </div>
        <div className={"budgetstatus " + (over ? "danger" : "")}>
          {over ? <TriangleAlert /> : <Check />}
          {over ? "Перерасход" : "В рамках бюджета"}
          <b>{percent}%</b>
        </div>
        <div className="balance">
          <span>{over ? "Превышение" : "Доступно"}</span>
          <strong>{money(Math.abs(p.budget - total))}</strong>
        </div>
      </section>
      <section className="estimate panel">
        <div className="sectiontitle">
          <h2>
            <ReceiptText />
            Смета
          </h2>
          <span className="count">{p.items.length}</span>
        </div>
        {[false, true].map((owned) => (
          <div className="estgroup" key={String(owned)}>
            <h4>
              {owned ? "Имеющаяся мебель" : "К закупке"}{" "}
              <span>{p.items.filter((i) => i.owned === owned).length}</span>
            </h4>
            {p.items
              .filter((i) => i.owned === owned)
              .map((a) => (
                <div key={a.id}>
                  <button
                    className={
                      "lineitem " + (selected === a.id ? "picked" : "")
                    }
                    onClick={() => select(a.id)}
                  >
                    <span className={"miniart " + a.kind}>
                      <ProductPhoto p={a} />
                    </span>
                    <span>
                      <strong>{a.name}</strong>
                      <small>{a.owned ? "Собственный предмет" : a.shop}</small>
                    </span>
                    <b>{money(a.owned ? 0 : a.price)}</b>
                  </button>
                  {!a.owned && (
                    <div className="itemorigin">
                      <span>Наличие уточняется</span>
                      {/^https?:\/\//i.test(a.url) && (
                        <a href={a.url} target="_blank" rel="noreferrer">
                          {a.shop || "К продавцу"} ↗
                        </a>
                      )}
                    </div>
                  )}
                  {p.tender &&
                    !a.owned &&
                    (["supplier", "quote", "reason"] as const).map((k, j) => (
                      <label className="field" key={k}>
                        {["Поставщик", "Ссылка на КП", "Обоснование выбора"][j]}{" "}
                        *
                        <input
                          required
                          type={k === "quote" ? "url" : "text"}
                          value={a[k]}
                          onChange={(e) =>
                            change(a.id, { [k]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                </div>
              ))}
          </div>
        ))}
      </section>
      {p.tender && (
        <section className="inspector panel">
          <h2>Служебная закупка</h2>
          {(["purpose", "person", "article"] as const).map((k, j) => (
            <label className="field" key={k}>
              {
                [
                  "Назначение помещения",
                  "Ответственное лицо",
                  "Статья бюджета",
                ][j]
              }{" "}
              *
              <input
                required
                value={p[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
        </section>
      )}
      {i && (
        <section className="inspector panel">
          <h2>
            <Settings2 />
            Инспектор объекта
          </h2>
          <label className="field">
            Название позиции
            <input
              value={i.name}
              onChange={(e) => change(i.id, { name: e.target.value })}
            />
          </label>
          {!i.owned && (
            <p className="fixed-spec">Габариты товара · {dimensions(i)}</p>
          )}
          <Finishes product={i} change={(u) => change(i.id, u)} />
          <div className="triple">
            {(["w", "d", "h", "price"] as const).map((k, j) => (
              <label key={k} className="field">
                {["Ш, см", "Г, см", "В, см", "Цена, ₽"][j]}
                <input
                  disabled={k === "price" && i.owned}
                  step="any"
                  type="number"
                  min={k === "price" ? 0 : 1}
                  value={i[k]}
                  onChange={(e) => {
                    const n = e.target.valueAsNumber;
                    if (Number.isFinite(n) && n >= (k === "price" ? 0 : 1))
                      change(i.id, { [k]: n });
                  }}
                />
              </label>
            ))}
          </div>
          <label className="field">
            Источник данных
            <input
              value={i.source}
              onChange={(e) => change(i.id, { source: e.target.value })}
            />
          </label>
          <label className="workverify">
            <input
              type="checkbox"
              checked={Boolean((i as Item & { verified?: boolean }).verified)}
              onChange={(e) =>
                change(i.id, { ...i, verified: e.target.checked } as Item)
              }
            />
            Данные сверены
          </label>
          <div className="actions small">
            <button
              disabled={i.locked}
              title="Повернуть"
              onClick={() => change(i.id, { angle: (i.angle + 90) % 360 })}
            >
              <RotateCw />
              90°
            </button>
            <button
              title="Зафиксировать / снять фиксацию"
              onClick={() => change(i.id, { locked: !i.locked })}
            >
              {i.locked ? <LockKeyhole /> : <UnlockKeyhole />}
              {i.locked ? "Закреплён" : "Закрепить"}
            </button>
            <button
              title="Удалить"
              onClick={() => {
                patch({ items: p.items.filter((a) => a.id !== i.id) });
                select("");
              }}
            >
              <Trash2 />
            </button>
          </div>
        </section>
      )}
    </aside>
  );
}
