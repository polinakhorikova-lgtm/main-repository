import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Camera, ImagePlus, MapPin, PencilRuler } from "lucide-react";
import type { Project } from "./model";
import { importImage, readImage } from "./apartmentImage";
import RoomSymbols from "./RoomSymbols";
import {
  roomFeatures,
  wallLength,
  type Point,
  type RoomFeature,
  type RoomSurvey,
  type Wall,
} from "./roomGeometry";
import "./survey.css";

type Props = { p: Project; patch: (update: Partial<Project>) => void };
const walls: Record<Wall, string> = {
  top: "Верхняя",
  right: "Правая",
  bottom: "Нижняя",
  left: "Левая",
};
const names = { door: "Дверь", window: "Окно", outlet: "Розетка" };
const number = (s: string) => Number(s.trim().replace(",", "."));
const round = (n: number) => Math.round(n * 10) / 10;
function localPoint(e: MouseEvent<SVGSVGElement>) {
  const svg = e.currentTarget;
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM()!.inverse(),
  );
}
const spanOverlap = (a: RoomFeature, b: RoomFeature) =>
  a.id !== b.id &&
  a.wall === b.wall &&
  a.offset < b.offset + b.width &&
  a.offset + a.width > b.offset;

export default function Survey({ p, patch }: Props) {
  const [dims, setDims] = useState([String(p.w), String(p.d), String(p.h)]);
  useEffect(
    () => setDims([String(p.w), String(p.d), String(p.h)]),
    [p.w, p.d, p.h],
  );
  const [notice, setNotice] = useState("");
  const shot = useRef<HTMLInputElement>(null),
    upload = useRef<HTMLInputElement>(null);
  const survey = p.survey;
  const [image, setImage] = useState(""),
    [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"reference" | "outline">(
    survey?.scale ? "outline" : "reference",
  );
  const [points, setPoints] = useState<Point[]>([]),
    [known, setKnown] = useState("100");
  useEffect(() => {
    let live = true,
      url = "";
    setImage("");
    setPoints([]);
    setStage(survey?.scale ? "outline" : "reference");
    if (survey)
      readImage(survey.key)
        .then((blob) => {
          if (!live) return;
          if (!blob) {
            setNotice(
              "Фотография хранится на устройстве, где её загрузили. Здесь можно выбрать файл заново.",
            );
            return;
          }
          url = URL.createObjectURL(blob);
          setImage(url);
        })
        .catch(() => {
          if (live) setNotice("Не удалось открыть сохранённое фото.");
        });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [survey?.key]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function choose(file?: File) {
    if (!file) return;
    setBusy(true);
    setNotice("");
    try {
      const img = await importImage(file);
      if (alive.current)
        patch({ survey: { key: img.key, ratio: img.ratio, name: file.name } });
    } catch {
      if (alive.current)
        setNotice(
          "Не удалось прочитать фотографию. Попробуйте файл JPEG или PNG.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  function applyDims(values: number[], source: string, meta?: RoomSurvey) {
    if (
      values.some(
        (n, i) => !Number.isFinite(n) || n < 30 || n > (i === 2 ? 2000 : 10000),
      )
    ) {
      setNotice(
        "Проверьте размеры. Длина стены — от 30 до 10 000 см, высота — от 30 до 2 000 см.",
      );
      return;
    }
    const next = { ...p, w: values[0], d: values[1], h: values[2] };
    if (
      p.features?.some(
        (f) =>
          f.offset + f.width > wallLength(next, f.wall) ||
          (f.height ?? 0) > next.h,
      )
    ) {
      setNotice(
        "Элемент выходит за новые границы комнаты. Сначала переместите его в разделе проёмов.",
      );
      return;
    }
    patch({
      w: values[0],
      d: values[1],
      h: values[2],
      source,
      ...(meta ? { survey: meta } : {}),
    });
    setNotice("");
  }
  function choosePoint(e: MouseEvent<SVGSVGElement>) {
    if (!survey || !image) return;
    const pt = localPoint(e);
    if (pt.x < 0 || pt.x > 1000 || pt.y < 0 || pt.y > 1000 * survey.ratio)
      return;
    setPoints((prev) =>
      prev.length === 1
        ? [prev[0], { x: pt.x, y: pt.y }]
        : [{ x: pt.x, y: pt.y }],
    );
    setNotice("");
  }
  function calibrate() {
    if (points.length !== 2 || !survey) return;
    const cm = number(known),
      px = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
    if (!Number.isFinite(cm) || cm <= 0 || px < 2) {
      setNotice("Выберите две разные точки и введите положительную длину.");
      return;
    }
    patch({
      survey: {
        ...survey,
        reference: points,
        scale: cm / px,
        corners: undefined,
      },
    });
    setStage("outline");
    setPoints([]);
    setNotice("Укажите противоположные углы комнаты на фотографии.");
  }
  const corners =
    stage === "outline" && points.length ? points : survey?.corners;
  const measured =
    survey?.scale && corners?.length === 2
      ? [
          round(Math.abs(corners[1].x - corners[0].x) * survey.scale),
          round(Math.abs(corners[1].y - corners[0].y) * survey.scale),
        ]
      : null;
  const refPoints =
    stage === "reference" && points.length ? points : survey?.reference;
  const features = roomFeatures(p);
  const [fid, setFid] = useState(features[0]?.id || ""),
    [positioning, setPositioning] = useState(false);
  const feature = features.find((f) => f.id === fid) || features[0];
  const [draft, setDraft] = useState<RoomFeature | undefined>(feature);
  useEffect(() => {
    setDraft(feature);
    setPositioning(false);
  }, [
    feature?.id,
    feature?.width,
    feature?.offset,
    feature?.wall,
    feature?.height,
    feature?.outward,
    feature?.hinge,
  ]);
  function saveFeature(f: RoomFeature) {
    if (
      !Number.isFinite(f.width) ||
      !Number.isFinite(f.offset) ||
      f.offset < 0 ||
      f.width < 1 ||
      f.offset + f.width > wallLength(p, f.wall) + 0.001
    ) {
      setNotice("Элемент должен целиком помещаться на выбранной стене.");
      return false;
    }
    if (
      f.height !== undefined &&
      (!Number.isFinite(f.height) || f.height < 0 || f.height > p.h)
    ) {
      setNotice("Укажите высоту от пола до потолка.");
      return false;
    }
    if (features.some((b) => spanOverlap(b, f))) {
      setNotice("На этом участке стены уже есть элемент.");
      return false;
    }
    const next = features.some((b) => b.id === f.id)
      ? features.map((b) => (b.id === f.id ? f : b))
      : [...features, f];
    patch({ features: next });
    setFid(f.id);
    setPositioning(false);
    setNotice("Элемент сохранён на плане.");
    return true;
  }
  function addFeature(kind: RoomFeature["kind"]) {
    const width = kind === "door" ? 80 : kind === "window" ? 100 : 6;
    for (const wall of Object.keys(walls) as Wall[]) {
      const placed = features
        .filter((f) => f.wall === wall)
        .sort((a, b) => a.offset - b.offset);
      let offset = 0;
      for (const b of placed) {
        if (offset + width <= b.offset) break;
        offset = Math.max(offset, b.offset + b.width);
      }
      if (offset + width <= wallLength(p, wall)) {
        saveFeature({
          id: crypto.randomUUID(),
          kind,
          wall,
          offset,
          width,
          hinge: "start",
          height:
            kind === "window"
              ? Math.min(p.h, 90)
              : kind === "outlet"
                ? Math.min(p.h, 30)
                : undefined,
        });
        return;
      }
    }
    setNotice("Для элемента такой ширины на стенах нет свободного места.");
  }
  function place(e: MouseEvent<SVGSVGElement>) {
    if (!positioning || !draft) return;
    const at = localPoint(e);
    const near = (
      [
        ["top", Math.abs(at.y)],
        ["bottom", Math.abs(p.d - at.y)],
        ["left", Math.abs(at.x)],
        ["right", Math.abs(p.w - at.x)],
      ] as [Wall, number][]
    ).sort((a, b) => a[1] - b[1])[0][0];
    const axis = near === "top" || near === "bottom" ? at.x : at.y;
    saveFeature({
      ...draft,
      wall: near,
      offset: Math.max(
        0,
        Math.min(
          Math.round(axis - draft.width / 2),
          wallLength(p, near) - draft.width,
        ),
      ),
    });
  }
  const [itemId, setItemId] = useState(
    p.items.find((i) => i.kind === "cabinet")?.id || p.items[0]?.id || "",
  );
  const item = p.items.find((i) => i.id === itemId) || p.items[0];
  const [drawer, setDrawer] = useState("");
  useEffect(() => {
    if (item)
      setDrawer(
        String(
          item.drawerCm ?? (item.kind === "cabinet" ? Math.min(45, item.d) : 0),
        ),
      );
  }, [item?.id, item?.drawerCm, item?.d]);
  const pad = Math.max(
    Math.max(p.w, p.d) * 0.12,
    ...features
      .filter((f) => f.kind === "door" && f.outward)
      .map((f) => f.width + 8),
  );
  return (
    <section className="survey-tool">
      <div className="sv-title">
        <PencilRuler />
        <div>
          <h2>Обмер комнаты</h2>
          <p>
            {p.w} × {p.d} см · потолок {p.h} см
          </p>
        </div>
      </div>
      <div className="sv-sections">
        <section className="sv-card">
          <h3>Размеры по фотографии</h3>
          <p>
            Снимите бумажный план сверху. Расположите стены параллельно краям
            кадра.
          </p>
          <div className="sv-actions">
            <button disabled={busy} onClick={() => shot.current?.click()}>
              <Camera /> Снять план
            </button>
            <button disabled={busy} onClick={() => upload.current?.click()}>
              <ImagePlus /> Выбрать файл
            </button>
          </div>
          <input
            ref={shot}
            hidden
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={upload}
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {busy && <p role="status">Обрабатываем изображение…</p>}
          {survey && image && (
            <>
              <div className="sv-tabs">
                <button
                  aria-pressed={stage === "reference"}
                  onClick={() => {
                    setStage("reference");
                    setPoints([]);
                  }}
                >
                  1. Масштаб
                </button>
                <button
                  disabled={!survey.scale}
                  aria-pressed={stage === "outline"}
                  onClick={() => {
                    setStage("outline");
                    setPoints([]);
                  }}
                >
                  2. Контур
                </button>
              </div>
              <p>
                {stage === "reference"
                  ? "Коснитесь двух концов отрезка известной длины."
                  : "Коснитесь двух противоположных внутренних углов прямоугольной комнаты."}
              </p>
              <svg
                className="sv-photo"
                viewBox={`0 0 1000 ${1000 * survey.ratio}`}
                onClick={choosePoint}
                aria-label="Отметить точки на фотографии плана"
              >
                <image href={image} width="1000" height={1000 * survey.ratio} />
                {refPoints?.length === 2 && (
                  <line
                    x1={refPoints[0].x}
                    y1={refPoints[0].y}
                    x2={refPoints[1].x}
                    y2={refPoints[1].y}
                    stroke="#a34b2c"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {corners?.length === 2 && (
                  <rect
                    x={Math.min(corners[0].x, corners[1].x)}
                    y={Math.min(corners[0].y, corners[1].y)}
                    width={Math.abs(corners[1].x - corners[0].x)}
                    height={Math.abs(corners[1].y - corners[0].y)}
                    stroke="#4c6852"
                    fill="#8bb78440"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {(stage === "reference" ? refPoints : corners)?.map((v, i) => (
                  <circle
                    key={i}
                    cx={v.x}
                    cy={v.y}
                    r="7"
                    fill="#a34b2c"
                    stroke="white"
                    strokeWidth="2"
                  />
                ))}
              </svg>
              {stage === "reference" ? (
                <div className="sv-actions">
                  <label>
                    Длина отрезка, см
                    <input
                      value={known}
                      inputMode="decimal"
                      onChange={(e) => setKnown(e.target.value)}
                    />
                  </label>
                  <button disabled={points.length !== 2} onClick={calibrate}>
                    Задать масштаб
                  </button>
                </div>
              ) : (
                <div className="sv-actions">
                  <strong>
                    {measured ? measured.join(" × ") + " см" : "Выберите углы"}
                  </strong>
                  <button
                    disabled={!measured}
                    onClick={() => {
                      if (measured)
                        applyDims([...measured, p.h], "Обмер по фото", {
                          ...survey,
                          corners,
                        });
                    }}
                  >
                    Применить контур
                  </button>
                </div>
              )}
            </>
          )}
        </section>
        <section className="sv-card">
          <h3>Размеры вручную</h3>
          <div className="sv-fields">
            {["Ширина, см", "Глубина, см", "Потолок, см"].map((s, i) => (
              <label key={s}>
                {s}
                <input
                  value={dims[i]}
                  inputMode="decimal"
                  onChange={(e) =>
                    setDims(dims.map((v, j) => (i === j ? e.target.value : v)))
                  }
                />
              </label>
            ))}
          </div>
          <button onClick={() => applyDims(dims.map(number), "Ручной ввод")}>
            Применить размеры
          </button>
        </section>
        <section className="sv-card">
          <h3>Двери, окна и розетки</h3>
          <div className="sv-actions">
            {(Object.keys(names) as RoomFeature["kind"][]).map((k) => (
              <button key={k} onClick={() => addFeature(k)}>
                + {names[k]}
              </button>
            ))}
          </div>
          <svg
            className="sv-features"
            aria-label="Расположение элементов на стенах"
            viewBox={[-pad, -pad, p.w + 2 * pad, p.d + 2 * pad].join(" ")}
            onClick={place}
          >
            <rect
              width={p.w}
              height={p.d}
              fill="#eee8da"
              stroke="#67665a"
              strokeWidth="3"
            />
            <RoomSymbols
              p={p}
              zones
              selected={feature?.id}
              onSelect={positioning ? undefined : (f) => setFid(f.id)}
            />
          </svg>
          {draft && (
            <>
              <label>
                Элемент
                <select
                  value={feature?.id}
                  onChange={(e) => setFid(e.target.value)}
                >
                  {features.map((f) => (
                    <option key={f.id} value={f.id}>
                      {names[f.kind]} · {walls[f.wall].toLowerCase()} ·{" "}
                      {f.offset} см
                    </option>
                  ))}
                </select>
              </label>
              <div className="sv-fields">
                <label>
                  Стена
                  <select
                    value={draft.wall}
                    onChange={(e) =>
                      setDraft({ ...draft, wall: e.target.value as Wall })
                    }
                  >
                    {(Object.keys(walls) as Wall[]).map((k) => (
                      <option key={k} value={k}>
                        {walls[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  От края, см
                  <input
                    type="number"
                    value={Number.isFinite(draft.offset) ? draft.offset : ""}
                    onChange={(e) =>
                      setDraft({ ...draft, offset: e.target.valueAsNumber })
                    }
                  />
                </label>
                <label>
                  Ширина, см
                  <input
                    type="number"
                    value={Number.isFinite(draft.width) ? draft.width : ""}
                    onChange={(e) =>
                      setDraft({ ...draft, width: e.target.valueAsNumber })
                    }
                  />
                </label>
                {draft.kind === "door" ? (
                  <>
                    <label>
                      Петли
                      <select
                        value={draft.hinge || "start"}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            hinge: e.target.value as "start" | "end",
                          })
                        }
                      >
                        <option value="start">У начала проёма</option>
                        <option value="end">У конца проёма</option>
                      </select>
                    </label>
                    <label>
                      Открывание
                      <select
                        value={draft.outward ? "out" : "in"}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            outward: e.target.value === "out",
                          })
                        }
                      >
                        <option value="in">Внутрь</option>
                        <option value="out">Наружу</option>
                      </select>
                    </label>
                  </>
                ) : (
                  <label>
                    {draft.kind === "window" ? "Подоконник, см" : "От пола, см"}
                    <input
                      type="number"
                      value={Number.isFinite(draft.height) ? draft.height : ""}
                      onChange={(e) =>
                        setDraft({ ...draft, height: e.target.valueAsNumber })
                      }
                    />
                  </label>
                )}
              </div>
              <p>Отсчёт по горизонтали идёт слева, по вертикали — сверху.</p>
              <div className="sv-actions">
                <button onClick={() => saveFeature(draft)}>
                  Сохранить элемент
                </button>
                <button
                  aria-pressed={positioning}
                  onClick={() => setPositioning(!positioning)}
                >
                  <MapPin /> Указать на плане
                </button>
                <button
                  onClick={() => {
                    patch({
                      features: features.filter((f) => f.id !== draft.id),
                    });
                    setFid("");
                    setNotice("Элемент убран с плана.");
                  }}
                >
                  Убрать элемент
                </button>
              </div>
              {positioning && (
                <p>Коснитесь стены в точке, где нужен центр элемента.</p>
              )}
            </>
          )}
        </section>
        {item && (
          <section className="sv-card">
            <h3>Выдвижные ящики</h3>
            <label>
              Предмет
              <select
                value={item.id}
                onChange={(e) => setItemId(e.target.value)}
              >
                {p.items.map((i) => (
                  <option value={i.id} key={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ход ящика, см
              <input
                value={drawer}
                inputMode="decimal"
                onChange={(e) => setDrawer(e.target.value)}
              />
            </label>
            <p>
              Укажите 0 для мебели без ящиков. Зона выдвижения находится перед
              лицевой стороной предмета.
            </p>
            <button
              onClick={() => {
                const n = number(drawer);
                if (!drawer.trim() || !Number.isFinite(n) || n < 0 || n > 300) {
                  setNotice("Укажите ход ящика от 0 до 300 см.");
                  return;
                }
                patch({
                  items: p.items.map((i) =>
                    i.id === item.id ? { ...i, drawerCm: n } : i,
                  ),
                });
                setNotice("Ход ящика сохранён.");
              }}
            >
              Сохранить ход ящика
            </button>
          </section>
        )}
      </div>
      {notice && (
        <p className="sv-status" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
