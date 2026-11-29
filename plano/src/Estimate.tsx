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
import { useState, type ReactNode } from "react";
import { ProductPhoto } from "./ProductView";
import { Num } from "./Sidebar";
import { money, priceLabel, size, type Item, type Project } from "./model";
import { rotateOnPlan } from "./geometry/rotateOnPlan";
type Props = {
  p: Project;
  selected: string;
  select: (id: string) => void;
  patch: (u: Partial<Project>) => void;
  change: (id: string, u: Partial<Item>) => void;
  actions: ReactNode;
};
export default function Estimate({
  p,
  selected,
  select,
  patch,
  change,
  actions,
}: Props) {
  const [rotationWarning, setRotationWarning] = useState("");
  const [edit, setEdit] = useState(false),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0),
    hasMissingPrices = p.items.some((item) => !item.owned && item.priceMissing),
    percent = Math.round((total / p.budget) * 100),
    over = total > p.budget,
    i = p.items.find((a) => a.id === selected);
  const bounds = i && size(i);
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
          {over ? "Перерасход" : hasMissingPrices ? "Учтены только известные цены" : "В рамках бюджета"}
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
                      <ProductPhoto p={a}/>
                    </span>
                    <span>
                      <strong>{a.name}</strong>
                      <small>{a.owned ? "Собственный предмет" : a.shop}</small>
                    </span>
                    <b>{priceLabel(a)}</b>
                  </button>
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
        {actions}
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
      {i && bounds && (
        <section className="inspector panel" id="selected-item-inspector" tabIndex={-1} aria-label="Инспектор объекта">
          <h2>
            <Settings2 />
            Инспектор объекта
          </h2>
          <h3>{i.name}</h3>
          {!i.owned ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "8px 0 12px", background: "var(--raised, #f8f7f0)", padding: "10px 12px", borderRadius: 8, border: "1px solid var(--rule, #e5e0cf)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--muted, #63695d)" }}>Габариты (фиксированы):</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{i.w} × {i.d} × {i.h} см</span>
              </div>
              {i.priceMissing ? (
                <Num label="Указать цену, ₽" value={i.price} onChange={(price) => change(i.id, { price, priceMissing: false })} />
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--muted, #63695d)" }}>Цена:</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "var(--ink, #253b24)" }}>{priceLabel(i)}</span>
                </div>
              )}
              <small style={{ fontSize: 11, color: "var(--muted, #7a8275)" }}>🔒 Каталог {i.shop || "Ozon / Hoff"}</small>
            </div>
          ) : (
            <div className="triple">
              <Num label="Ш, см" value={i.w} min={10} max={2000} onChange={(w) => change(i.id, { w })} />
              <Num label="Г, см" value={i.d} min={10} max={2000} onChange={(d) => change(i.id, { d })} />
              <label className="field">
                Цена, ₽
                <input disabled value="0 ₽ (Имеющаяся)" />
              </label>
            </div>
          )}
          <div className="mobile-item-position">
            <Num label="X, см" value={i.x} min={0} max={Math.max(0, p.w - bounds.w)}
              disabled={i.locked || bounds.w > p.w} onChange={(x) => change(i.id, { x })} />
            <Num label="Y, см" value={i.y} min={0} max={Math.max(0, p.d - bounds.d)}
              disabled={i.locked || bounds.d > p.d} onChange={(y) => change(i.id, { y })} />
          </div>
          <label className="field">
            Источник данных
            <input
              value={i.source}
              onChange={(e) => change(i.id, { source: e.target.value })}
            />
          </label>
          <p role="status" aria-live="polite">{rotationWarning}</p>
          <div className="actions small">
            <button
              disabled={i.locked}
              title="Повернуть"
              onClick={() => {
                const next = rotateOnPlan(i, p);
                setRotationWarning(next ? "" : "Для поворота не хватает места в комнате");
                if (next) change(i.id, next);
              }}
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
