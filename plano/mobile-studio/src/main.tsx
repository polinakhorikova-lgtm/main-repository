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
import Apartment, { type ApartmentDoc } from "./Apartment";
import { propose } from "./arrangement";
import "./studio.css";
import Showroom from "./Showroom";
import "./atelier.css";
import FloorMeasure from "./FloorMeasure";
import Survey from "./Survey";
import PurchaseFlow from "./PurchaseFlow";
import { defaultRules, type PurchaseProject } from "./purchaseOptions";
import Inventory from "./Inventory";
import VoiceBrief from "./VoiceBrief";
import { downloadPlan, planImage } from "./planExport";
import { VaultGate } from "./VaultGate";
import { isVaultProtected } from "./vault";
import { flushSync } from "react-dom";
import "./guide.css";
function initialApartment(): ApartmentDoc {
  const p = load();
  return {
    active: "living",
    rooms: [
      { id: "living", name: p.name || "Гостиная", x: 0, y: 0, project: p },
    ],
  };
}
function App({
  apt,
  setApt,
  vaultPanel,
  status,
}: {
  apt: ApartmentDoc;
  setApt: React.Dispatch<React.SetStateAction<ApartmentDoc>>;
  vaultPanel: React.ReactNode;
  status: string;
}) {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => setOnline(navigator.onLine);
    window.addEventListener("online", f);
    window.addEventListener("offline", f);
    return () => {
      window.removeEventListener("online", f);
      window.removeEventListener("offline", f);
    };
  }, []);
  const [step, setStep] = useState("Замер"),
    [printImg, setPrintImg] = useState("");
  const [storefront, showStorefront] = useState(false);
  const room = apt.rooms.find((r) => r.id === apt.active) || apt.rooms[0],
    p = room.project;
  const [overview, setOverview] = useState(false),
    [draft, setDraft] = useState<{
      base: Project;
      value: ReturnType<typeof propose>;
    } | null>(null);
  const preview = draft?.base === p ? draft.value : null;
  function setP(update: (previous: Project) => Project) {
    setApt((d) => ({
      ...d,
      rooms: d.rooms.map((r) =>
        r.id === d.active ? { ...r, project: update(r.project) } : r,
      ),
    }));
  }
  const [sel, select] = useState(""),
    [comment, setComment] = useState(false),
    [share, setShare] = useState(false),
    [exp, setExp] = useState(false),
    [note, setNote] = useState<{ x: number; y: number } | null>(null),
    [msg, notify] = useState(""),
    [saved, setSaved] = useState(true),
    [tab, setTab] = useState("План");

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
  const patch = (u: Partial<Project>) => {
      const w = u.w ?? p.w,
        d = u.d ?? p.d;
      if (
        (u.w || u.d) &&
        apt.rooms.some(
          (r) =>
            r.id !== room.id &&
            room.x < r.x + r.project.w &&
            room.x + w > r.x &&
            room.y < r.y + r.project.d &&
            room.y + d > r.y,
        )
      ) {
        notify(
          "Новый размер пересекает соседнюю комнату. Измените положение на плане квартиры.",
        );
        return;
      }
      setP((prev) => ({
        ...prev,
        ...u,
        ...((u.w !== undefined && u.w !== prev.w) ||
        (u.d !== undefined && u.d !== prev.d) ||
        (u.h !== undefined && u.h !== prev.h)
          ? { verified: false }
          : {}),
      }));
    },
    change = (id: string, u: Partial<Item>) =>
      setP((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === id
            ? {
                ...i,
                ...u,
                ...((u.w !== undefined && i.w !== u.w) ||
                (u.d !== undefined && i.d !== u.d) ||
                (u.h !== undefined && i.h !== u.h) ||
                (u.price !== undefined && i.price !== u.price)
                  ? { source: "Ручная корректировка", verified: false }
                  : {}),
              }
            : i,
        ),
      }));
  function add(product: Product) {
    const a = makeItem(
      product,
      Math.round((p.w - product.w) / 2),
      Math.round((p.d - product.d) / 2),
    );
    const trial = propose({
      ...p,
      items: [...p.items.map((i) => ({ ...i, locked: true })), a],
    });
    const placed = trial.items.find((i) => i.id === a.id) || a;
    patch({ items: [...p.items, placed] });
    select(a.id);
    notify(
      trial.skipped.length
        ? "Добавлено · выберите место вручную"
        : "Добавлено на план · " + a.name,
    );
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
        setStep("План и смета");
        setTab("Смета");
        notify("Заполните обязательные поля закупки и ссылки на КП");
        return;
      }
    }
    if (print) {
      const img = new Image();
      img.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(planImage(p, room.name));
      img.onload = () => {
        flushSync(() => setPrintImg(img.src));
        window.print();
      };
      img.onerror = () => notify("Не удалось подготовить план к печати.");
    } else csv({ ...p, name: room.name });
  }
  const area = ((p.w * p.d) / 10000).toLocaleString("ru-RU", {
      maximumFractionDigits: 2,
    }),
    shareURL = isVaultProtected()
      ? ""
      : location.href.split("#")[0] +
        "#plan=" +
        encodeURIComponent(JSON.stringify({ ...p, name: room.name })),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
  if (overview)
    return (
      <div className="flat-shell">
        <div className="flat-top">
          <button
            className="sf-brand"
            onClick={() => {
              setOverview(false);
              showStorefront(true);
            }}
          >
            <span>ф</span>форма.
          </button>
          <button
            className="sf-room"
            onClick={() => {
              setOverview(false);
              showStorefront(true);
            }}
          >
            Витрина
          </button>
        </div>
        <Apartment
          doc={apt}
          onChange={setApt}
          openRoom={(id) => {
            setApt((d) => ({ ...d, active: id }));
            setOverview(false);
            showStorefront(false);
            select("");
            setStep("План и смета");
            setTab("План");
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  if (storefront)
    return (
      <Showroom
        apartment={() => setOverview(true)}
        roomName={room.name}
        roomWidth={p.w}
        add={add}
        plan={() => {
          showStorefront(false);
          setStep("План и смета");
          setTab("План");
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <>
      <header>
        <button
          className="sf-brand"
          onClick={() => showStorefront(true)}
          aria-label="Перейти в витрину"
        >
          <span>ф</span>форма.
        </button>
        <button className="to-shop" onClick={() => showStorefront(true)}>
          В витрину
        </button>
        <i className="navdivider" />
        <span className="navtitle">Планировщик интерьера</span>
        <div className="navright">
          {vaultPanel}
          <span className="saved">
            <HardDrive />
            {online ? status : "Офлайн · " + status}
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
        {!online && (
          <p role="status">
            Офлайн · план, подбор и смета доступны. Для перехода к продавцу
            потребуется сеть.
          </p>
        )}
        <div className="breadcrumbs">
          <FolderClosed /> Проекты <ChevronRight />{" "}
          <button onClick={() => setOverview(true)}>Квартира</button>{" "}
          <ChevronRight /> <b>{room.name}</b>
        </div>
        <div className="projectbar">
          <div>
            <h1>{room.name}</h1>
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
            <button
              className="outline"
              disabled={isVaultProtected()}
              title={
                isVaultProtected()
                  ? "Публичная ссылка отключена для защищённого проекта"
                  : "Поделиться комнатой"
              }
              onClick={() => setShare(true)}
            >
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
                  <button
                    onClick={() => {
                      downloadPlan(p, room.name);
                      setExp(false);
                    }}
                  >
                    <Ruler />
                    Скачать план SVG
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
        <nav className="guide-nav" aria-label="Этапы проекта">
          {["Замер", "Своя мебель", "Подбор", "План и смета"].map((s, j) => (
            <button
              key={s}
              aria-current={step === s ? "step" : undefined}
              onClick={() => {
                setStep(s);
                setDraft(null);
              }}
            >
              <span>{j + 1}</span>
              {s}
            </button>
          ))}
        </nav>
        {step === "Замер" && (
          <div className="guide-page">
            <FloorMeasure patch={patch} />
            <Survey p={p} patch={patch} />
            <label className="workverify">
              <input
                type="checkbox"
                checked={Boolean(
                  (p as Project & { verified?: boolean }).verified,
                )}
                onChange={(e) =>
                  patch({ ...p, verified: e.target.checked } as Project)
                }
              />
              Размеры комнаты проверены по замеру
            </label>
            <VoiceBrief
              apply={(r, source, raw) => {
                const rules =
                  (p as PurchaseProject).purchaseRules || defaultRules(p);
                const needs = [...rules.needs];
                if (r.sofa) {
                  const idx = needs.findIndex((n) => n.kind === "sofa");
                  const n = {
                    ...(idx >= 0
                      ? needs[idx]
                      : { kind: "sofa" as const, count: 1, cap: 0 }),
                    maxWidth: r.sofa,
                  };
                  if (idx >= 0) needs[idx] = n;
                  else needs.push(n);
                }
                patch({
                  ...(r.w && r.d ? { w: r.w, d: r.d, source } : {}),
                  ...(r.budget ? { budget: r.budget } : {}),
                  ...{ purchaseRules: { ...rules, needs } },
                });
              }}
            />
          </div>
        )}
        {step === "Своя мебель" && (
          <div className="guide-page">
            <Inventory p={p} patch={patch} />
          </div>
        )}
        {step === "Подбор" && <PurchaseFlow p={p} patch={patch} />}
        {step !== "План и смета" && (
          <div className="guide-next">
            <button
              className="primary"
              onClick={() => {
                setStep(
                  step === "Замер"
                    ? "Своя мебель"
                    : step === "Своя мебель"
                      ? "Подбор"
                      : "План и смета",
                );
                setTab("План");
              }}
            >
              {step === "Замер"
                ? "Далее · своя мебель"
                : step === "Своя мебель"
                  ? "Далее · подбор"
                  : "Открыть план и смету"}
            </button>
          </div>
        )}
        <div style={{ display: step === "План и смета" ? "block" : "none" }}>
          <div className="work-actions">
            <button onClick={() => setOverview(true)}>
              <LayoutDashboard />
              План квартиры
            </button>
            <button
              onClick={() => {
                setDraft({ base: p, value: propose(p) });
                setStep("План и смета");
                setTab("План");
              }}
            >
              <ListTree />
              Предложить расстановку
            </button>
          </div>
          {preview && (
            <section className="layout-preview" aria-live="polite">
              <strong>Предложение для комнаты «{room.name}»</strong>
              <p>
                Перемещено: {preview.moved}. Конфликтов: {preview.conflicts}.
                Диваны и шкафы размещаются вдоль стен, столы — рядом с местом
                отдыха. Закреплённые предметы остаются на месте.
              </p>
              {preview.skipped.length > 0 && (
                <p>Не найдено места: {preview.skipped.join(", ")}.</p>
              )}
              <div className="actions">
                <button
                  className="primary"
                  disabled={!preview.moved || preview.conflicts > 0}
                  onClick={() => {
                    patch({ items: preview.items });
                    setDraft(null);
                  }}
                >
                  Применить
                </button>
                <button className="outline" onClick={() => setDraft(null)}>
                  Вернуться к моему плану
                </button>
              </div>
            </section>
          )}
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
            <Sidebar
              openApartment={() => setOverview(true)}
              p={p}
              patch={patch}
              add={add}
              notify={notify}
            />
            <Plan
              toggleGrid={() => patch({ grid: !p.grid })}
              p={preview ? { ...p, items: preview.items } : p}
              selected={sel}
              select={select}
              change={preview ? () => {} : change}
              problems={issues(preview ? { ...p, items: preview.items } : p)}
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
                  setStep("План и смета");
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
        <h1>{room.name} · смета</h1>
        <p>
          {p.w} × {p.d} × {p.h} см · {area} м²
        </p>
        {p.tender && (
          <p>
            {p.purpose} · {p.person} · {p.article}
          </p>
        )}
        {printImg && (
          <img className="printed-plan" src={printImg} alt="План расстановки" />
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
                <td>
                  {i.owned ? "Имеющаяся мебель" : i.shop + " · " + i.source}
                  {!i.owned && <div>{i.url}</div>}
                </td>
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
    <VaultGate fallback={initialApartment}>
      {(apt, setApt, vaultPanel, status) => (
        <App {...{ apt, setApt, vaultPanel, status }} />
      )}
    </VaultGate>
  </React.StrictMode>,
);
