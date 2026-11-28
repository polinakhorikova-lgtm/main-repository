import { useEffect, useRef, useMemo } from "react";
import { type Product } from "./model";

type Vec = [number, number, number];
type Face = { v: Vec[]; color: number[] };
const wood = [180, 137, 92],
  olive = [116, 122, 79],
  cream = [201, 188, 162],
  iron = [62, 60, 53];
function shape(
  faces: Face[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  col: number[],
  round = false,
  ellipse = false,
) {
  if (!round) {
    const corners: Vec[] = [];
    for (const z of [-1, 1])
      for (const y of [-1, 1])
        for (const x of [-1, 1])
          corners.push([cx + (x * w) / 2, cy + (y * d) / 2, cz + (z * h) / 2]);
    for (const ids of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ])
      faces.push({ v: ids.map((i) => corners[i]), color: col });
    return;
  }
  const pow = (a: number, n: number) => Math.sign(a) * Math.pow(Math.abs(a), n);
  const pos = (i: number, j: number): Vec => {
    const a = (i * Math.PI) / 16 - Math.PI / 2,
      b = (j * Math.PI) / 16,
      r = pow(Math.cos(a), 0.34);
    return [
      cx + (w / 2) * r * pow(Math.cos(b), ellipse ? 1 : 0.48),
      cy + (d / 2) * r * pow(Math.sin(b), ellipse ? 1 : 0.48),
      cz + (h / 2) * pow(Math.sin(a), 0.34),
    ];
  };
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 32; j++)
      faces.push({
        v: [pos(i, j), pos(i, j + 1), pos(i + 1, j + 1), pos(i + 1, j)],
        color: col,
      });
}
function mesh(p: Product) {
  const f: Face[] = [],
    { w, d, h, kind } = p;
  const part = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    col: number[],
    r = false,
    e = false,
  ) => shape(f, x * w, y * d, z * h, a * w, b * d, c * h, col, r, e);
  if (kind === "chair" || kind === "sofa") {
    const c = kind === "chair" ? olive : cream;
    for (const x of [-0.37, 0.37])
      for (const y of [-0.35, 0.35]) part(x, y, 0.15, 0.055, 0.068, 0.3, wood);
    part(0, 0, 0.32, 0.93, 0.86, 0.24, c, true);
    part(0, 0.34, 0.67, 0.89, 0.31, 0.66, c, true);
    for (const x of [-0.41, 0.41])
      part(x, -0.015, 0.51, 0.18, 0.94, 0.45, c, true);
    const n = kind === "chair" ? 1 : 2;
    for (let j = 0; j < n; j++)
      part(
        ((j - (n - 1) / 2) * 0.68) / n,
        -0.12,
        0.46,
        0.69 / n,
        0.69,
        0.19,
        c,
        true,
      );
  } else if (kind === "desk" || kind === "table") {
    const t = kind === "table";
    for (const x of [-0.33, 0.33])
      for (const y of [-0.29, 0.29])
        part(
          x,
          y,
          0.45,
          t ? 0.115 : 0.038,
          t ? 0.17 : 0.055,
          0.89,
          iron,
          t,
          t,
        );
    part(0, 0, 0.94, 1, 1, 0.12, t?[235,232,221]:wood, t, t);
  } else {
    for (const x of [-0.48, 0.48]) part(x, 0, 0.5, 0.04, 1, 1, wood);
    part(0, 0.48, 0.5, 1, 0.04, 1, wood);
    for (const z of kind === "cabinet"
      ? [0.025, 0.975]
      : [0.025, 0.26, 0.5, 0.74, 0.975])
      part(0, 0, z, 1, 1, 0.05, wood);
    if (kind === "cabinet")
      for (const x of [-0.245, 0.245]) {
        part(x, -0.49, 0.5, 0.475, 0.055, 0.94, wood);
        part(x * 0.18, -0.53, 0.48, 0.018, 0.035, 0.15, iron);
      }
  }
  return f;
}
export const modelScale=(product:Product)=>Math.min(640*.8/Math.hypot(product.w,product.d),550*.8/(product.h+Math.hypot(product.w,product.d)*.34));
export default function Volume({
  product,
  angle,
}: {
  product: Product;
  angle: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    faces = useMemo(() => mesh(product), [product]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = 640,
      H = 550;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    const theta = (angle * Math.PI) / 180,
      c = Math.cos(theta),
      s = Math.sin(theta),
      e = 0.34,
      t = Math.sqrt(1 - e * e);
    const scale=modelScale(product);
    function project([x, y, z]: Vec) {
      const u = x * c - y * s,
        v = x * s + y * c;
      return [
        W / 2 + u * scale,
        H * 0.53 - (v * e + (z - product.h / 2) * t) * scale,
        -v * t + z * e,
      ];
    }
    const ground = project([0, 0, 0]);
    ctx.save();
    ctx.translate(W / 2, ground[1]);
    ctx.scale(1, 0.25);
    const shadow = ctx.createRadialGradient(
      0,
      0,
      0,
      0,
      0,
      product.w * scale * 0.58,
    );
    shadow.addColorStop(0, "#38271944");
    shadow.addColorStop(1, "#38271900");
    ctx.fillStyle = shadow;
    ctx.fillRect(-W, -H, W * 2, H * 2);
    ctx.restore();
    const projected = faces
      .map((f) => {
        const points = f.v.map(project),
          depth = points.reduce((sum, v) => sum + v[2], 0) / 4;
        return { points, depth, col: f.color, v: f.v };
      })
      .sort((a, b) => a.depth - b.depth);
    for (const f of projected) {
      const [a, b, c0] = f.v;
      const u = b.map((v, j) => v - a[j]),
        v = c0.map((n, j) => n - a[j]);
      const nx = u[1] * v[2] - u[2] * v[1],
        ny = u[2] * v[0] - u[0] * v[2],
        nz = u[0] * v[1] - u[1] * v[0];
      const light =
        0.78 +
        (0.24 * (-nx * 0.4 - ny * 0.55 + nz * 0.75)) /
          (Math.hypot(nx, ny, nz) || 1);
      ctx.fillStyle =
        "rgb(" + f.col.map((n) => Math.round(n * light)).join(",") + ")";
      ctx.beginPath();
      f.points.forEach(([x, y], j) =>
        j ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
  }, [faces, product, angle]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={"Объёмная модель · " + product.name}
      style={{ width: "100%", height: "100%", objectFit: "contain" }}
    />
  );
}
