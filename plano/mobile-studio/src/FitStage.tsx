import { readFitPose, readFitScene, saveFit } from "./vault";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Layers, Move, Ruler } from "lucide-react";
import { Rotation } from "./ProductView";
import { modelScale } from "./Volume";
import { isTerra, productKey, dimensions, type Product } from "./model";
type Point = { x: number; y: number };
type Calibration = { points: Point[]; cm: number };
type Scene = { photo: string; ratio: number; cal: Calibration };
function savedScene(): Scene {
  return (
    readFitScene() ?? { photo: "", ratio: 4 / 3, cal: { points: [], cm: 100 } }
  );
}
export default function FitStage({
  p,
  angle,
  roomWidth,
  toPlan,
  tell,
}: {
  p: Product;
  angle: number;
  roomWidth: number;
  toPlan: () => void;
  tell: (s: string) => void;
}) {
  const key = "forma-fit-" + productKey(p);
  const video = useRef<HTMLVideoElement>(null),
    streamRef = useRef<MediaStream | null>(null),
    cameraRequest = useRef(0);
  const [live, setLive] = useState(false),
    [pending, setPending] = useState(false);
  useEffect(
    () => () => {
      cameraRequest.current++;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => {
    if (live && video.current) video.current.srcObject = streamRef.current;
  }, [live]);
  function stopCamera() {
    cameraRequest.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
    setPending(false);
  }
  async function camera() {
    if (live) {
      snapshot();
      return;
    }
    if (pending) return;
    const request = ++cameraRequest.current;
    setPending(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (request !== cameraRequest.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setLive(true);
      setScene({ photo: "", ratio: 4 / 3, cal: { cm: 100, points: [] } });
      setDraft({ cm: 100, points: [] });
      measure(true);
    } catch {
      tell(
        "Камера недоступна. Разрешите доступ в браузере или загрузите фото комнаты.",
      );
    } finally {
      if (request === cameraRequest.current) setPending(false);
    }
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return "";
    const c = document.createElement("canvas"),
      factor = Math.min(1, 1280 / v.videoWidth);
    c.width = Math.round(v.videoWidth * factor);
    c.height = Math.round(v.videoHeight * factor);
    const ctx = c.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  }
  function snapshot() {
    const frame = capture();
    if (!frame) {
      tell("Камера ещё запускается");
      return;
    }
    setScene((s) => ({ ...s, photo: frame }));
    stopCamera();
  }
  const [scene, setScene] = useState(savedScene),
    [pose, setPose] = useState(() => {
      const old = readFitPose(key) ?? { x: 50, y: 62, angle };
      return { x: old.x, y: old.y, angle: old.angle };
    }),
    [measuring, measure] = useState(false),
    [draft, setDraft] = useState<Calibration>({ points: [], cm: 100 });
  const stage = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    drag = useRef<{ x: number; y: number; pose: typeof pose } | null>(null),
    generation = useRef(0);
  const { photo, cal, ratio } = scene,
    calibrated = cal.points.length === 2 && cal.cm > 0;
  const fraction =
    photo || live
      ? calibrated
        ? Math.abs(cal.points[0].y - cal.points[1].y) / 100 / ratio / cal.cm
        : 0
      : 1 / roomWidth;
  // Width of the rendering frame expressed in physical centimetres. The chair occupies 84% of its square frame vertically.
  const frameCm = isTerra(p)
    ? p.h / 0.84
    : 640 / (modelScale(p) * Math.sqrt(1 - 0.34 ** 2));
  function begin() {
    setDraft({ points: [], cm: cal.cm || 100 });
    measure(true);
  }
  async function upload(f: File) {
    const id = ++generation.current,
      url = URL.createObjectURL(f);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const s = Math.min(1, 1440 / Math.max(image.width, image.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(image.width * s));
      c.height = Math.max(1, Math.round(image.height * s));
      const ctx = c.getContext("2d");
      if (!ctx) throw Error();
      ctx.drawImage(image, 0, 0, c.width, c.height);
      if (id === generation.current) {
        setScene({
          photo: c.toDataURL("image/jpeg", 0.82),
          ratio: c.width / c.height,
          cal: { points: [], cm: 100 },
        });
        setDraft({ points: [], cm: 100 });
        measure(true);
      }
    } catch {
      tell("Не удалось прочитать фото. Выберите JPG или PNG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function save() {
    try {
      await saveFit(key, pose, {
        ...scene,
        photo: live ? capture() : scene.photo,
      });
      tell("Примерка сохранена на устройстве");
    } catch {
      tell("Не удалось сохранить примерку. Возможно, закончилась память.");
    }
  }
  return (
    <section className="sf-fit">
      <h1>Примерка в комнате</h1>
      <p>
        {p.name} · {dimensions(p)}
      </p>
      <div
        ref={stage}
        className={"sf-stage " + (measuring ? "measuring" : "")}
        style={{ aspectRatio: ratio }}
        onClick={(e) => {
          if (!measuring) return;
          const r = e.currentTarget.getBoundingClientRect();
          const pt = {
            x: ((e.clientX - r.left) / r.width) * 100,
            y: ((e.clientY - r.top) / r.height) * 100,
          };
          setDraft({
            ...draft,
            points: draft.points.length === 1 ? [draft.points[0], pt] : [pt],
          });
        }}
      >
        {live ? (
          <video
            className="sf-roomphoto"
            autoPlay
            muted
            playsInline
            ref={video}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (v.videoHeight)
                setScene((s) => ({
                  ...s,
                  ratio: v.videoWidth / v.videoHeight,
                }));
            }}
          />
        ) : photo ? (
          <img
            className="sf-roomphoto"
            alt="Ваша комната"
            src={photo}
            onLoad={(e) => {
              const r =
                e.currentTarget.naturalWidth / e.currentTarget.naturalHeight;
              if (r !== ratio) setScene((s) => ({ ...s, ratio: r }));
            }}
          />
        ) : (
          <div className="sf-sample">
            <i />
          </div>
        )}
        {measuring &&
          draft.points.map((pt, j) => (
            <span
              key={j}
              className="measure-dot"
              style={{ left: pt.x + "%", top: pt.y + "%" }}
            >
              {j + 1}
            </span>
          ))}
        {!measuring && fraction > 0 && (
          <div
            className="sf-object"
            style={{
              left: pose.x + "%",
              top: pose.y + "%",
              width: 100 * fraction * frameCm + "%",
              aspectRatio: isTerra(p) ? 1 : "640 / 550",
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, pose };
            }}
            onPointerMove={(e) => {
              const g = drag.current,
                r = stage.current?.getBoundingClientRect();
              if (g && r)
                setPose({
                  ...g.pose,
                  x: Math.min(
                    100,
                    Math.max(0, g.pose.x + (100 * (e.clientX - g.x)) / r.width),
                  ),
                  y: Math.min(
                    100,
                    Math.max(
                      0,
                      g.pose.y + (100 * (e.clientY - g.y)) / r.height,
                    ),
                  ),
                });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            <Rotation p={p} angle={pose.angle} />
          </div>
        )}
        <span className="sf-hint">
          {measuring ? <Ruler /> : <Move />}
          {measuring
            ? "Отметьте низ и верх известного предмета"
            : live
              ? "Камера · живой вид"
              : photo
                ? "Ваше фото"
                : "Ширина демонстрационной комнаты · " + roomWidth + " см"}
        </span>
      </div>
      <div className="sf-fitcontrols">
        <button
          className="sf-action camera-start"
          disabled={pending}
          onClick={camera}
        >
          <Camera />
          {pending
            ? "Открываем камеру…"
            : live
              ? "Зафиксировать кадр"
              : "Примерить через камеру"}
        </button>
        {live && (
          <small>
            Камера в реальном времени. Держите телефон неподвижно после
            измерения. Для нового ракурса измерьте масштаб заново.
          </small>
        )}
        <button className="sf-secondary" onClick={() => file.current?.click()}>
          <Camera />
          {photo ? "Заменить фото комнаты" : "Загрузить фото комнаты"}
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              stopCamera();
              void upload(f);
            }
            e.target.value = "";
          }}
        />
        {(photo || live) &&
          (measuring ? (
            <div className="cal-box">
              <h3>Задайте масштаб фотографии</h3>
              <p>
                Выберите вертикальный предмет рядом с местом примерки. Коснитесь
                его нижней и верхней точки, затем введите измеренную высоту.
              </p>
              <label className="field">
                Высота предмета, см
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={draft.cm || ""}
                  onChange={(e) =>
                    setDraft({ ...draft, cm: e.target.valueAsNumber || 0 })
                  }
                />
              </label>
              <button
                className="sf-secondary"
                disabled={
                  draft.cm <= 0 ||
                  draft.cm > 1000 ||
                  draft.points.length !== 2 ||
                  Math.abs(draft.points[0].y - draft.points[1].y) < 2
                }
                onClick={() => {
                  setScene({ ...scene, cal: draft });
                  measure(false);
                }}
              >
                Применить измерение
              </button>
            </div>
          ) : (
            <button className="sf-secondary" onClick={begin}>
              <Ruler />
              {calibrated
                ? "Изменить измерение комнаты"
                : "Указать масштаб фото"}
            </button>
          ))}
        <label className="sf-range">
          Поворот <b>{Math.round(pose.angle)}°</b>
          <input
            type="range"
            min="0"
            max="360"
            step={isTerra(p) ? 45 : 1}
            value={pose.angle}
            onChange={(e) => setPose({ ...pose, angle: +e.target.value })}
          />
        </label>
        <button
          className="sf-action"
          disabled={measuring || !fraction}
          onClick={save}
        >
          <Check />
          Сохранить примерку
        </button>
        <button className="sf-secondary" onClick={toPlan}>
          <Layers />
          Добавить на план и проверить место
        </button>
        <small>
          {photo
            ? "Масштаб фото приблизителен и верен только на глубине измеренного предмета. "
            : ""}
          План проверяет стены, открывание двери и проходы по размерам в
          сантиметрах.
        </small>
      </div>
    </section>
  );
}
