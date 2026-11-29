import { memo, useEffect, useRef } from "react";
import type { Product } from "./model";
import {
  buildMesh,
  effectiveHeight,
  type Mesh,
  type Surface,
} from "./productMesh";

export const modelScale = (product: Product) =>
  Math.min(
    (640 * 0.8) / Math.max(1, Math.hypot(product.w, product.d)),
    (550 * 0.8) /
      (effectiveHeight(product) + Math.hypot(product.w, product.d) * 0.34),
  );

const grain = new Float32Array(4096);
for (let i = 0, seed = 1049; i < grain.length; i++) {
  seed = (seed * 16807) % 2147483647;
  grain[i] = seed / 2147483647 - 0.5;
}
const textile = (surface: Surface) => surface === "linen";
const studioElevation = 0.34,
  upright = Math.sqrt(1 - studioElevation ** 2);
function draw(
  canvas: HTMLCanvasElement,
  product: Product,
  mesh: Mesh[],
  angle: number,
  width: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const height = Math.round((width * 550) / 640);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const size = width / 640,
    scale = modelScale(product) * size,
    h = effectiveHeight(product);
  const radians = (angle * Math.PI) / 180,
    cs = Math.cos(radians),
    sn = Math.sin(radians);
  const img = ctx.createImageData(width, height),
    pixels = img.data,
    depths = new Float32Array(width * height);
  depths.fill(-Infinity);
  const ground = height * 0.53 + (h / 2) * upright * scale;
  // The shadow follows the footprint as the object turns and stays transparent in room previews.
  const shadowW = Math.max(
    1,
    Math.hypot(product.w * cs, product.d * sn) * scale * 0.62,
  );
  const shadowD = Math.max(
    2 * size,
    Math.hypot(product.w * sn, product.d * cs) * scale * 0.205,
  );
  const middle = width * 0.505;
  for (
    let y = Math.max(0, Math.floor(ground - shadowD));
    y < Math.min(height, ground + shadowD);
    y++
  ) {
    const fy = ((y - ground) / shadowD) ** 2;
    for (
      let x = Math.max(0, Math.floor(middle - shadowW));
      x < Math.min(width, middle + shadowW);
      x++
    ) {
      const r = 1 - fy - ((x - middle) / shadowW) ** 2;
      if (r <= 0) continue;
      const k = (y * width + x) * 4;
      pixels[k] = 64;
      pixels[k + 1] = 46;
      pixels[k + 2] = 32;
      pixels[k + 3] = Math.round(53 * r * r);
    }
  }
  const pattern = /созвездия/i.test(product.name)
    ? "stars"
    : /ромб/i.test(product.name)
      ? "diamond"
      : /мотив/i.test(product.name)
        ? "arc"
        : product.kind === "rug"
          ? "rug"
          : "";
  for (const { points, normals, faces, rgb, surface } of mesh) {
    const isCloth = textile(surface),
      isWood = surface === "wood",
      glossy =
        surface === "glass" || surface === "glaze" || surface === "metal";
    const vertices = points.map(([x, y, z], i) => {
      const vx = x * cs - y * sn,
        vy = x * sn + y * cs,
        [nx, ny, nz] = normals[i];
      const dx = nx * cs - ny * sn,
        dy = nx * sn + ny * cs;
      const diffuse = -dx * 0.43 - dy * 0.5 + nz * 0.75;
      const shine = glossy
        ? Math.max(0, -dx * 0.25 - dy * 0.72 + nz * 0.64) ** 15 * 0.18
        : 0;
      const light =
        0.61 +
        0.36 * Math.max(0, diffuse) +
        0.085 * nz +
        (0.047 * z) / h +
        shine;
      const glass =
        surface === "glass"
          ? (1 - Math.abs(-dy * upright + nz * studioElevation)) ** 3
          : 0;
      return {
        glass,
        texX: x / product.w,
        texY: y / product.d,
        x: width / 2 + vx * scale,
        y: ground - (vy * studioElevation + z * upright) * scale,
        depth: -vy * upright + z * studioElevation,
        light,
        texture: x * 0.08 + y * 0.95 + z * 0.17,
      };
    });
    for (const face of faces) {
      const a = vertices[face[0]],
        b = vertices[face[1]],
        c = vertices[face[2]];
      const bx = b.x - a.x,
        by = b.y - a.y,
        cx = c.x - a.x,
        cy = c.y - a.y,
        det = bx * cy - by * cx;
      if (Math.abs(det) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
      const db = b.depth - a.depth,
        dc = c.depth - a.depth,
        lb = b.light - a.light,
        lc = c.light - a.light;
      const tb = b.texture - a.texture,
        tc = c.texture - a.texture;
      const du = cy / det,
        dv = -by / det;
      for (let y = y0; y <= y1; y++) {
        const yy = y + 0.5 - a.y,
          xx = x0 + 0.5 - a.x;
        let u = (xx * cy - yy * cx) / det,
          v = (bx * yy - by * xx) / det;
        for (let x = x0; x <= x1; x++, u += du, v += dv) {
          if (u < 0 || v < 0 || u + v > 1) continue;
          const k = y * width + x,
            z = a.depth + u * db + v * dc;
          if (z < depths[k]) continue;
          depths[k] = z;
          const n = grain[((y & 63) << 6) + (x & 63)];
          let variation = n * (isCloth ? 0.055 : 0.016);
          if (isWood) {
            const grainPhase = a.texture + u * tb + v * tc;
            variation +=
              0.036 *
                Math.sin(grainPhase * 3 + 0.51 * Math.sin(grainPhase * 0.32)) +
              0.024 * Math.sin(grainPhase * 0.75);
          } else if (isCloth) variation += (x + y) % 3 === 0 ? 0.012 : -0.006;
          if (isCloth && pattern) {
            const tx = a.texX + u * (b.texX - a.texX) + v * (c.texX - a.texX),
              ty = a.texY + u * (b.texY - a.texY) + v * (c.texY - a.texY);
            if (pattern === "diamond") {
              const line = Math.abs(
                Math.abs(((tx * 5 + 3) % 1) - 0.5) +
                  Math.abs(((ty * 7 + 4) % 1) - 0.5) -
                  0.48,
              );
              if (line < 0.055) variation += 0.17;
            } else if (pattern === "stars") {
              const gx = tx * 8 + 5,
                gy = ty * 11 + 6,
                seed =
                  grain[(Math.floor(gx) * 13 + Math.floor(gy) * 57) & 4095];
              const dx = (gx % 1) - 0.5 - seed * 0.5,
                dy = (gy % 1) - 0.5 + seed * 0.45;
              if (
                Math.abs(dx) * Math.abs(dy) < 0.003 &&
                Math.abs(dx) + Math.abs(dy) < 0.18
              )
                variation += 0.42;
            } else if (pattern === "arc") {
              const stripe = (Math.hypot(tx + 0.39, ty - 0.42) * 9) % 1;
              if (stripe < 0.18) variation += 0.27;
            } else if (pattern === "rug") {
              const stripe = Math.abs(Math.abs(ty) - 0.385);
              if (stripe < 0.012 || Math.abs(stripe - 0.03) < 0.004)
                variation -= 0.1;
              variation += 0.032 * Math.cos((tx * 12 + ty * 4) * Math.PI);
            }
          }
          const glass =
            a.glass + u * (b.glass - a.glass) + v * (c.glass - a.glass);
          const l = a.light + u * lb + v * lc + variation,
            o = k * 4;
          const highlight = glass * 49;
          pixels[o] = rgb[0] * l + 4 + highlight;
          pixels[o + 1] = rgb[1] * l + 3 + highlight;
          pixels[o + 2] = rgb[2] * l + 2 + highlight;
          pixels[o + 3] = surface === "glass" ? 156 + glass * 95 : 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}
const Volume = memo(function Volume({
  product,
  angle,
  thumbnail = false,
}: {
  product: Product;
  angle: number;
  thumbnail?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const geometry = useRef<{ key: string; mesh: Mesh[] } | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    let visible = !thumbnail;
    const render = () => {
      const key = JSON.stringify([
        product.kind,
        product.name,
        product.w,
        product.d,
        product.h,
        product.material,
        product.color,
      ]);
      if (geometry.current?.key !== key)
        geometry.current = { key, mesh: buildMesh(product) };
      const width = Math.min(
        thumbnail ? 560 : 840,
        Math.max(
          128,
          Math.round(
            (node.clientWidth || 320) *
              Math.min(window.devicePixelRatio || 1, 1.5),
          ),
        ),
      );
      draw(node, product, geometry.current.mesh, angle, width);
    };
    const paint = () => {
      if (!visible) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    };
    let observer: IntersectionObserver | undefined;
    if (thumbnail && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          visible = entries.some((e) => e.isIntersecting);
          if (visible) {
            paint();
            observer?.disconnect();
          }
        },
        { rootMargin: "160px" },
      );
      observer.observe(node);
    } else {
      visible = true;
      paint();
    }
    const resize =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(paint)
        : undefined;
    resize?.observe(node);
    window.addEventListener("beforeprint", render);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      resize?.disconnect();
      window.removeEventListener("beforeprint", render);
    };
  }, [product, angle, thumbnail]);
  return (
    <canvas
      ref={ref}
      width={640}
      height={550}
      aria-label={product.name + " · объёмная модель"}
      role="img"
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "contain",
      }}
    />
  );
});
export default Volume;
