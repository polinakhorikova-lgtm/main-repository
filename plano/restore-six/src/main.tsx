import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Box,
  ChevronDown,
  ChevronRight,
  HardDrive,
  Download,
  FolderClosed,
  Link2,
  Printer,
  Ruler,
  Share2,
  SquareDashed,
  X,
  Check,
  Copy,
  MessageSquare,
  ListTree,
  LayoutDashboard,
} from "lucide-react";
import Sidebar from "./Sidebar";
import Plan from "./Plan";
import Estimate from "./Estimate";
import {
  csv,
  issues,
  key,
  load,
  makeItem,
  money,
  type Project,
  type Product,
  type Item,
} from "./model";
import "./style.css";
import Showroom from "./Showroom";
import "./atelier.css";
function App() {
  const [storefront, showStorefront] = useState(
    () => !location.hash.startsWith("#plan="),
  );
  const [p, setP] = useState(load),
    [sel, select] = useState(""),
    [comment, setComment] = useState(false),
    [share, setShare] = useState(false),
    [exp, setExp] = useState(false),
    [note, setNote] = useState<{ x: number; y: number } | null>(null),
    [msg, notify] = useState(""),
    [saved, setSaved] = useState(true),
    [tab, setTab] = useState("План");
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(p));
      setSaved(true);
      if (location.hash.startsWith("#plan="))
        history.replaceState(null, "", location.pathname + location.search);
    } catch {
      setSaved(false);
    }
  }, [p]);
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(timer);
  }, [msg]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShare(false);
        setExp(false);
        setNote(null);
        setComment(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const patch = (u: Partial<Project>) => setP((prev) => ({ ...prev, ...u })),
    change = (id: string, u: Partial<Item>) =>
      setP((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === id ? { ...i, ...u, ...(!i.owned?{w:i.w,d:i.d,h:i.h}:{}) } : i)),
      }));
  function add(product: Product) {
    const a = makeItem(
      product,
      Math.round((p.w - product.w) / 2),
      Math.round((p.d - product.d) / 2),
    );
    patch({ items: [...p.items, a] });
    select(a.id);
    notify("Добавлено на план · " + a.name);
  }
  function exportFile(print = false) {
    setExp(false);
    if (p.tender) {
      const missing =
        !p.purpose.trim() ||
        !p.person.trim() ||
        !p.article.trim() ||
        p.items.some(
          (i) =>
            !i.owned &&
            (!i.supplier.trim() ||
              !/^https?:\/\/\S+$/.test(i.quote) ||
              !i.reason.trim()),
        );
      if (missing) {
        setTab("Смета");
        notify("Заполните обязательные поля закупки и ссылки на КП");
        return;
      }
    }
    if (print) window.print();
    else csv(p);
  }
  const area = ((p.w * p.d) / 10000).toLocaleString("ru-RU", {
      maximumFractionDigits: 2,
    }),
    shareURL =
      location.href.split("#")[0] +
      "#plan=" +
      encodeURIComponent(JSON.stringify(p)),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
    if (storefront)
      return (
        <Showroom
        roomWidth={p.w}
          add={add}
          plan={() => {
            showStorefront(false);
            setTab("План");
            window.scrollTo(0, 0);
          }}
        />
      );
  return (
    <>
      <header>
        <button className="sf-brand" onClick={()=>showStorefront(true)} aria-label="Перейти в витрину"><span>ф</span>форма.</button>
        <button className="to-shop" onClick={() => showStorefront(true)}>
          В витрину
        </button>

        <i className="navdivider" />
        <span className="navtitle">Планировщик интерьера</span>
        <div className="navright">
          <span className="saved">
            <HardDrive />
            {saved ? "Сохранено локально" : "Сохранение недоступно"}
          </span>
          <i className="navdivider" />
          <label className="mode">
            <select
              aria-label="Режим работы"
              value={p.tender ? "tender" : "private"}
              onChange={(e) => patch({ tender: e.target.value === "tender" })}
            >
              <option value="private">Частный заказчик</option>
              <option value="tender">Служебная закупка / Тендер</option>
            </select>
            <ChevronDown />
          </label>
        </div>
      </header>
      <main>
        <div className="breadcrumbs">
          <FolderClosed /> Проекты <ChevronRight /> <span>Квартира</span>{" "}
          <ChevronRight /> <b>Гостиная</b>
        </div>
        <div className="projectbar">
          <div>
            <h1>Гостиная</h1>
            <div className="metadata">
              <span>
                <SquareDashed />
                {area} м²
              </span>
              <i />
              <span>
                <Ruler />
                {p.w} × {p.d} см
              </span>
              <i />
              <span>
                <Box />
                {p.items.length} предм.
              </span>
            </div>
          </div>
          <div className="topactions">
            <button className="outline" onClick={() => setShare(true)}>
              <Share2 />
              Поделиться
            </button>
            <div className="exportwrap">
              <button
                className="primary"
                aria-expanded={exp}
                onClick={() => setExp(!exp)}
              >
                <Download />
                Экспорт
                <ChevronDown />
              </button>
              {exp && (
                <div className="exportmenu">
                  <button onClick={() => exportFile()}>
                    <Download />
                    Скачать смету CSV
                  </button>
                  <button onClick={() => exportFile(true)}>
                    <Printer />
                    Печать / PDF
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <nav className="mobiletabs">
          {["Каталог", "План", "Смета"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="workspace" data-tab={tab}>
          <Sidebar p={p} patch={patch} add={add} notify={notify} />
          <Plan
            p={p}
            selected={sel}
            select={select}
            change={change}
            problems={issues(p)}
            comment={comment}
            setComment={setComment}
            addPin={(x, y) => setNote({ x, y })}
          />
          <Estimate
            p={p}
            selected={sel}
            select={select}
            patch={patch}
            change={change}
          />
        </div>
        <footer>
          <span>
            <LayoutDashboard />
            Рабочее пространство
          </span>
          <span>
            <ListTree />
            Локальный проект
          </span>
        </footer>
      </main>
      {share && (
        <dialog open className="modal">
          <div className="dialogbox">
            <button
              className="close"
              title="Закрыть"
              onClick={() => setShare(false)}
            >
              <X />
            </button>
            <h2>
              <Link2 />
              Поделиться проектом
            </h2>
            <p>
              Ссылка содержит текущую версию плана. Получатель откроет
              собственную копию проекта.
            </p>
            <label className="field">
              Демо-ссылка
              <input
                readOnly
                value={shareURL}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <div className="actions">
              <button
                className="outline"
                onClick={() => {
                  setComment(true);
                  setTab("План");
                  setShare(false);
                }}
              >
                <MessageSquare />
                Заметка на плане
              </button>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareURL);
                    notify("Ссылка скопирована");
                  } catch {
                    notify("Выделите и скопируйте ссылку из поля");
                  }
                }}
              >
                <Copy />
                Копировать
              </button>
            </div>
          </div>
        </dialog>
      )}
      {note && (
        <dialog open className="modal">
          <form
            className="dialogbox"
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(
                new FormData(e.currentTarget).get("text"),
              ).trim();
              if (!text) return;
              patch({
                pins: [...p.pins, { ...note, id: crypto.randomUUID(), text }],
              });
              setNote(null);
              setComment(false);
            }}
          >
            <h2>
              <MessageSquare />
              Заметка на плане
            </h2>
            <textarea
              autoFocus
              required
              name="text"
              placeholder="Проверить розетку за шкафом"
            />
            <div className="actions">
              <button
                type="button"
                className="outline"
                onClick={() => setNote(null)}
              >
                Отмена
              </button>
              <button className="primary">Сохранить</button>
            </div>
          </form>
        </dialog>
      )}
      {msg && (
        <div role="status" className="toast">
          <Check />
          {msg}
        </div>
      )}
      <article className="print">
        <h1>Гостиная · смета</h1>
        <p>
          {p.w} × {p.d} × {p.h} см · {area} м²
        </p>
        {p.tender && (
          <p>
            {p.purpose} · {p.person} · {p.article}
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th>Позиция</th>
              <th>Габариты, см</th>
              <th>Источник</th>
              <th>Стоимость</th>
              {p.tender && <th>Закупка</th>}
            </tr>
          </thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td>
                  {i.w} × {i.d} × {i.h}
                </td>
                <td>{i.owned ? "Имеющаяся мебель" : i.source}</td>
                <td>{money(i.owned ? 0 : i.price)}</td>
                {p.tender && (
                  <td>
                    {i.supplier} {i.quote} {i.reason}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Итого {money(total)}</h2>
        <p>Бюджет {money(p.budget)}</p>
      </article>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
