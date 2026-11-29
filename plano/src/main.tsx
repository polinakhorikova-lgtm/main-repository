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
  Info,
  House,
  FileSpreadsheet,
  FileText,
  Image,
} from "lucide-react";
import Sidebar from "./Sidebar";
import AiPanel from './AiPanel';
import ProjectSync, { type ProjectConnection } from './ProjectSync';
import DeveloperPlanModal from "./DeveloperPlanModal";
import Plan from "./Plan";
import Estimate from "./Estimate";
import {
  csv,
  demo,
  issues,
  key,
  makeItem,
  money,
  readShared,
  stored,
  type Project,
  type Product,
  type Item,
  type Kind,
  type DetectedRoom,
} from "./model";
import "./style.css";
import Showroom from "./Showroom";
import "./atelier.css";
const sampleKey = "forma-sample-v1";
const banner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  flexWrap: "wrap",
  margin: "0 0 12px",
  padding: "8px 10px",
  border: "1px solid #e0d7bf",
  borderRadius: 6,
  background: "#fdf8ea",
  color: "#6b5a2e",
  fontSize: 12,
};
const copyBanner: React.CSSProperties = {
  ...banner,
  borderColor: "#cfd9e6",
  background: "#f3f7fb",
  color: "#34506b",
};
function App() {
  const [showAi, setShowAi] = useState(false);
  const [showPlanUpload, setShowPlanUpload] = useState(false);
  const [pendingPlanFile, setPendingPlanFile] = useState<File | undefined>();
  const [storefront, showStorefront] = useState(
    () => !location.hash.startsWith("#plan="),
  );
  const [boot] = useState(() => {
      const shared = readShared();
      const saved = stored();
      return {
        shared: shared.project,
        broken: shared.broken,
        saved,
        sample:
          !shared.project &&
          (!saved || Boolean(localStorage.getItem(sampleKey))),
      };
    }),
    [p, setP] = useState<Project>(() => boot.shared ?? boot.saved ?? demo()),
    [sample, setSample] = useState(boot.sample),
    [copy, setCopy] = useState<"shared" | "broken" | null>(
      boot.shared ? "shared" : boot.broken ? "broken" : null,
    ),
    [kept, setKept] = useState(false),
    [sel, select] = useState(""),
    [comment, setComment] = useState(false),
    [share, setShare] = useState(false),
    [exp, setExp] = useState(false),
    [note, setNote] = useState<{ x: number; y: number } | null>(null),
    [msg, notify] = useState(""),
    [saved, setSaved] = useState(true),
    [serverProject, setServerProject] = useState<ProjectConnection>(),
    [tab, setTab] = useState("План");
  useEffect(() => {
    if (copy === "shared" && !kept) return;
    try {
      if (serverProject) {
        localStorage.setItem(serverProject.target.key, JSON.stringify({ revision: serverProject.revision, project: p }));
        setSaved(true);
        return;
      }
      localStorage.setItem(key, JSON.stringify(p));
      if (sample) localStorage.setItem(sampleKey, "1");
      else localStorage.removeItem(sampleKey);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [p, sample, copy, kept, serverProject]);
  useEffect(() => {
    if (!location.hash.startsWith("#plan=")) return;
    if (copy === "shared" && !kept) return;
    history.replaceState(null, "", location.pathname + location.search);
  }, [copy, kept]);
  useEffect(() => {
    if (copy !== "shared" || kept) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [copy, kept]);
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
        setShowPlanUpload(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const patch = (u: Partial<Project>) => {
      setSample(false);
      setP((prev) => ({ ...prev, ...u }));
    },
    change = (id: string, u: Partial<Item>) => {
      setSample(false);
      setP((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === id
            ? { ...i, ...u, ...(!i.owned ? { w: i.w, d: i.d, h: i.h } : {}) }
            : i,
        ),
      }));
    };
  function add(product: Product) {
    const a = makeItem(
      product,
      Math.round((p.w - product.w) / 2),
      Math.round((p.d - product.d) / 2),
    );
    patch({ items: [...p.items, a] });
    select(a.id);
    setTab("План");
    if (window.matchMedia("(max-width: 800px)").matches)
      requestAnimationFrame(() =>
        document.querySelector(".workspace")?.scrollIntoView({ block: "start" }),
      );
    notify("Добавлено на план · " + a.name);
  }
  function saveCopy() {
    setKept(true);
    setCopy(null);
    notify("Копия по ссылке сохранена в этом браузере");
  }
  function restoreMine() {
    const saved = stored();
    setP(saved ?? demo());
    setSample(!saved || Boolean(localStorage.getItem(sampleKey)));
    setCopy(null);
    setKept(false);
    select("");
    notify("Открыт ваш сохранённый проект");
  }
  function switchRoom(target: DetectedRoom) {
    setP((prev) => {
      const currentId = prev.selectedRoomId || prev.rooms?.find((r) => r.name === (prev.name || "Гостиная"))?.id;
      const updatedRooms = (prev.rooms || []).map((r) => {
        if (r.id === currentId || r.name === (prev.name || "Гостиная")) {
          return { ...r, items: prev.items, pins: prev.pins };
        }
        return r;
      });
      const targetRoom = updatedRooms.find((r) => r.id === target.id) || target;
      return {
        ...prev,
        name: targetRoom.name,
        w: targetRoom.w,
        d: targetRoom.d,
        h: targetRoom.h || prev.h,
        selectedRoomId: targetRoom.id,
        rooms: updatedRooms,
        items: targetRoom.items || [],
        pins: targetRoom.pins || [],
      };
    });
    notify(`Переключено на: ${target.name} (${target.w} × ${target.d} см)`);
  }
  function deleteRoom(id: string) {
    if (!p.rooms || p.rooms.length <= 1) return;
    const remaining = p.rooms.filter((r) => r.id !== id);
    const deleted = p.rooms.find((r) => r.id === id);
    if (p.selectedRoomId === id || p.name === deleted?.name) {
      const nextRoom = remaining[0];
      setP((prev) => ({
        ...prev,
        name: nextRoom.name,
        w: nextRoom.w,
        d: nextRoom.d,
        h: nextRoom.h || prev.h,
        selectedRoomId: nextRoom.id,
        rooms: remaining,
        items: nextRoom.items || [],
        pins: nextRoom.pins || [],
      }));
    } else {
      setP((prev) => ({
        ...prev,
        rooms: remaining,
      }));
    }
    notify(`Комната «${deleted?.name || ""}» удалена`);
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
    else {
      csv(p, sample);
      if (sample)
        notify("Смета примера — замените данные на свои перед закупкой");
    }
  }

  function exportExcel() {
    setExp(false);
    const total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#2B3629" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:Bold="1" ss:Size="14" ss:Color="#1A2018"/>
  </Style>
  <Style ss:ID="Total">
   <Font ss:Bold="1" ss:Color="#1A2018"/>
   <Interior ss:Color="#EAF0E8" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Number">
   <NumberFormat ss:Format="#,##0\ &quot;₽&quot;"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Смета мебели">
  <Table>
   <Column ss:Width="40"/>
   <Column ss:Width="190"/>
   <Column ss:Width="90"/>
   <Column ss:Width="110"/>
   <Column ss:Width="90"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Row>
    <Cell ss:MergeAcross="6" ss:StyleID="Title"><Data ss:Type="String">Смета комплектации — ${p.name || "Комната"} (${p.w} × ${p.d} см)</Data></Cell>
   </Row>
   <Row>
    <Cell ss:MergeAcross="6"><Data ss:Type="String">Бюджет: ${p.budget.toLocaleString("ru-RU")} ₽ | Итого к закупке: ${total.toLocaleString("ru-RU")} ₽</Data></Cell>
   </Row>
   <Row ss:Index="4" ss:StyleID="Header">
    <Cell><Data ss:Type="String">№</Data></Cell>
    <Cell><Data ss:Type="String">Наименование</Data></Cell>
    <Cell><Data ss:Type="String">Категория</Data></Cell>
    <Cell><Data ss:Type="String">Габариты (Ш×Г×В), см</Data></Cell>
    <Cell><Data ss:Type="String">Материал</Data></Cell>
    <Cell><Data ss:Type="String">Магазин / Источник</Data></Cell>
    <Cell><Data ss:Type="String">Фиксированная цена</Data></Cell>
   </Row>
   ${p.items.map((it, idx) => `
   <Row>
    <Cell><Data ss:Type="Number">${idx + 1}</Data></Cell>
    <Cell><Data ss:Type="String">${it.name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Data></Cell>
    <Cell><Data ss:Type="String">${it.kind}</Data></Cell>
    <Cell><Data ss:Type="String">${it.w} × ${it.d} × ${it.h}</Data></Cell>
    <Cell><Data ss:Type="String">${it.material || "—"}</Data></Cell>
    <Cell><Data ss:Type="String">${it.owned ? "Имеющаяся мебель" : it.shop || "Ozon / Hoff"}</Data></Cell>
    <Cell ss:StyleID="Number"><Data ss:Type="Number">${it.owned ? 0 : it.price}</Data></Cell>
   </Row>`).join("")}
   <Row ss:StyleID="Total">
    <Cell ss:MergeAcross="5"><Data ss:Type="String">ИТОГО К ОПЛАТЕ</Data></Cell>
    <Cell ss:StyleID="Number"><Data ss:Type="Number">${total}</Data></Cell>
   </Row>
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `smeta-${(p.name || "komnata").toLowerCase()}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify("Смета экспортирована в Excel (.xls / .xlsx)");
  }

  function exportPlanPng() {
    setExp(false);
    const svg = document.querySelector(".floorplan") as SVGSVGElement | null;
    if (!svg) {
      notify("План комнаты не найден");
      return;
    }
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new window.Image();
    canvas.width = 1600;
    canvas.height = 1200;
    img.onload = () => {
      if (!ctx) return;
      ctx.fillStyle = "#faf9f5";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const a = document.createElement("a");
      a.download = `plan-${(p.name || "komnata").toLowerCase()}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
      notify("План комнаты сохранён как изображение PNG");
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  }
  const area = ((p.w * p.d) / 10000).toLocaleString("ru-RU", {
      maximumFractionDigits: 2,
    }),
    shareURL =
      location.href.split("#")[0] +
      "#plan=" +
      encodeURIComponent(JSON.stringify(p)),
    total = p.items.reduce((s, i) => s + (i.owned ? 0 : i.price), 0);
  const problems = issues(p);
  const checks = [
    "Комната: " + p.w + " × " + p.d + " см.",
    "Смета: " + money(total) + ". Бюджет: " + money(p.budget) + ".",
    total > p.budget ? "Превышение бюджета: " + money(total - p.budget) + "." : "Бюджет соблюдён.",
    ...p.items.map((item) => item.name + ": " + (problems[item.id] || "проверки планировщика не выявили препятствий.")),
    "Планировщик проверяет дверь комнаты. Зона открывания створок шкафа неизвестна.",
  ].join("\n").slice(0, 12000);
    if (storefront)
      return (
        <Showroom
        roomWidth={p.w}
          add={add}
          plan={() => {
            showStorefront(false);
            setTab("План");
            window.scrollTo(0, 0);
            setShowPlanUpload(true);
          }}
          uploadPlan={(file?: File) => {
            showStorefront(false);
            setTab("План");
            window.scrollTo(0, 0);
            setPendingPlanFile(file);
            setShowPlanUpload(true);
          }}
        />
      );
  return (
    <>
      <header>
        <button className="sf-brand" onClick={()=>showStorefront(true)} aria-label="Перейти на главную"><span>ф</span>форма.</button>
        <button className="to-shop" onClick={() => showStorefront(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <House size={14} /> На главную
        </button>

        <i className="navdivider" />
        <span className="navtitle">Планировщик интерьера</span>
        <div className="navright">
          <span className="saved">
            <HardDrive />
            {copy === "shared" && !kept
              ? "Копия по ссылке · не сохранена"
              : saved
                ? "Сохранено локально"
                : "Сохранение недоступно"}
          </span>
        </div>
      </header>
      <main>
        <div className="breadcrumbs">
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => showStorefront(true)}
            title="Перейти на главную витрину"
          >
            <House size={14} /> Главная
          </button>
          <ChevronRight />
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => setShowPlanUpload(true)}
            title="Открыть чертёж и помещения квартиры"
          >
            <FolderClosed size={14} /> Квартира
          </button>
          <ChevronRight />
          <span className="breadcrumb-current">{p.name || "Гостиная"}</span>
        </div>
        <div className="projectbar">
          <div>
            <h1>{p.name || "Гостиная"}</h1>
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
            {p.rooms && p.rooms.length > 0 && (
              <div
                className="room-switcher"
                style={{
                  display: "flex",
                  gap: 8,
                  marginTop: 10,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 12, color: "#6e7568", fontWeight: 500 }}>
                  Комнаты квартиры:
                </span>
                {p.rooms.map((rm) => {
                  const isActive = p.selectedRoomId
                    ? p.selectedRoomId === rm.id
                    : p.name === rm.name;
                  return (
                    <button
                      key={rm.id}
                      type="button"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 16,
                        padding: "4px 11px",
                        fontSize: 12,
                        cursor: "pointer",
                        background: isActive ? "#38422f" : "#ffffff",
                        color: isActive ? "#ffffff" : "#2d3428",
                        border: "1px solid " + (isActive ? "#38422f" : "#ccd2c7"),
                        boxShadow: isActive ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
                        transition: "all 120ms ease",
                      }}
                      onClick={() => switchRoom(rm)}
                    >
                      <b>{rm.name}</b>
                      <span
                        style={{
                          fontSize: 11,
                          opacity: 0.85,
                          background: isActive
                            ? "rgba(255,255,255,0.2)"
                            : "#f0f2ed",
                          padding: "1px 5px",
                          borderRadius: 8,
                        }}
                      >
                        {rm.area || `${rm.w}×${rm.d}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="topactions">
            <button className="outline" aria-expanded={showAi} onClick={() => setShowAi(!showAi)}>
              <MessageSquare /> ИИ
            </button>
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
                <div className="exportmenu" style={{ minWidth: 235 }}>
                  <button onClick={() => exportExcel()}>
                    <FileSpreadsheet size={15} />
                    Смета в Excel (.xlsx / .xls)
                  </button>
                  <button onClick={() => exportFile(true)}>
                    <FileText size={15} />
                    Печать и экспорт в PDF
                  </button>
                  <button onClick={() => exportPlanPng()}>
                    <Image size={15} />
                    Изображение плана (PNG)
                  </button>
                  <button onClick={() => exportFile(false)}>
                    <Download size={15} />
                    Таблица CSV
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {copy === "shared" && (
          <p role="note" style={copyBanner}>
            <Link2 size={14} />
            <span>
              Открыта копия по ссылке. Если сохранить её в этом браузере,
              она займёт место вашего текущего проекта.
            </span>
            <span className="actions small" style={{ margin: 0 }}>
              <button
                className="primary"
                title="Заменить сохранённый проект этой копией"
                onClick={saveCopy}
              >
                Заменить мой проект копией
              </button>
              <button className="outline" onClick={restoreMine}>
                Вернуться к моему проекту
              </button>
            </span>
          </p>
        )}
        {copy === "broken" && (
          <p role="alert" style={banner}>
            <Info size={14} />
            <span>
              Ссылка на проект повреждена. Открыт ваш сохранённый проект, данные
              не изменены.
            </span>
            <span className="actions small" style={{ margin: 0 }}>
              <button className="outline" onClick={() => setCopy(null)}>
                Понятно
              </button>
            </span>
          </p>
        )}
        {sample && (
          <p role="note" style={banner}>
            <Info size={14} />
            <span>
              Демонстрационный пример — это не ваш проект. Измените размеры
              комнаты или добавьте свою мебель, чтобы начать.
            </span>
          </p>
        )}
        {showAi && <AiPanel patch={patch} checks={checks} close={() => setShowAi(false)}
          addFurniture={(furniture) => {
            const kinds: Record<string, Kind> = {
              "диван": "sofa", "стол": "table", "шкаф": "cabinet", "кресло": "chair",
              "стул": "chair", "рабочий стол": "desk", "письменный стол": "desk", "стеллаж": "shelf",
              sofa: "sofa", table: "table", cabinet: "cabinet", chair: "chair", desk: "desk", shelf: "shelf",
            };
            const category = furniture.category?.trim().toLowerCase() || "";
            const name = furniture.name?.trim();
            const { widthCm, depthCm, heightCm } = furniture.dimensions;
            if (!Object.hasOwn(kinds, category) || !name || !widthCm || !depthCm || !heightCm) return false;
            const item = makeItem({
              kind: kinds[category], name, w: widthCm, d: depthCm, h: heightCm,
              price: 0, material: furniture.material || "", shop: "", type: "Имеющаяся мебель", url: "",
            }, Math.max(0, Math.round((p.w - widthCm) / 2)), Math.max(0, Math.round((p.d - depthCm) / 2)));
            setP((prev) => ({ ...prev, items: [...prev.items, { ...item, owned: true }] }));
            select(item.id);
            setTab("План");
            return true;
          }} />}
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
            patch={patch}
            selected={sel}
            select={select}
            change={change}
            problems={problems}
            comment={comment}
            setComment={setComment}
            addPin={(x, y) => setNote({ x, y })}
            openPlanUpload={() => setShowPlanUpload(true)}
            deleteItem={(id) => {
              patch({ items: p.items.filter((item) => item.id !== id) });
              select("");
              notify("Предмет удалён с плана");
            }}
            deletePin={(id) => {
              patch({ pins: p.pins.filter((pin) => pin.id !== id) });
              notify("Заметка удалена");
            }}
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
      {showPlanUpload && (
        <DeveloperPlanModal
          project={p}
          initialFile={pendingPlanFile}
          onApply={(data) => {
            patch({
              name: data.name,
              w: data.w,
              d: data.d,
              source: data.source,
              planImage: data.planImage,
              planImageOpacity: data.planImageOpacity,
              rooms: data.rooms,
              selectedRoomId: data.selectedRoomId,
            });
            setPendingPlanFile(undefined);
          }}
          onClose={() => {
            setShowPlanUpload(false);
            setPendingPlanFile(undefined);
          }}
          notify={notify}
        />
      )}
      {msg && (
        <div role="status" className="toast">
          <Check />
          {msg}
        </div>
      )}
      <article className="print">
        <h1>{p.name || "Гостиная"} · смета</h1>
        {sample && (
          <p>
            <strong>Демонстрационный пример</strong> · данные не являются
            проектом пользователя
          </p>
        )}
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
