import { useEffect, useRef } from "react";
import Volume from "./Volume";
import { isTerra, type Product } from "./model";
import turntableUrl from "./terra-turn.png?inline";

export const usesTerraPhoto = isTerra;
let sprite: Promise<HTMLImageElement> | undefined;
const tintedFrames = new Map<string, HTMLCanvasElement>();
function frameFor(frame: number, color: string) {
  sprite ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      sprite = undefined;
      reject(new Error("Не удалось открыть ракурсы кресла"));
    };
    img.src = turntableUrl;
  });
  return sprite.then((img) => {
    const key = color + "-" + frame;
    const existing = tintedFrames.get(key);
    if (existing) return existing;
    const canvas = document.createElement("canvas"),
      size = 448;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const w = img.naturalWidth / 4,
      h = img.naturalHeight / 2;
    ctx.drawImage(
      img,
      (frame % 4) * w,
      Math.floor(frame / 4) * h,
      w,
      h,
      0,
      0,
      size,
      size,
    );
    const data = ctx.getImageData(0, 0, size, size),
      px = data.data;
    const channels = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const k = (y * size + x) * 4;
        if (!px[k + 3]) continue;
        const r = px[k],
          g = px[k + 1],
          b = px[k + 2];
        // The frame is transparent. Olive upholstery has less red than the wooden feet.
        const mask = Math.min(
          1,
          Math.max(0, (0.23 - (r - g) / Math.max(1, g)) * 11),
        );
        const luminance = (r * 0.24 + g * 0.62 + b * 0.14) / 145;
        for (let c = 0; c < 3; c++)
          px[k + c] =
            px[k + c] * (1 - mask) +
            (channels[c] * luminance + Math.max(0, luminance - 1) * 22) * mask;
      }
    ctx.putImageData(data, 0, 0);
    if (tintedFrames.size >= 24)
      tintedFrames.delete(tintedFrames.keys().next().value!);
    tintedFrames.set(key, canvas);
    return canvas;
  });
}
function TerraFrame({ p, frame }: { p: Product; frame: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!p.color || !/^#[0-9a-f]{6}$/i.test(p.color)) return;
    let active = true;
    frameFor(frame, p.color)
      .then((img) => {
        if (!active || !ref.current) return;
        const ctx = ref.current.getContext("2d");
        ctx?.clearRect(0, 0, img.width, img.height);
        ctx?.drawImage(img, 0, 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [frame, p.color]);
  const label = p.name + ", ракурс " + frame * 45 + "°";
  return (
    <div className="terra-wrap">
      {p.color ? (
        <canvas
          ref={ref}
          width={448}
          height={448}
          role="img"
          aria-label={label}
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            aspectRatio: "1",
          }}
        />
      ) : (
        <div
          role="img"
          aria-label={label}
          className="terra-frame"
          style={{
            backgroundPosition:
              ((frame % 4) * 100) / 3 +
              "% " +
              Math.floor(frame / 4) * 100 +
              "%",
          }}
        />
      )}
    </div>
  );
}
export function ProductPhoto({ p }: { p: Product }) {
  return (
    <div className="model-photo">
      {isTerra(p) ? (
        <TerraFrame p={p} frame={1} />
      ) : (
        <Volume product={p} angle={-28} thumbnail />
      )}
    </div>
  );
}
export function Rotation({ p, angle }: { p: Product; angle: number }) {
  if (!isTerra(p)) return <Volume product={p} angle={angle} />;
  return <TerraFrame p={p} frame={((Math.round(angle / 45) % 8) + 8) % 8} />;
}
