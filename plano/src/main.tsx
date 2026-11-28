import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Box,
  ChevronDown,
  HardDrive,
  Plus,
  Download,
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
  keepInRoom,
  homepageDemo,
  minimumRoomSide,
  roomSize,
  size,
  money,
  type Project,
  type Product,
  type Item,
} from "./model";
import "./style.css";
import "./showroom.css";
import Brand from "./Brand";
import "./atelier.css";

function ChalkLettering({ children }: { children: string }) {
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, index) => (
          <React.Fragment key={index}>
            {index > 0 && " "}
            <span className="chalk-word">
              {Array.from(word, (letter, letterIndex) => <span key={letterIndex}>{letter}</span>)}
            </span>
          </React.Fragment>
        ))}
      </span>
    </>
  );
}

function App() {
  const [editor, setEditor] = useState(
    () => location.hash === "#planner" || location.hash.startsWith("#plan="),
  );
  const [p, setP] = useState(load),
    [sample, setSample] = useState(homepageDemo),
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
        history.replaceState(null, "", location.pathname + location.search + "#planner");
    } catch {
      setSaved(false);
    }
  }, [p]);
  useEffect(() => {
    function updateView() {
      setEditor(location.hash === "#planner");
      select("");
      if (location.hash !== "#about") window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", updateView);
    return () => window.removeEventListener("hashchange", updateView);
  }, []);
  useEffect(() => {
    if (editor) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastFrame = 0;
    let position = window.scrollY;
    let target = position;
    let velocity = 0;
    let swipe: {
      x: number;
      y: number;
      start: number;
      lastY: number;
      lastTime: number;
      speed: number;
      direction?: "vertical" | "horizontal";
    } | null = null;

    function scrollLimit() {
      const root = document.scrollingElement;
      return root ? Math.max(0, root.scrollHeight - root.clientHeight) : 0;
    }

    function glide(time: number) {
      const elapsed = Math.max(0, Math.min(50, time - lastFrame));
      lastFrame = time;
      const distance = target - position;
      if (Math.abs(distance) < 0.7 && Math.abs(velocity) < 0.03) {
        window.scrollTo({ top: target, behavior: "instant" });
        frame = 0;
        return;
      }
      // A critically damped spring starts and settles without a sudden jump.
      const spring = 0.014;
      const decay = Math.exp(-elapsed * spring);
      const impulse = velocity - spring * distance;
      position = target + (-distance + elapsed * impulse) * decay;
      velocity = (velocity - elapsed * spring * impulse) * decay;
      window.scrollTo({ top: position, behavior: "instant" });
      frame = requestAnimationFrame(glide);
    }

    function stopGlide() {
      cancelAnimationFrame(frame);
      frame = 0;
      velocity = 0;
    }

    function glideTo(next: number) {
      target = Math.max(0, Math.min(scrollLimit(), next));
      if (frame || Math.abs(target - window.scrollY) < 0.7) return;
      position = window.scrollY;
      velocity = 0;
      lastFrame = performance.now();
      frame = requestAnimationFrame(glide);
    }

    function onWheel(event: WheelEvent) {
      if (motion.matches || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!scrollLimit()) return;
      event.preventDefault();
      glideTo((frame ? target : window.scrollY) + event.deltaY * unit);
    }

    function startSwipe(event: TouchEvent) {
      swipe = null;
      if (motion.matches || event.touches.length !== 1 ||
        (event.target instanceof Element && event.target.closest("a, button, .plan-piece, .plan-dimension"))) return;
      stopGlide();
      const touch = event.touches[0];
      swipe = { x: touch.clientX, y: touch.clientY, start: window.scrollY, lastY: touch.clientY, lastTime: performance.now(), speed: 0 };
    }

    function moveSwipe(event: TouchEvent) {
      if (!swipe || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dy = swipe.y - touch.clientY;
      const dx = touch.clientX - swipe.x;
      if (!swipe.direction && Math.hypot(dx, dy) >= 8) {
        swipe.direction = Math.abs(dy) > Math.abs(dx) ? "vertical" : "horizontal";
      }
      if (swipe.direction !== "vertical") return;
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      swipe.speed = (swipe.lastY - touch.clientY) / Math.max(8, now - swipe.lastTime);
      swipe.lastY = touch.clientY;
      swipe.lastTime = now;
      glideTo(swipe.start + dy);
    }

    function finishSwipe(event: TouchEvent) {
      if (event.type === "touchend" && swipe?.direction === "vertical" && performance.now() - swipe.lastTime < 95) {
        glideTo(target + Math.max(-210, Math.min(210, swipe.speed * 110)));
      }
      swipe = null;
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", startSwipe, { passive: true });
    window.addEventListener("touchmove", moveSwipe, { passive: false });
    window.addEventListener("touchend", finishSwipe, { passive: true });
    window.addEventListener("touchcancel", finishSwipe, { passive: true });
    window.addEventListener("pointerdown", stopGlide);
    window.addEventListener("keydown", stopGlide);
    window.addEventListener("hashchange", stopGlide);
    motion.addEventListener("change", stopGlide);
    return () => {
      stopGlide();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", startSwipe);
      window.removeEventListener("touchmove", moveSwipe);
      window.removeEventListener("touchend", finishSwipe);
      window.removeEventListener("touchcancel", finishSwipe);
      window.removeEventListener("pointerdown", stopGlide);
      window.removeEventListener("keydown", stopGlide);
      window.removeEventListener("hashchange", stopGlide);
      motion.removeEventListener("change", stopGlide);
    };
  }, [editor]);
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
  const setRoom = editor ? setP : setSample;
  const patch = (u: Partial<Project>) => setRoom((prev) => {
      const next = { ...prev, ...u };
      if (u.w === undefined && u.d === undefined && u.h === undefined) return next;
      next.w = Math.max(minimumRoomSide(prev, "w"), roomSize(next.w));
      next.d = Math.max(minimumRoomSide(prev, "d"), roomSize(next.d));
      next.h = roomSize(next.h);
      return { ...next, items: next.items.map((item) => keepInRoom(item, next)) };
    }),
    change = (id: string, u: Partial<Item>) =>
      setRoom((prev) => ({
        ...prev,
        items: prev.items.map((i) => {
          if (i.id !== id) return i;
          const next = { ...i, ...u, ...(!i.owned ? { w: i.w, d: i.d, h: i.h } : {}) };
          const bounds = size(next);
          if ((bounds.w > prev.w || bounds.d > prev.d) && (u.angle !== undefined || u.w !== undefined || u.d !== undefined)) return i;
          return keepInRoom(next, prev);
        }),
      }));
  function add(product: Product) {
    if (product.w > p.w || product.d > p.d) {
      notify("Предмет не помещается в комнате");
      return;
    }
    const a = makeItem(
      product,
      Math.round((p.w - product.w) / 2),
      Math.round((p.d - product.d) / 2),
    );
    setP((prev) => ({ ...prev, items: [...prev.items, a] }));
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
  const planProps = {
    p: editor ? p : sample,
    patch,
    selected: sel,
    select,
    change,
    problems: editor ? issues(p) : {},
    comment,
    setComment,
    addPin: (x: number, y: number) => setNote({ x, y }),
  };
  if (!editor) {
    return (
      <div className="sf sf-home-page">
        <div className="sf-wrap sf-home">
          <div className="sf-head">
            <Brand onClick={() => window.scrollTo(0, 0)} />
            <a className="sf-room" href="#planner">
              <Plus />
              Создать комнату
            </a>
          </div>
          <main className="sf-home-main">
            <Plan {...planProps} preview comment={false} />
          </main>
        </div>
        <section className="sf-home-about" id="about">
          <div className="sf-home-about-copy">
            <h1><ChalkLettering>Планировка комнаты</ChalkLettering></h1>
            <p>Создай свою 3D-комнату, расставь мебель в удобном для тебя месте. Выгрузи смету и найди мебель подходящего размера</p>
          </div>
          <a className="sf-room sf-home-about-action" href="#planner"><Plus /> Создать комнату</a>
          <svg className="sf-home-chalk-tag" viewBox="0 0 108 40" role="img" aria-label="#хайп">
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <path strokeWidth="1.45" d="M8 15 5 35m11-21-4 21M2 22l17-1M1 29l17-1" />
              <path strokeWidth="1.7" d="M23 17q5 9 13 18m0-18q-9 13-14 18" />
              <path strokeWidth="1.5" d="M55 22c-2-8-13-6-14 4-1 8 7 12 12 5l3-8m0-6-1 13q0 4 3 5" />
              <path strokeWidth="1.7" d="M62 17q-2 17 2 17 3 0 11-16l-1 17m-9-24q1 6 6 1 1-1 1-3" />
              <path strokeWidth="1.55" d="M83 35l1-17m0 7q5-10 11-7 3 2 2 10l-1 7" />
            </g>
          </svg>
        </section>
      </div>
    );
  }
  return (
    <>
      <header>
        <Brand onClick={() => { setTab("План"); location.hash = ""; }} />
        <a className="to-shop" href="#" onClick={() => setTab("План")}>
          На главную
        </a>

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
        <nav className="mobiletabs planner-tabs" aria-label="Инструменты планировщика">
          {["План", "Каталог", "Смета"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="workspace planner-workspace" data-tab={tab}>
          <Sidebar p={p} patch={patch} add={add} notify={notify} />
          <Plan {...planProps} />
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
