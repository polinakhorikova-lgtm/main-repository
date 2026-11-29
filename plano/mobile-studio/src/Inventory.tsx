import { useState, useRef } from "react";
import { Camera, Plus, LockKeyhole } from "lucide-react";
import { catalog, makeItem, type Kind, type Project, type Item } from "./model";
import sheet from "./collection.jpg?inline";
const names: Partial<Record<Kind, string>> = {
  chair: "Кресло",
  sofa: "Диван",
  table: "Журнальный стол",
  cabinet: "Шкаф",
  desk: "Письменный стол",
  shelf: "Стеллаж",
  lamp: "Светильник",
  rug: "Ковёр",
  plant: "Растение",
  pillow: "Подушка",
  throw: "Плед",
  vase: "Ваза",
};
async function image(src: string) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}
function silhouette(
  im: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(im, x, y, w, h, 0, 0, 48, 48);
  const data = ctx.getImageData(0, 0, 48, 48).data;
  const bg = [0, 1, 2].map(
    (k) =>
      [0, 47, 48 * 47, 2303]
        .map((i) => data[i * 4 + k])
        .sort((a, b) => a - b)[2],
  );
  const pts: number[][] = [];
  for (let j = 0; j < 48; j++)
    for (let i = 0; i < 48; i++) {
      const v = (j * 48 + i) * 4;
      if (bg.reduce((s, n, k) => s + Math.abs(data[v + k] - n), 0) > 95)
        pts.push([i, j]);
    }
  if (pts.length < 20) return null;
  const xs = pts.map((v) => v[0]),
    ys = pts.map((v) => v[1]),
    left = Math.min(...xs),
    top = Math.min(...ys),
    bw = Math.max(...xs) - left + 1,
    bh = Math.max(...ys) - top + 1,
    hist = new Array<number>(64).fill(0);
  for (const [i, j] of pts)
    hist[
      Math.floor(((i - left) * 8) / bw) + 8 * Math.floor(((j - top) * 8) / bh)
    ] += 64 / (bw * bh);
  return hist;
}
async function examine(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const im = await image(url),
      art = await image(sheet),
      q = silhouette(im, 0, 0, im.width, im.height),
      kinds: Kind[] = ["chair", "sofa", "table", "cabinet", "desk", "shelf"];
    const best = q
      ? kinds
          .map((kind, k) => {
            const desc = silhouette(
              art,
              ((k % 3) * art.width) / 3,
              (Math.floor(k / 3) * art.height) / 2,
              art.width / 3,
              art.height / 2,
            );
            return {
              kind,
              score: desc
                ? desc.reduce((s, n, j) => s + Math.abs(n - q[j]), 0)
                : Infinity,
            };
          })
          .sort((a, b) => a.score - b.score)[0]
      : null;
    const c = document.createElement("canvas"),
      scale = Math.min(1, 480 / Math.max(im.width, im.height));
    c.width = im.width * scale;
    c.height = im.height * scale;
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    return { photo: c.toDataURL("image/jpeg", 0.75), kind: best?.kind };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export default function Inventory({
  p,
  patch,
}: {
  p: Project;
  patch: (u: Partial<Project>) => void;
}) {
  const [kind, type] = useState<Kind>("sofa"),
    [photo, setPhoto] = useState(""),
    [message, note] = useState(""),
    [busy, wait] = useState(false),
    [name, setName] = useState(""),
    upload = useRef<HTMLInputElement>(null);
  return (
    <section className="guided-card inventory">
      <h2>Моя мебель</h2>
      <p>Укажите собственные предметы. Их стоимость в смете — 0 ₽.</p>
      {p.items
        .filter((i) => i.owned)
        .map((i) => (
          <div className="stockline" key={i.id}>
            {(i as Item & { photo?: string }).photo && (
              <img alt="" src={(i as Item & { photo?: string }).photo} />
            )}
            <b>{i.name}</b>
            <span>
              {i.w} × {i.d} × {i.h} см
            </span>
            {i.locked && <LockKeyhole size={15} />}
          </div>
        ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            base = catalog.find((i) => i.kind === kind)!;
          const item = {
            ...makeItem(base, 0, 0),
            sku: undefined,
            url: "",
            name: name.trim() || names[kind]!,
            shop: "Собственная мебель",
            w: Number(f.get("w")),
            d: Number(f.get("d")),
            h: Number(f.get("h")),
            locked: f.has("lock"),
            price: 0,
            owned: true,
            source: photo ? "Фото + ручной замер" : "Ручной замер",
            photo,
            verified: true,
            supplier: "",
          };
          patch({ items: [...p.items, item] });
          setPhoto("");
          setName("");
          e.currentTarget.reset();
          note("Предмет добавлен. Его можно передвинуть на плане.");
        }}
      >
        <div className="actions">
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={() => upload.current?.click()}
          >
            <Camera />
            {busy ? "Сравниваем силуэт…" : "Сфотографировать или выбрать фото"}
          </button>
          <input
            accept="image/*"
            type="file"
            ref={upload}
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              wait(true);
              try {
                const r = await examine(f);
                setPhoto(r.photo);
                if (r.kind) type(r.kind);
                note(
                  r.kind
                    ? "По силуэту похоже на «" +
                        names[r.kind] +
                        "». Проверьте тип и измерьте предмет."
                    : "Выберите тип вручную.",
                );
              } catch {
                note("Не удалось прочитать фото. Выберите JPEG или PNG.");
              } finally {
                wait(false);
              }
            }}
          />
        </div>
        {photo && <img className="stockphoto" alt="Ваш предмет" src={photo} />}
        <p role="status">{message}</p>
        <label className="field">
          Подтвердите тип
          <select value={kind} onChange={(e) => type(e.target.value as Kind)}>
            {Object.entries(names).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Название
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={names[kind]}
          />
        </label>
        <div className="triple">
          {["w", "d", "h"].map((k, j) => (
            <label className="field" key={k}>
              {["Ширина", "Глубина", "Высота"][j]}, см
              <input
                type="number"
                name={k}
                min="1"
                max="2000"
                step=".1"
                required
              />
            </label>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" name="lock" />
          Зафиксировать на плане
        </label>
        <button className="primary" disabled={busy}>
          <Plus />
          Добавить по замерам
        </button>
      </form>
    </section>
  );
}
