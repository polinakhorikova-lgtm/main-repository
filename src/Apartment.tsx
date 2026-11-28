import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowUpRight,
  Camera,
  Check,
  Grid2X2,
  Hand,
  Layers,
  PencilRuler,
  Plus,
  Ruler,
  Upload,
} from "lucide-react";
import { demo, size, type Project } from "./model";
import { importImage, readImage, type PlanImage } from "./apartmentImage";
import "./apartment.css";

export type RoomEntry = {
  id: string;
  name: string;
  x: number;
  y: number;
  project: Project;
};
export type ApartmentDoc = {
  rooms: RoomEntry[];
  active: string;
  background?: PlanImage;
  grid?: boolean;
};
type Props = {
  doc: ApartmentDoc;
  onChange: (doc: ApartmentDoc) => void;
  openRoom: (id: string) => void;
};
type Point = { x: number; y: number };
type Box = Point & { w: number; d: number };
type Drag = { start: Point; room?: RoomEntry; box: Box };
const presets = [
  ["Гостиная", 420, 340],
  ["Спальня", 360, 320],
  ["Кухня", 320, 280],
  ["Прихожая", 240, 170],
  ["Коридор", 340, 120],
  ["Ванная", 210, 170],
  ["Туалет", 130, 100],
  ["Детская", 350, 300],
  ["Балкон", 270, 115],
] as const;
const sqm = (w: number, d: number) =>
  ((w * d) / 10000).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const roomBox = (r: RoomEntry): Box => ({
  x: r.x,
  y: r.y,
  w: r.project.w,
  d: r.project.d,
});
const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.d && a.y + a.d > b.y;
const fraction = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : NaN);
const fields = (r: RoomEntry) => ({
  name: r.name,
  w: String(r.project.w),
  d: String(r.project.d),
  x: String(r.x),
  y: String(r.y),
});

export default function Apartment({ doc, onChange, openRoom }: Props) {
  const selected = doc.rooms.find((r) => r.id === doc.active) || doc.rooms[0];
  const [form, setForm] = useState(() =>
    selected ? fields(selected) : { name: "", w: "", d: "", x: "", y: "" },
  );
  useEffect(() => {
    if (selected) setForm(fields(selected));
  }, [
    selected?.id,
    selected?.name,
    selected?.project.w,
    selected?.project.d,
    selected?.x,
    selected?.y,
  ]);
  const [mode, setMode] = useState<"move" | "draw" | "scale">("move");
  const [name, setName] = useState<string>("Кухня");
  const [width, setWidth] = useState("320"),
    [depth, setDepth] = useState("280");
  const [message, setMessage] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [points, setPoints] = useState<Point[]>([]),
    [length, setLength] = useState("100");
  const [busy, setBusy] = useState(false),
    [url, setUrl] = useState("");
  const [pdf, setPdf] = useState<File | null>(null),
    [page, setPage] = useState("1");
  const [showImage, setShowImage] = useState(true);
  const current = useRef(doc);
  current.current = doc;
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const bg = doc.background,
    grid = doc.grid !== false;
  const pattern = useId().replace(/:/g, "");
  useEffect(() => {
    let live = true,
      objectUrl = "";
    setUrl("");
    if (bg)
      readImage(bg.key)
        .then((blob) => {
          if (!live) return;
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            setUrl(objectUrl);
          } else
            setMessage(
              "Подложка отсутствует на этом устройстве. Загрузите исходный план.",
            );
        })
        .catch(() => {
          if (live)
            setMessage("Не удалось открыть подложку на этом устройстве.");
        });
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bg?.key]);
  const baseBoxes = [
    ...doc.rooms.map(roomBox),
    ...(bg && showImage ? [bg] : []),
  ];
  const x0 = Math.min(0, ...baseBoxes.map((b) => b.x)) - 70;
  const y0 = Math.min(0, ...baseBoxes.map((b) => b.y)) - 70;
  const padding = mode === "draw" && !bg ? 360 : 0;
  const x1 = Math.max(700, ...baseBoxes.map((b) => b.x + b.w)) + 120 + padding;
  const y1 = Math.max(450, ...baseBoxes.map((b) => b.y + b.d)) + 95 + padding;
  function valid(box: Box, except?: string) {
    if (
      ![box.x, box.y, box.w, box.d].every(Number.isFinite) ||
      box.w < 30 ||
      box.d < 30 ||
      box.w > 10000 ||
      box.d > 10000
    ) {
      setMessage("Укажите размеры от 30 до 10 000 см.");
      return false;
    }
    if (doc.rooms.some((r) => r.id !== except && intersects(box, roomBox(r)))) {
      setMessage("Комнаты пересекаются. Можно соединить их общей стеной.");
      return false;
    }
    return true;
  }
  function add(box: Box) {
    if (!valid(box)) return;
    const id = crypto.randomUUID();
    const count = doc.rooms.filter(
      (r) => r.name === name || r.name.startsWith(name + " "),
    ).length;
    const roomName = count ? name + " " + (count + 1) : name;
    const r: RoomEntry = {
      id,
      name: roomName,
      x: box.x,
      y: box.y,
      project: {
        ...demo(),
        name: roomName,
        w: box.w,
        d: box.d,
        h: selected?.project.h || 275,
        items: [],
        pins: [],
      },
    };
    onChange({ ...doc, rooms: [...doc.rooms, r], active: id });
    setMode("move");
    setMessage("Добавлено помещение «" + r.name + "».");
  }
  function saveRoom() {
    if (!selected) return;
    const box = {
      x: fraction(form.x),
      y: fraction(form.y),
      w: fraction(form.w),
      d: fraction(form.d),
    };
    if (!form.name.trim()) {
      setMessage("Введите название помещения.");
      return;
    }
    if (!valid(box, selected.id)) return;
    onChange({
      ...doc,
      rooms: doc.rooms.map((r) =>
        r.id !== selected.id
          ? r
          : {
              ...r,
              x: box.x,
              y: box.y,
              name: form.name.trim(),
              project: {
                ...r.project,
                name: form.name.trim(),
                w: box.w,
                d: box.d,
              },
            },
      ),
    });
    setMessage("Параметры помещения сохранены.");
  }
  function position(e: ReactPointerEvent<SVGSVGElement>, snap: boolean) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
    const step = grid && snap ? 10 : 1;
    return {
      x: Math.round(p.x / step) * step,
      y: Math.round(p.y / step) * step,
    };
  }
  function pointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const p = position(e, mode !== "scale");
    if (mode === "scale") {
      if (
        !bg ||
        !showImage ||
        p.x < bg.x ||
        p.y < bg.y ||
        p.x > bg.x + bg.w ||
        p.y > bg.y + bg.d
      ) {
        setMessage("Выберите точку внутри изображения.");
        return;
      }
      setPoints(points.length === 1 ? [...points, p] : [p]);
      return;
    }
    const hit =
      mode === "move"
        ? [...doc.rooms].reverse().find((room) => {
            const b = roomBox(room);
            return (
              p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.d
            );
          })
        : undefined;
    if (mode === "move" && !hit) return;
    if (hit && hit.id !== doc.active) onChange({ ...doc, active: hit.id });
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      start: p,
      room: hit,
      box: hit ? roomBox(hit) : { ...p, w: 0, d: 0 },
    });
    setMessage("");
  }
  function dragBox(p: Point, g: Drag): Box {
    if (g.room)
      return {
        ...roomBox(g.room),
        x: g.room.x + p.x - g.start.x,
        y: g.room.y + p.y - g.start.y,
      };
    return {
      x: Math.min(p.x, g.start.x),
      y: Math.min(p.y, g.start.y),
      w: Math.abs(p.x - g.start.x),
      d: Math.abs(p.y - g.start.y),
    };
  }
  function pointerUp(e: ReactPointerEvent<SVGSVGElement>) {
    if (!drag || !e.isPrimary) return;
    const b = dragBox(position(e, true), drag);
    setDrag(null);
    if (!drag.room) {
      add(b);
      return;
    }
    if (!valid(b, drag.room.id)) return;
    onChange({
      ...doc,
      active: drag.room.id,
      rooms: doc.rooms.map((r) =>
        r.id === drag.room!.id ? { ...r, x: b.x, y: b.y } : r,
      ),
    });
  }
  async function importFile(source: File, pageNumber: number) {
    setBusy(true);
    setMessage("");
    try {
      const image = await importImage(source, pageNumber);
      const latest = current.current,
        old = latest.background;
      const x =
        old?.x ??
        Math.max(0, ...latest.rooms.map((r) => r.x + r.project.w)) +
          (latest.rooms.length ? 40 : 0);
      onChange({
        ...latest,
        background: {
          key: image.key,
          name: source.name + (image.pages > 1 ? " · стр. " + pageNumber : ""),
          x,
          y: old?.y || 0,
          w: 650,
          d: 650 * image.ratio,
          calibrated: false,
        },
      });
      setShowImage(true);
      setPoints([]);
      setMode("scale");
      setPdf(null);
      setMessage("Отметьте на подложке два конца стены известной длины.");
    } catch (error) {
      setMessage(
        error instanceof Error && error.message.startsWith("Укажите страницу")
          ? error.message
          : "Не удалось прочитать файл. Проверьте формат, защиту PDF и доступное место в браузере.",
      );
    } finally {
      setBusy(false);
    }
  }
  function chooseFile(f?: File) {
    if (!f) return;
    if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
      setPdf(f);
      setPage("1");
    } else {
      setPdf(null);
      void importFile(f, 1);
    }
  }
  function calibrate() {
    if (!bg || points.length !== 2) return;
    const [a, b] = points,
      measured = Math.hypot(a.x - b.x, a.y - b.y),
      real = fraction(length);
    if (!Number.isFinite(real) || real <= 0 || measured < 1) {
      setMessage("Укажите разные точки и положительную длину.");
      return;
    }
    const factor = real / measured;
    onChange({
      ...doc,
      background: {
        ...bg,
        x: a.x + (bg.x - a.x) * factor,
        y: a.y + (bg.y - a.y) * factor,
        w: bg.w * factor,
        d: bg.d * factor,
        calibrated: true,
      },
    });
    setPoints([]);
    setMode("draw");
    setMessage("Масштаб задан. Обведите помещения по стенам.");
  }
  const total = doc.rooms.reduce(
    (sum, r) => sum + r.project.w * r.project.d,
    0,
  );
  return (
    <section className="apt">
      <div className="apt-head">
        <div>
          <h1>План квартиры</h1>
          <p>
            Помещений — {doc.rooms.length} <span>·</span> {sqm(total, 1)} м²
          </p>
        </div>
        <Layers size={27} />
      </div>
      <div className="apt-layout">
        <div className="apt-main">
          <div className="apt-tools">
            <button
              aria-pressed={mode === "move"}
              onClick={() => {
                setMode("move");
                setPoints([]);
              }}
            >
              <Hand /> Переместить
            </button>
            <button
              aria-pressed={mode === "draw"}
              onClick={() => {
                setMode("draw");
                setPoints([]);
              }}
            >
              <PencilRuler /> Начертить
            </button>
            <button
              aria-pressed={grid}
              onClick={() => onChange({ ...doc, grid: !grid })}
            >
              <Grid2X2 /> Сетка
            </button>
          </div>
          <svg
            ref={svg}
            className={"apt-canvas apt-" + mode}
            aria-label="План квартиры в сантиметрах"
            viewBox={[x0, y0, x1 - x0, y1 - y0].join(" ")}
            onPointerDown={pointerDown}
            onPointerUp={pointerUp}
            onPointerCancel={() => setDrag(null)}
            onPointerMove={(e) => {
              if (drag && e.isPrimary)
                setDrag({ ...drag, box: dragBox(position(e, true), drag) });
            }}
          >
            <defs>
              <pattern
                id={pattern}
                width="50"
                height="50"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M50 0H0V50"
                  fill="none"
                  stroke="#c3c4b5"
                  strokeWidth="1.1"
                />
              </pattern>
            </defs>
            {bg && url && showImage && (
              <image
                href={url}
                x={bg.x}
                y={bg.y}
                width={bg.w}
                height={bg.d}
                opacity=".73"
              />
            )}
            {grid && (
              <rect
                x={x0}
                y={y0}
                width={x1 - x0}
                height={y1 - y0}
                fill={"url(#" + pattern + ")"}
              />
            )}
            {doc.rooms.map((room) => {
              const b = drag?.room?.id === room.id ? drag.box : roomBox(room);
              const wet = /ванн|туалет|санузел/i.test(room.name);
              const active = selected?.id === room.id;
              const fs = Math.min(
                25,
                b.w / (Math.max(room.name.length, 4) * 0.62),
                b.d * 0.21,
              );
              return (
                <g
                  key={room.id}
                  transform={"translate(" + b.x + " " + b.y + ")"}
                >
                  <title>
                    {room.name}, {sqm(b.w, b.d)} м²
                  </title>
                  <rect
                    width={b.w}
                    height={b.d}
                    fill={wet ? "#cfdedb" : active ? "#e4e6ce" : "#f1e9da"}
                    fillOpacity={bg && showImage ? 0.55 : 1}
                    stroke={active ? "#667145" : "#625f51"}
                    strokeWidth={active ? 5 : 3}
                  />
                  {room.project.items.map((i) => {
                    const s = size(i);
                    return (
                      <rect
                        key={i.id}
                        x={i.x}
                        y={i.y}
                        width={s.w}
                        height={s.d}
                        rx={i.kind === "table" ? Math.min(s.w, s.d) / 3 : 4}
                        fill={
                          i.kind === "sofa" || i.kind === "chair"
                            ? "#98aa90"
                            : "#c9ac87"
                        }
                        stroke="#736e5a"
                        strokeWidth="1.5"
                      >
                        <title>{i.name}</title>
                      </rect>
                    );
                  })}
                  <text
                    className="apt-svg-text"
                    x={b.w / 2}
                    y={b.d / 2}
                    textAnchor="middle"
                    fontSize={fs}
                    fontWeight="600"
                  >
                    {room.name}
                  </text>
                  <text
                    className="apt-svg-text"
                    x={b.w / 2}
                    y={b.d / 2 + fs * 0.96}
                    textAnchor="middle"
                    fontSize={fs * 0.72}
                  >
                    {sqm(b.w, b.d)} м²
                  </text>
                </g>
              );
            })}
            {drag && !drag.room && (
              <rect
                {...{
                  x: drag.box.x,
                  y: drag.box.y,
                  width: drag.box.w,
                  height: drag.box.d,
                }}
                fill="#9fa77d"
                fillOpacity=".35"
                stroke="#58643c"
                strokeWidth="3"
                strokeDasharray="9 5"
              />
            )}
            {points.length === 2 && (
              <line
                x1={points[0].x}
                y1={points[0].y}
                x2={points[1].x}
                y2={points[1].y}
                stroke="#a14430"
                strokeWidth="3"
              />
            )}
            {points.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="5"
                fill="#ab5038"
                stroke="white"
                strokeWidth="2"
              />
            ))}
          </svg>
          <p className="apt-note">
            {mode === "scale"
              ? "Отметьте два конца известного отрезка на подложке."
              : mode === "draw"
                ? "Проведите от одного угла помещения к противоположному."
                : "Выберите помещение на плане и перетащите за середину."}{" "}
            {grid && "Шаг сетки 50 см, привязка 10 см."}
          </p>
          {message && (
            <p className="apt-feedback" role="status">
              {message}
            </p>
          )}
          <div className="apt-card">
            <h2>Подложка плана</h2>
            <div className="apt-row">
              <button disabled={busy} onClick={() => file.current?.click()}>
                <Upload /> Загрузить план
              </button>
              <button disabled={busy} onClick={() => camera.current?.click()}>
                <Camera /> Снять на камеру
              </button>
            </div>
            <input
              ref={file}
              type="file"
              hidden
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => {
                chooseFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={camera}
              type="file"
              hidden
              capture="environment"
              accept="image/*"
              onChange={(e) => {
                chooseFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <p className="apt-note">
              План застройщика в PDF, PNG или JPEG либо снимок бумажного
              чертежа.
            </p>
            {pdf && (
              <div className="apt-import">
                <label>
                  Страница PDF
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={page}
                    onChange={(e) => setPage(e.target.value)}
                  />
                </label>
                <button
                  disabled={busy || !Number.isInteger(+page) || +page < 1}
                  onClick={() => void importFile(pdf, +page)}
                >
                  Загрузить страницу
                </button>
              </div>
            )}
            {busy && <p role="status">Читаем план…</p>}
            {bg && (
              <>
                <p className="apt-filename">
                  {bg.name} ·{" "}
                  {bg.calibrated ? "Масштаб задан" : "Требуется масштаб"}
                </p>
                <div className="apt-row">
                  <button
                    onClick={() => {
                      setShowImage(!showImage);
                      setMode("move");
                      setPoints([]);
                    }}
                  >
                    {showImage ? "Скрыть" : "Показать"} подложку
                  </button>
                  <button
                    onClick={() => {
                      setShowImage(true);
                      setMode("scale");
                      setPoints([]);
                    }}
                  >
                    <Ruler /> Задать масштаб
                  </button>
                </div>
              </>
            )}
            {mode === "scale" && bg && (
              <div className="apt-import">
                <label>
                  Длина отрезка, см
                  <input
                    inputMode="decimal"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                </label>
                <button disabled={points.length !== 2} onClick={calibrate}>
                  <Check /> Применить ({points.length}/2)
                </button>
              </div>
            )}
          </div>
        </div>
        <aside className="apt-side">
          <div className="apt-card">
            <h2>Новое помещение</h2>
            <label>
              Тип помещения
              <select
                value={name}
                onChange={(e) => {
                  const p = presets.find((p) => p[0] === e.target.value)!;
                  setName(p[0]);
                  setWidth(String(p[1]));
                  setDepth(String(p[2]));
                }}
              >
                {presets.map((p) => (
                  <option key={p[0]}>{p[0]}</option>
                ))}
              </select>
            </label>
            <div className="apt-pair">
              <label>
                Ширина, см
                <input
                  inputMode="decimal"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </label>
              <label>
                Глубина, см
                <input
                  inputMode="decimal"
                  value={depth}
                  onChange={(e) => setDepth(e.target.value)}
                />
              </label>
            </div>
            <button
              className="apt-primary"
              onClick={() =>
                add({
                  x: Math.max(0, ...doc.rooms.map((r) => r.x + r.project.w)),
                  y: 0,
                  w: fraction(width),
                  d: fraction(depth),
                })
              }
            >
              <Plus /> Добавить комнату
            </button>
          </div>
          {selected && (
            <div className="apt-card">
              <h2>Выбранное помещение</h2>
              <button onClick={()=>{
                if (!window.confirm(`Удалить комнату «${selected.name}»? Предметов в комнате: ${selected.project.items.length}.`)) return;
                const rooms = doc.rooms.filter(room=>room.id!==selected.id);
                onChange({...doc, rooms, active:rooms[0]?.id ?? ""});
                setDrag(null);
                setMessage(rooms.length ? "Комната удалена" : "План пуст. Добавьте комнату по размерам.");
              }}>Удалить комнату</button>
              <label>
                Помещение
                <select
                  value={selected.id}
                  onChange={(e) => onChange({ ...doc, active: e.target.value })}
                >
                  {doc.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Название
                <input
                  value={form.name}
                  maxLength={55}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <div className="apt-pair">
                {(["w", "d", "x", "y"] as const).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        "Ширина, см",
                        "Глубина, см",
                        "Координата X, см",
                        "Координата Y, см",
                      ][i]
                    }
                    <input
                      inputMode="decimal"
                      value={form[k]}
                      onChange={(e) =>
                        setForm({ ...form, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="apt-row">
                <button onClick={saveRoom}>
                  <Check /> Сохранить
                </button>
                <button
                  className="apt-primary"
                  onClick={() => openRoom(selected.id)}
                >
                  Расставить мебель <ArrowUpRight />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
