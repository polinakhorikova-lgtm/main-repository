import React, { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Box,
  ChevronDown,
  ChevronRight,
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
  Moon,
  Sun,
  Layers2,
  Armchair,
  Sparkles,
  ReceiptText,
  RotateCw,
  Trash2,
} from "lucide-react";
import { rotateOnPlan } from "./geometry/rotateOnPlan";
import qrcode from "qrcode-generator";
import Sidebar from "./Sidebar";
import ProjectSync, { type ProjectConnection } from './ProjectSync';
import Plan from "./Plan";
import Estimate from "./Estimate";
import {
  csv,
  purchaseShop,
  purchaseLink,
  demo,
  issues,
  key,
  makeItem,
  money,
  priceLabel,
  readShared,
  stored,
  type Project,
  type Product,
  type Item,
  type Kind,
  type DetectedRoom,
} from "./model";
import "./style.css";
import { DEFAULT_DETECTED_ROOMS } from "./planBlueprint";
import HomePage from "./HomePage";
import Brand from "./Brand";
import "./atelier.css";
import "./planner.css";
import "./theme.css";
const sampleKey = "forma-sample-v1";
const themeKey = "forma-theme";
const banner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  flexWrap: "wrap",
  margin: "0 0 12px",
  padding: "8px 10px",
  border: "1px solid var(--notice-rule, #e0d7bf)",
  borderRadius: 6,
  background: "var(--notice-surface, #fdf8ea)",
  color: "var(--notice-ink, #6b5a2e)",
  fontSize: 12,
};
const copyBanner: React.CSSProperties = {
  ...banner,
  borderColor: "var(--rule, #cfd9e6)",
  background: "var(--info-surface, #f3f7fb)",
  color: "var(--info-ink, #34506b)",
};
function App() {
  const [hash, setHash] = useState(() => location.hash);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(themeKey) === "dark";
    } catch {
      return false;
    }
  });
  const isPlanner = hash === "#create" || hash === "#planner" || hash.startsWith("#plan=");
  useLayoutEffect(() => {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(themeKey, theme);
    } catch {
      // Theme switching is still available when browser storage is blocked.
    }
  }, [dark]);
  useEffect(() => {
    function navigate() {
      const next = location.hash;
      setHash(next);
      if (next !== "#about") window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const themeAction = dark ? "Включить светлую тему" : "Включить тёмную тему";
  const themeToggle = (
    <button type="button" className="theme-toggle" aria-label={themeAction} title={themeAction} onClick={() => setDark(!dark)}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  );
  return isPlanner
    ? <Planner creating={hash === "#create"} key={hash.startsWith("#plan=") ? hash : "#planner"} themeToggle={themeToggle} />
    : <HomePage themeToggle={themeToggle} />;
}

function withRoomList(project: Project): Project {
  if (project.rooms?.length) {
    const previous = project.rooms.find(room => room.id === "room-current" && room.name === "Новая комната");
    if (!previous) return project;
    return {
      ...project,
      name: project.name === previous.name ? "Детская" : project.name,
      rooms: project.rooms.map(room => room === previous ? { ...room, name: "Детская" } : room),
    };
  }
  const name = !project.name || project.name === "Новая комната" ? "Детская" : project.name;
  const matchingRoom = DEFAULT_DETECTED_ROOMS.find(room => room.name === name);
  const current = {
    id: matchingRoom?.id ?? "room-current",
    name, w: project.w, d: project.d, h: project.h,
    items: project.items, pins: project.pins,
  };
  return {
    ...project,
    name,
    selectedRoomId: current.id,
    rooms: [current, ...DEFAULT_DETECTED_ROOMS.filter(room => room.id !== current.id && room.id !== "room-living")],
  };
}

function Planner({ themeToggle, creating }: { themeToggle: ReactNode; creating: boolean }) {
  const [boot] = useState(() => {
      const shared = readShared();
      const saved = stored();
      return {
        previousRoomKey: creating && saved ? key + "-before-create-" + crypto.randomUUID() : null,
        shared: shared.project,
        broken: shared.broken,
        saved,
        sample:
          !creating && !shared.project &&
          (!saved || Boolean(localStorage.getItem(sampleKey))),
      };
    }),
    [p, setP] = useState<Project>(() => withRoomList(creating ? {
      name: "Детская", w: 420, d: 340, h: 275, budget: 80000,
      source: "Ручной ввод", tender: false, purpose: "", person: "", article: "",
      items: [], pins: [],
    } : boot.shared ?? boot.saved ?? demo())),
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
    if (creating || (copy === "shared" && !kept)) return;
    try {
      if (serverProject) {
        localStorage.setItem(serverProject.target.key, JSON.stringify({ revision: serverProject.revision, project: p }));
        setSaved(true);
        return;
      }
      if (boot.previousRoomKey && !localStorage.getItem(boot.previousRoomKey)) {
        localStorage.setItem(boot.previousRoomKey, JSON.stringify(boot.saved));
      }
      localStorage.setItem(key, JSON.stringify(p));
      if (sample) localStorage.setItem(sampleKey, "1");
      else localStorage.removeItem(sampleKey);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [creating, boot, p, sample, copy, kept, serverProject]);
  useEffect(() => {
    if (!location.hash.startsWith("#plan=")) return;
    if (copy === "shared" && !kept) return;
    history.replaceState(null, "", location.pathname + location.search + "#planner");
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
    const fits = product.w <= p.w && product.d <= p.d;
    const fitsRotated = product.d <= p.w && product.w <= p.d;
    if (product.imported && (product.h > p.h || (!fits && !fitsRotated))) {
      notify("Товар не помещается в комнате · «" + product.name + "»");
      return false;
    }
    const a = makeItem(product, 0, 0);
    setSample(false);
    setP((previous) => {
      const rotate = (a.w > previous.w || a.d > previous.d) && a.d <= previous.w && a.w <= previous.d;
      const x = Math.round((previous.w - (rotate ? a.d : a.w)) / 2);
      const y = Math.round((previous.d - (rotate ? a.w : a.d)) / 2);
      return { ...previous, items: [...previous.items, { ...a, x, y, angle: rotate ? 90 : 0 }] };
    });
    select(a.id);
    if (tab !== "Каталог") {
      setTab("План");
      if (window.matchMedia("(max-width: 800px)").matches)
        requestAnimationFrame(() =>
          document.querySelector(".workspace")?.scrollIntoView({ block: "start" }),
        );
    }
    notify("Добавлено на план · " + a.name);
    return true;
  }
  function importProduct(product: Product) {
    setSample(false);
    setP((previous) => ({
      ...previous,
      importedProducts: [product, ...(previous.importedProducts ?? []).filter((item) => item.url !== product.url)],
    }));
  }
  function saveCopy() {
    setKept(true);
    setCopy(null);
    notify("Копия по ссылке сохранена в этом браузере");
  }
  function restoreMine() {
    const saved = stored();
    setP(withRoomList(saved ?? demo()));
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
          return { ...r, w: prev.w, d: prev.d, h: prev.h, items: prev.items, pins: prev.pins };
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
    const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const priceTotalLabel = p.items.some((i) => !i.owned && i.priceMissing) ? "Итого по известным ценам" : "Итого к закупке";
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
   <Column ss:Width="200"/>
   <Row>
    <Cell ss:MergeAcross="7" ss:StyleID="Title"><Data ss:Type="String">Смета комплектации — ${escapeXml(p.name || "Комната")} (${p.w} × ${p.d} см)</Data></Cell>
   </Row>
   <Row>
    <Cell ss:MergeAcross="7"><Data ss:Type="String">Бюджет: ${p.budget.toLocaleString("ru-RU")} ₽ | ${priceTotalLabel}: ${total.toLocaleString("ru-RU")} ₽</Data></Cell>
   </Row>
   <Row ss:Index="4" ss:StyleID="Header">
    <Cell><Data ss:Type="String">№</Data></Cell>
    <Cell><Data ss:Type="String">Наименование</Data></Cell>
    <Cell><Data ss:Type="String">Категория</Data></Cell>
    <Cell><Data ss:Type="String">Габариты (Ш×Г×В), см</Data></Cell>
    <Cell><Data ss:Type="String">Материал</Data></Cell>
    <Cell><Data ss:Type="String">Магазин / Источник</Data></Cell>
    <Cell><Data ss:Type="String">Цена</Data></Cell>
    <Cell><Data ss:Type="String">Ссылка</Data></Cell>
   </Row>
   ${p.items.map((it, idx) => `
   <Row>
    <Cell><Data ss:Type="Number">${idx + 1}</Data></Cell>
    <Cell><Data ss:Type="String">${it.name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Data></Cell>
    <Cell><Data ss:Type="String">${it.furnitureType || it.kind}</Data></Cell>
    <Cell><Data ss:Type="String">${it.w} × ${it.d} × ${it.h}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(it.material || "—")}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(purchaseShop(it))}</Data></Cell>
    ${!it.owned && it.priceMissing ? '<Cell><Data ss:Type="String">Цена не указана</Data></Cell>' : `<Cell ss:StyleID="Number"><Data ss:Type="Number">${it.owned ? 0 : it.price}</Data></Cell>`}
    <Cell${purchaseLink(it) ? ' ss:HRef="' + escapeXml(purchaseLink(it)) + '"' : ""}><Data ss:Type="String">${escapeXml(purchaseLink(it)) || "—"}</Data></Cell>
   </Row>`).join("")}
   <Row ss:StyleID="Total">
    <Cell ss:MergeAcross="5"><Data ss:Type="String">${priceTotalLabel}</Data></Cell>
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
    const rowHeight = 160;
    canvas.height = 1200 + rowHeight * p.items.length;
    img.onload = () => {
      if (!ctx) return;
      ctx.fillStyle = "#faf9f5";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, 1200);
      p.items.forEach((item, index) => {
        const y = 1200 + rowHeight * index;
        ctx.fillStyle = "#202020";
        ctx.font = "bold 32px Arial";
        ctx.fillText((index + 1) + ". " + item.name, 32, y + 55, 1300);
        ctx.font = "26px Arial";
        ctx.fillText("Магазин: " + purchaseShop(item), 32, y + 102, 1300);
        const link = purchaseLink(item);
        if (!link) return;
        try {
          const qr = qrcode(0, "M");
          qr.addData(link);
          qr.make();
          const count = qr.getModuleCount();
          const scale = Math.floor(rowHeight / (count + 8));
          if (!scale) throw new Error("QR");
          const left = canvas.width - (count + 8) * scale - 16;
          ctx.fillStyle = "#fff";
          ctx.fillRect(left, y, (count + 8) * scale, (count + 8) * scale);
          ctx.fillStyle = "#000";
          for (let row = 0; row < count; row++) {
            for (let col = 0; col < count; col++) {
              if (qr.isDark(row, col)) ctx.fillRect(left + (col + 4) * scale, y + (row + 4) * scale, scale, scale);
            }
          }
        } catch {
          ctx.font = "18px Arial";
          ctx.fillText(link, 32, y + 140, canvas.width - 64);
        }
      });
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
  const hasMissingPrices = p.items.some((item) => !item.owned && item.priceMissing);
  const problems = issues(p);
  const checks = [
    "Комната: " + p.w + " × " + p.d + " см.",
    "Смета: " + money(total) + ". Бюджет: " + money(p.budget) + ".",
    total > p.budget ? "Превышение бюджета: " + money(total - p.budget) + "." : hasMissingPrices ? "Часть цен не указана, итоговый бюджет пока неизвестен." : "Бюджет соблюдён.",
    ...p.items.map((item) => item.name + ": " + (problems[item.id] || "проверки планировщика не выявили препятствий.")),
    "Планировщик проверяет дверь комнаты.",
    ...(p.items.some((item) => item.kind === "cabinet" && !item.demoShape) ? ["Зона открывания створок шкафа неизвестна."] : []),
  ].join("\n").slice(0, 12000);

  const chosen = p.items.find((item) => item.id === sel);
  const rotateSelectedItem = () => {
    if (!chosen) return;
    const next = rotateOnPlan(chosen, p);
    if (next) change(chosen.id, next);
  };
  const deleteSelectedItem = () => {
    if (!chosen) return;
    patch({ items: p.items.filter((item) => item.id !== chosen.id) });
    select("");
    notify("Предмет удалён с плана");
  };

  return (
    <>
      <header className="planner-header">
        <Brand onClick={() => { location.hash = ""; }} />
        <button className="to-shop" onClick={() => { location.hash = ""; }}>
          <House size={14} /> На главную
        </button>

        <i className="navdivider" />
        <span className="navtitle">Планировщик интерьера</span>
        {themeToggle}
      </header>
      <main className="planner-main">
        <div className="breadcrumbs">
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => { location.hash = ""; }}
            title="Перейти на главную"
          >
            <House size={14} /> Главная
          </button>
          <ChevronRight />
          <button
            type="button"
            className="breadcrumb-link"
            title="Помещения квартиры"
          >
            <FolderClosed size={14} /> Квартира
          </button>
          <ChevronRight />
          <span className="breadcrumb-current">{p.name || "Гостиная"}</span>
        </div>
        <div className="projectbar">
          <div className="project-heading">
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
          </div>
          {p.rooms && p.rooms.length > 0 && (
            <div className="room-switcher" role="group" aria-label="Комнаты квартиры">
              <span className="room-switcher-label">Комнаты</span>
              {p.rooms.filter(room => room.id !== "room-living").map((rm) => {
                const isActive = p.selectedRoomId
                  ? p.selectedRoomId === rm.id
                  : p.name === rm.name;
                return (
                  <button
                    key={rm.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => switchRoom(rm)}
                  >
                    {rm.name}
                    <span className="room-area">
                      {rm.area || `${rm.w}×${rm.d}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {!saved && (copy !== "shared" || kept) && (
          <p role="alert" style={banner}>
            <Info size={14} /> Сохранение недоступно
          </p>
        )}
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
          <p role="note" className="sample-note">
            <Info size={14} />
            <span>
              Демонстрационный пример — это не ваш проект. Измените размеры
              комнаты или добавьте свою мебель, чтобы начать.
            </span>
          </p>
        )}
        <nav className="planner-tabs" aria-label="Разделы планировщика">
          {["План", "Каталог", "Смета"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="workspace planner-workspace" data-tab={tab} data-selected={Boolean(sel)}>
          <Plan
            creating={creating}
            p={p}
            patch={patch}
            selected={sel}
            select={select}
            change={change}
            problems={problems}
            comment={comment}
            setComment={setComment}
            addPin={(x, y) => setNote({ x, y })}
            notify={notify}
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
          <Sidebar
            p={p}
            patch={patch}
            add={add}
            importProduct={importProduct}
            notify={notify}
            checks={checks}
            forcedTab={tab === "Форма ИИ" ? "ai" : tab === "Каталог" ? "catalog" : undefined}
          />
          <Estimate
            p={p}
            selected={sel}
            select={select}
            patch={patch}
            change={change}
            actions={
              <div className="estimate-actions">
                <div className="estimate-buttons">
                  <button className="outline" onClick={() => setShare(true)}>
                    <Share2 />
                    Поделиться
                  </button>
                  <button
                    className="primary"
                    aria-expanded={exp}
                    aria-controls="estimate-export-options"
                    onClick={() => setExp(!exp)}
                  >
                    <Download />
                    Экспорт
                    <ChevronDown />
                  </button>
                </div>
                <div id="estimate-export-options" className="exportmenu" hidden={!exp}>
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
              </div>
            }
          />
        </div>

        {/* Плавающая карточка выбранного предмета для мобильных устройств */}
        {sel && chosen && (tab === "План" || !tab) && (
          <aside className="mobile-selected-item-bar" aria-label="Выбранный предмет">
            <div className="mobile-selected-item-info">
              <span className="mobile-selected-item-name">{chosen.name}</span>
              <span className="mobile-selected-item-dims">
                {chosen.w} × {chosen.d} × {chosen.h} см {chosen.price > 0 && `· ${money(chosen.price)}`}
              </span>
            </div>
            <div className="mobile-selected-item-actions">
              <button
                type="button"
                className="m-item-btn btn-rotate"
                title="Повернуть предмет на 90°"
                onClick={rotateSelectedItem}
              >
                <RotateCw size={15} />
                <span>90°</span>
              </button>
              <button
                type="button"
                className="m-item-btn btn-delete"
                title="Удалить предмет с плана"
                onClick={deleteSelectedItem}
              >
                <Trash2 size={15} />
                <span>Удалить</span>
              </button>
              <button
                type="button"
                className="m-item-btn btn-close"
                title="Снять выделение"
                onClick={() => select("")}
              >
                <X size={15} />
              </button>
            </div>
          </aside>
        )}

        {/* Нижняя мобильная панель навигации */}
        <nav className="mobile-bottom-nav" aria-label="Мобильная навигация">
          <button
            type="button"
            className={tab === "План" ? "active" : ""}
            onClick={() => setTab("План")}
          >
            <Layers2 size={19} />
            <span>План</span>
          </button>
          <button
            type="button"
            className={tab === "Каталог" ? "active" : ""}
            onClick={() => setTab("Каталог")}
          >
            <Armchair size={19} />
            <span>Каталог</span>
          </button>
          <button
            type="button"
            className={tab === "Форма ИИ" ? "active" : ""}
            onClick={() => setTab("Форма ИИ")}
          >
            <Sparkles size={19} />
            <span>Форма ИИ</span>
          </button>
          <button
            type="button"
            className={tab === "Смета" ? "active" : ""}
            onClick={() => setTab("Смета")}
          >
            <ReceiptText size={19} />
            <span>Смета</span>
          </button>
        </nav>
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
              <th>Магазин и ссылка</th>
              <th>Стоимость</th>
              {p.tender && <th>Закупка</th>}
            </tr>
          </thead>
          <tbody>
            {p.items.map((i, index) => (
              <tr key={i.id}>
                <td>{index + 1}. {i.name}</td>
                <td>
                  {i.w} × {i.d} × {i.h}
                </td>
                <td>{purchaseShop(i)}{purchaseLink(i) && <div><a style={{ overflowWrap: "anywhere" }} href={purchaseLink(i)}>{purchaseLink(i)}</a></div>}</td>
                <td>{priceLabel(i)}</td>
                {p.tender && (
                  <td>
                    {i.supplier} {i.quote} {i.reason}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <h2>{hasMissingPrices ? "Итого по известным ценам" : "Итого"} {money(total)}</h2>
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
