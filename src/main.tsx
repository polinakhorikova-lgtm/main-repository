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
const Showroom = React.lazy(() => import("./Showroom"));
const Apartment = React.lazy(() => import("./Apartment"));
const Landing = React.lazy(() => import("./Landing"));
import type { ApartmentDoc } from "./Apartment";
import { propose } from "./arrangement";
import "./atelier.css";

import "./theme.css";
import ThemeToggle from "./ThemeToggle";

class AppBoundary extends React.Component<
  React.PropsWithChildren,
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("Forma failed to render", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="startup-error" role="alert">
        <h1>Не удалось открыть Forma</h1>
        <p>{this.state.error.message}</p>
        <button onClick={() => location.reload()}>Перезагрузить страницу</button>
      </main>
    );
  }
}

function App() {
  const [landing, setLanding] = useState(() => !location.hash.startsWith("#plan="));
  const [storefront, showStorefront] = useState(
    false,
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
  const [overview, setOverview] = useState(!location.hash.startsWith("#plan="));
  const [doc, setDoc] = useState<ApartmentDoc>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("forma-apartment") || "null");
      if (Array.isArray(saved?.rooms) && !location.hash.startsWith("#plan=")) return saved;
    } catch {}
    return {rooms:[{id:"first",name:"Гостиная",x:0,y:0,project:p}],active:"first"};
  });
  const roomName = doc.rooms.find(r => r.id === doc.active)?.name || "Комната";
  const [before, setBefore] = useState<Project | null>(null);
  const [removed, setRemoved] = useState<{item: Item; index: number; room: string} | null>(null);
  function removeItem(id: string) {
    const index = p.items.findIndex(item => item.id === id);
    if (index < 0) return;
    setRemoved({item:p.items[index], index, room:doc.active});
    setP(prev => ({...prev, items:prev.items.filter(i=>i.id!==id)}));
    setBefore(null);
    select("");
  }
  function restoreItem() {
    if (!removed || removed.room !== doc.active) return;
    setP(prev => {
      const items = [...prev.items];
      items.splice(removed.index, 0, removed.item);
      return {...prev, items};
    });
    setRemoved(null);
  }
  function saveDoc(next: ApartmentDoc) {
    setDoc(next);
    try { localStorage.setItem("forma-apartment", JSON.stringify(next)); }
    catch { notify("Не удалось сохранить квартиру на устройстве"); }
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(p));
      if (!overview) {
        const updated={...doc,rooms:doc.rooms.map(r=>r.id===doc.active?{...r,project:p}:r)};
        localStorage.setItem("forma-apartment",JSON.stringify(updated));
      }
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
    else csv({...p,name:roomName});
  }
  const area = ((p.w * p.d) / 10000).toLocaleString("ru-RU", {
      maximumFractionDigits: 2,
    }),
    shareURL =
      location.href.split("#")[0] +
      "#plan=" +
      encodeURIComponent(JSON.stringify(p)),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
    if (landing) return <Landing onStart={()=>setLanding(false)} />;
    if (overview) return <div className="overview-shell"><header className="overview-nav"><div className="future-brand"><span>Ф</span><strong>ФОРМА</strong><small>планировщик комнаты</small></div><div className="overview-status"><i /> проект хранится на устройстве</div></header><Apartment doc={doc} onChange={saveDoc} openRoom={id=>{
      const room=doc.rooms.find(r=>r.id===id);
      if(room){saveDoc({...doc,active:id});setP(room.project);setBefore(null);select("");setOverview(false);}
    }}/></div>;
    if (storefront)
      return (
        <Showroom
          roomWidth={p.w} roomName={roomName}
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
          <ChevronRight /> <b>{roomName}</b>
        </div>
        <div className="projectbar">
          <div>
            <h1>{roomName}</h1><button className="outline" onClick={()=>{saveDoc({...doc,rooms:doc.rooms.map(r=>r.id===doc.active?{...r,project:p}:r)});setOverview(true)}}>К плану квартиры</button>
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
            <button className="outline" onClick={()=>{const result=propose(p);setBefore(p);patch({items:result.items});notify("Перемещено: "+result.moved+" · конфликтов: "+result.conflicts)}}>Предложить расстановку</button>{before && <button onClick={()=>{patch({items:before.items});setBefore(null)}}>Отменить расстановку</button>}
            <button disabled={p.tender} title={p.tender?"Обмен служебными проектами отключён":undefined} className="outline" onClick={() => setShare(true)}>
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
          <Plan removeItem={removeItem}
            p={p}
            selected={sel}
            select={select}
            change={change}
            problems={issues(p)}
            comment={comment}
            setComment={setComment}
            addPin={(x, y) => setNote({ x, y })}
          />
          <Estimate removeItem={removeItem}
            p={p}
            selected={sel}
            select={select}
            patch={patch}
            change={change}
          />
        </div>
        {removed?.room === doc.active && <div role="status" className="undo-item">Удалено: {removed.item.name} <button onClick={restoreItem}>Отменить</button></div>}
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
        <h1>{roomName} · план и смета</h1>
        <svg viewBox={`-5 -5 ${p.w+10} ${p.d+10}`} style={{width:"100%",height:"65mm"}}><rect width={p.w} height={p.d} fill="white" stroke="black"/>{p.items.map((i,j)=><g key={i.id}><rect x={i.x} y={i.y} width={i.angle%180?i.d:i.w} height={i.angle%180?i.w:i.d} fill="#dfdfd3" stroke="black"/><text x={i.x+4} y={i.y+16}>{j+1}</text></g>)}</svg>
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
            {p.items.map((i,j) => (
              <tr key={i.id}>
                <td>{j+1}. {i.name}</td>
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
if ("serviceWorker" in navigator) {
  if (import.meta.env.PROD) {
    navigator.serviceWorker.register("./sw.js").catch(console.warn);
  } else {
    navigator.serviceWorker.getRegistrations().then((registrations) =>
      Promise.all(registrations.map((registration) => registration.unregister())),
    ).catch(console.warn);
    if ("caches" in window) {
      caches.keys().then((names) =>
        Promise.all(names.filter((name) => name.startsWith("forma-")).map((name) => caches.delete(name))),
      ).catch(console.warn);
    }
  }
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeToggle />
    <AppBoundary>
      <React.Suspense fallback={<div className="startup-loading">Загрузка Forma…</div>}>
        <App />
      </React.Suspense>
    </AppBoundary>
  </React.StrictMode>,
);
