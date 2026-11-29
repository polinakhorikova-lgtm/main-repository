import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import type { Project } from "./model";
type Pt = [number, number];
const prompts = [
  "Ближний левый угол эталона",
  "Ближний правый угол эталона",
  "Дальний правый угол эталона",
  "Дальний левый угол эталона",
  "Первый угол комнаты по полу",
  "Соседний угол комнаты по полу",
  "Следующий угол по второй стене",
];
export function measureFloor(q: Pt[], w: number, d: number) {
  if (q.length !== 7 || !(w > 0 && d > 0))
    throw Error("Отметьте семь точек и проверьте размеры эталона.");
  const dest: Pt[] = [
    [0, 0],
    [w, 0],
    [w, d],
    [0, d],
  ];
  const a = q.slice(0, 4).flatMap(([x, y], i) => {
    const [u, v] = dest[i];
    return [
      [x, y, 1, 0, 0, 0, -x * u, -y * u, u],
      [0, 0, 0, x, y, 1, -x * v, -y * v, v],
    ];
  });
  for (let j = 0; j < 8; j++) {
    let pivot = j;
    for (let k = j + 1; k < 8; k++)
      if (Math.abs(a[k][j]) > Math.abs(a[pivot][j])) pivot = k;
    [a[j], a[pivot]] = [a[pivot], a[j]];
    const scale = a[j][j];
    if (Math.abs(scale) < 1e-8)
      throw Error("Углы эталона слишком близки. Переснимите его крупнее.");
    a[j] = a[j].map((n) => n / scale);
    for (let k = 0; k < 8; k++)
      if (k !== j) {
        const f = a[k][j];
        a[k] = a[k].map((n, c) => n - f * a[j][c]);
      }
  }
  const h = a.map((row) => row[8]);
  const pts = q.slice(4).map(([x, y]) => {
    const z = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z];
  });
  const [u, v] = [pts[0], pts[2]].map((t) => [
    t[0] - pts[1][0],
    t[1] - pts[1][1],
  ]);
  const width = Math.hypot(...u),
    depth = Math.hypot(...v);
  if (
    ![width, depth].every((n) => Number.isFinite(n) && n >= 30 && n <= 2000) ||
    Math.abs((u[0] * v[0] + u[1] * v[1]) / (width * depth)) > 0.32
  )
    throw Error(
      "Не получился прямой угол комнаты. Проверьте порядок точек и размеры эталона.",
    );
  return [Math.round(width), Math.round(depth)];
}
export default function FloorMeasure({
  patch,
}: {
  patch: (u: Partial<Project>) => void;
}) {
  const [url, setUrl] = useState(""),
    [ratio, setRatio] = useState(1.5),
    [pts, setPts] = useState<Pt[]>([]),
    [width, W] = useState("29.7"),
    [depth, D] = useState("21"),
    [msg, note] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  let result: number[] | null = null,
    err = "";
  if (pts.length === 7)
    try {
      result = measureFloor(pts, +width, +depth);
    } catch (e) {
      err = (e as Error).message;
    }
  return (
    <details className="guided-card">
      <summary>
        <Camera size={18} /> Измерить комнату по снимку пола
      </summary>
      <p>
        Положите на пол прямоугольник известного размера, например лист А4.
        Снимите его и три последовательных угла пола одним кадром. Чем крупнее
        эталон, тем точнее результат.
      </p>
      <button className="outline" onClick={() => file.current?.click()}>
        <Camera />
        Снять или выбрать кадр
      </button>
      <input
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setUrl(URL.createObjectURL(f));
            setPts([]);
            note("");
          }
        }}
      />
      {url && (
        <>
          <div className="triple">
            {[
              [width, W, "Ширина эталона"],
              [depth, D, "Глубина эталона"],
            ].map(([val, set, label]) => (
              <label key={String(label)} className="field">
                {String(label)}, см
                <input
                  type="number"
                  min=".1"
                  step=".1"
                  value={String(val)}
                  onChange={(e) => (set as (s: string) => void)(e.target.value)}
                />
              </label>
            ))}
          </div>
          <p>{prompts[pts.length] || "Проверьте результат"}</p>
          <div
            className="floorcapture"
            style={{ aspectRatio: ratio }}
            onClick={(e) => {
              if (pts.length === 7) return;
              const r = e.currentTarget.getBoundingClientRect();
              setPts([
                ...pts,
                [
                  (e.clientX - r.left) / r.width,
                  (e.clientY - r.top) / r.height,
                ],
              ]);
            }}
          >
            <img
              src={url}
              alt="Снимок пола"
              onLoad={(e) =>
                setRatio(
                  e.currentTarget.naturalWidth / e.currentTarget.naturalHeight,
                )
              }
              onError={() => {
                setUrl("");
                note("Не удалось открыть снимок.");
              }}
            />
            {pts.map(([x, y], i) => (
              <i key={i} style={{ top: y * 100 + "%", left: x * 100 + "%" }}>
                {i + 1}
              </i>
            ))}
          </div>
          <div className="actions">
            <button
              className="outline"
              disabled={!pts.length}
              onClick={() => setPts(pts.slice(0, -1))}
            >
              Назад на точку
            </button>
            {result && (
              <button
                className="primary"
                onClick={() => {
                  patch({
                    w: result![0],
                    d: result![1],
                    source: "Фото пола с калибровкой",
                  });
                  note(
                    "Замер передан в проект. Сверьте его рулеткой перед покупкой.",
                  );
                }}
              >
                Применить {result.join(" × ")} см
              </button>
            )}
          </div>
          {err && <p role="alert">{err}</p>}
        </>
      )}
      {msg && <p role="status">{msg}</p>}
    </details>
  );
}
