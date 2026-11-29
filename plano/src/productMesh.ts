import type { Product } from "./model";

export type Vec = [number, number, number];
type RGB = [number, number, number];
export type Surface = "linen" | "wood" | "metal" | "glaze" | "glass" | "leaf";
export type Mesh = {
  points: Vec[];
  normals: Vec[];
  faces: [number, number, number][];
  rgb: RGB;
  surface: Surface;
};
type PointAt = (u: number, v: number) => Vec;
const tau = Math.PI * 2;
const pow = (a: number, e: number) => Math.sign(a) * Math.abs(a) ** e;
export const unit = ([x, y, z]: Vec): Vec => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const rgb = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];
const tone = (s: string, k: number) =>
  "#" +
  rgb(s)
    .map((v) =>
      Math.min(255, Math.round(v * k))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export const effectiveHeight = (p: Product) =>
  p.h ||
  Math.max(
    1,
    Math.min(p.w, p.d) *
      (p.kind === "pillow" ? 0.28 : p.kind === "throw" ? 0.036 : 0.012),
  );
export function buildMesh(p: Product) {
  const result: Mesh[] = [];
  const { w, d, kind } = p,
    h = effectiveHeight(p);
  const wood = "#ae8258",
    dark = "#363933",
    brass = "#ac9168",
    pale = "#e9e1d1";
  const named = (re: RegExp) => re.test(p.name.toLowerCase());
  const palette: [RegExp, string][] = [
    [/слим/, "#c0a286"],
    [/варадеро/, "#9b9f99"],
    [/белек/, "#6f8791"],
    [/бриз/, "#bb966f"],
    [/apollo/, "#ae826c"],
    [/моуд/, "#91a18d"],
    [/берген/, "#6c776b"],
    [/post/, "#9f765e"],
    [/сж-11/, "#c09b76"],
    [/gemma/, "#9a8c75"],
    [/scandi/, "#9da087"],
    [/melisa/, "#bca78e"],
    [/ромб/, "#bc9c83"],
    [/созвездия/, "#758696"],
    [/мотив/, "#d2b792"],
    [/тауп/, "#a89989"],
    [/22hdl/, "#a6c2b0"],
    [/23hdl0530/, "#c6af8d"],
  ];
  const col =
    p.color && /^#[0-9a-f]{6}$/i.test(p.color)
      ? p.color
      : palette.find(([pattern]) => named(pattern))?.[1] ||
        {
          sofa: "#c5bba5",
          chair: "#919772",
          pillow: "#be9278",
          throw: "#c6b192",
          table: "#e3dbcb",
          desk: wood,
          cabinet: wood,
          shelf: wood,
          lamp: pale,
          rug: "#c8b28d",
          plant: "#668055",
          vase: "#ba856b",
        }[kind] ||
        pale;
  function patch(
    color: string,
    surface: Surface,
    at: PointAt,
    nu: number,
    nv: number,
  ) {
    const points: Vec[] = [],
      normals: Vec[] = [],
      faces: Mesh["faces"] = [];
    const world = (u: number, v: number): Vec => {
      const [a, b, c] = at(u, v);
      return [a * w, b * d, c * h];
    };
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv,
          eps = 0.0001;
        points.push(world(u, v));
        const vv = Math.max(eps, Math.min(1 - eps, v));
        const du = minus(world(u + eps, vv), world(u - eps, vv));
        const dv = minus(world(u, vv + eps), world(u, vv - eps));
        normals.push(unit(cross(du, dv)));
        if (i < nu && j < nv) {
          const a = j * (nu + 1) + i,
            b = a + nu + 1;
          faces.push([a, a + 1, b], [a + 1, b + 1, b]);
        }
      }
    result.push({ points, normals, faces, rgb: rgb(color), surface });
  }
  function cushion(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    color: string,
    surface: Surface = "linen",
    edge = 0.42,
    plan = 0.4,
    tilt = 0,
  ) {
    patch(
      color,
      surface,
      (u, v) => {
        const q = tau * u,
          t = (v - 0.5) * Math.PI,
          r = pow(Math.cos(t), edge),
          dz = (pow(Math.sin(t), edge) * c) / 2;
        return [
          x + (a / 2) * r * pow(Math.cos(q), plan),
          y + (b / 2) * r * pow(Math.sin(q), plan) + dz * tilt,
          z + dz,
        ];
      },
      32,
      14,
    );
  }
  function rod(
    start: Vec,
    end: Vec,
    ra: number,
    rb: number,
    color: string,
    surface: Surface = "wood",
    sides = 12,
  ) {
    const a: Vec = [start[0] * w, start[1] * d, start[2] * h],
      b: Vec = [end[0] * w, end[1] * d, end[2] * h];
    const dir = unit(minus(b, a)),
      side = unit(cross(Math.abs(dir[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], dir)),
      front = cross(dir, side);
    patch(
      color,
      surface,
      (u, v) => {
        const r = (ra + (rb - ra) * v) * Math.min(w, d),
          q = tau * u;
        return [0, 1, 2].map(
          (k) =>
            (a[k] +
              (b[k] - a[k]) * v +
              r * (side[k] * Math.cos(q) + front[k] * Math.sin(q))) /
            [w, d, h][k],
        ) as Vec;
      },
      sides,
      1,
    );
  }
  function lathe(
    x: number,
    y: number,
    profile: number[][],
    color: string,
    surface: Surface = "glaze",
    flutes = 0,
  ) {
    for (let i = 1; i < profile.length; i++) {
      const [z0, r0] = profile[i - 1],
        [z1, r1] = profile[i];
      patch(
        color,
        surface,
        (u, v) => {
          const q = tau * u,
            r =
              (r0 + (r1 - r0) * v) *
              (1 + (flutes ? 0.018 * Math.cos(q * flutes) : 0));
          return [x + r * Math.cos(q), y + r * Math.sin(q), z0 + (z1 - z0) * v];
        },
        flutes ? 72 : 40,
        1,
      );
      if (surface === "glass" && !flutes) {
        const part = result[result.length - 1],
          segments = 40;
        for (let index = 0; index < part.normals.length; index++) {
          const ring = i - 1 + Math.floor(index / (segments + 1)),
            prev = profile[Math.max(0, ring - 1)],
            next = profile[Math.min(profile.length - 1, ring + 1)];
          const dz = (next[0] - prev[0]) * h,
            dr = next[1] - prev[1],
            q = (tau * (index % (segments + 1))) / segments;
          part.normals[index] = unit([
            Math.cos(q) * dz * d,
            Math.sin(q) * dz * w,
            -dr * w * d,
          ]);
        }
      }
    }
  }
  function board(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    color: string,
    surface: Surface = "wood",
  ) {
    const corners: Vec[] = [];
    for (const k of [-1, 1])
      for (const j of [-1, 1])
        for (const i of [-1, 1])
          corners.push([x + (i * a) / 2, y + (j * b) / 2, z + (k * c) / 2]);
    for (const [ai, bi, ci] of [
      [0, 2, 1],
      [4, 5, 6],
      [0, 1, 4],
      [2, 6, 3],
      [0, 4, 2],
      [1, 3, 5],
    ]) {
      const A = corners[ai],
        U = minus(corners[bi], A),
        V = minus(corners[ci], A);
      patch(
        color,
        surface,
        (u, v) => [
          A[0] + U[0] * u + V[0] * v,
          A[1] + U[1] * u + V[1] * v,
          A[2] + U[2] * u + V[2] * v,
        ],
        1,
        1,
      );
    }
  }
  function legs(top: number, r: number, color: string, splay = 0.05) {
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        rod(
          [x * (0.34 + splay), y * (0.31 + splay), 0],
          [x * 0.34, y * 0.31, top],
          r * 0.72,
          r,
          color,
        );
  }
  if (kind === "chair" && named(/^стул/)) {
    const wooden = named(/бриз/);
    legs(
      0.49,
      wooden ? 0.033 : 0.022,
      wooden ? col : dark,
      wooden ? 0.025 : 0.1,
    );
    cushion(
      0,
      -0.014,
      0.472,
      0.93,
      0.92,
      0.088,
      col,
      wooden ? "wood" : "linen",
      0.48,
      0.58,
    );
    if (wooden) {
      for (const x of [-0.394, 0.394])
        rod([x, 0.32, 0.43], [x, 0.43, 0.99], 0.034, 0.029, col);
      for (let i = 0; i < 4; i++)
        board(0, 0.406 + i * 0.007, 0.73 + i * 0.076, 0.8, 0.053, 0.059, col);
    } else {
      cushion(
        0,
        0.307,
        0.727,
        0.94,
        0.16,
        0.536,
        col,
        "linen",
        0.71,
        0.62,
        0.24,
      );
      if (named(/моуд/))
        for (const x of [-1, 1])
          cushion(
            x * 0.42,
            0.015,
            0.57,
            0.14,
            0.7,
            0.24,
            col,
            "linen",
            0.62,
            0.78,
            0.31,
          );
    }
  } else if (kind === "sofa" || kind === "chair") {
    const seatCount = kind === "chair" ? 1 : w > 235 ? 3 : 2;
    const corner = named(/угловой/),
      armless = named(/варадеро|белек/),
      offset = corner ? 0.138 : 0,
      depth = corner ? 0.7 : 1,
      seatWidth = armless ? 0.96 : 0.75;
    legs(0.24, 0.033, armless ? dark : wood);
    cushion(0, offset, 0.285, 0.97, 0.93 * depth, 0.24, tone(col, 0.86));
    cushion(0, 0.365, 0.62, 0.95, 0.25, 0.73, col, "linen", 0.42, 0.38, 0.1);
    if (!armless)
      for (const side of [-1, 1])
        cushion(
          side * 0.433,
          offset - 0.01,
          0.51,
          0.135,
          0.94 * depth,
          0.44,
          col,
        );
    if (corner)
      cushion(-0.194, -0.208, 0.32, 0.388, 0.56, 0.29, tone(col, 0.94));
    for (let i = 0; i < seatCount; i++) {
      const x = ((i + 0.5) / seatCount - 0.5) * seatWidth;
      cushion(
        x,
        corner && i === 0 ? -0.13 : offset - 0.075,
        0.438,
        seatWidth / seatCount,
        corner && i === 0 ? 0.74 : 0.73 * depth,
        0.17,
        col,
      );
      cushion(
        x,
        0.242,
        0.684,
        seatWidth / seatCount,
        0.2,
        0.48,
        tone(col, 1.025),
        "linen",
        0.55,
        0.54,
        0.26,
      );
    }
  } else if (kind === "table" || kind === "desk") {
    const round =
      kind === "table" &&
      !named(/сж-11/) &&
      (w / d < 1.22 || named(/круг|овал/));
    const metal = /металл/i.test(p.material);
    if (round) {
      lathe(
        0,
        0,
        [
          [0.925, 0],
          [0.925, 0.488],
          [0.94, 0.5],
          [0.986, 0.5],
          [1, 0.488],
          [1, 0],
        ],
        col,
        metal ? "metal" : "wood",
      );
      if (named(/моямебель/)) legs(0.933, 0.025, dark, 0);
      else if (named(/берген/)) {
        legs(0.94, 0.025, tone(col, 0.82), 0.065);
        lathe(
          0,
          0,
          [
            [0.19, 0],
            [0.19, 0.37],
            [0.208, 0.37],
            [0.208, 0],
          ],
          col,
          "metal",
        );
      } else
        lathe(
          0,
          0,
          [
            [0, 0.32],
            [0.025, 0.35],
            [0.05, 0.35],
            [0.1, 0.16],
            [0.25, 0.09],
            [0.9, 0.085],
            [0.925, 0.19],
          ],
          tone(col, 0.78),
          metal ? "metal" : "wood",
        );
    } else {
      legs(
        0.945,
        kind === "desk" ? 0.029 : 0.042,
        metal ? dark : tone(col, 0.82),
      );
      board(0, 0, 0.966, 1, 1, 0.068, col);
      if (kind === "desk")
        board(0.235, 0.025, 0.862, 0.38, 0.76, 0.135, tone(col, 0.91));
    }
  } else if (kind === "cabinet" || kind === "shelf") {
    const wardrobe = kind === "cabinet",
      t = Math.min(2.5 / w, 0.06),
      v = Math.min(2.5 / h, 0.045);
    const openFrame = !wardrobe && /металл/i.test(p.material);
    if (openFrame) {
      for (const x of [-0.475, 0.475])
        for (const y of [-0.455, 0.455])
          board(x, y, 0.5, 0.037, 0.066, 1, dark, "metal");
      rod(
        [-0.46, 0.455, 0.04],
        [0.46, 0.455, 0.95],
        0.012,
        0.012,
        dark,
        "metal",
      );
    } else board(0, 0.48, 0.5, 0.988, 0.035, 0.97, tone(col, 0.77));
    if (!openFrame)
      for (const x of [-1, 1]) board(x * (0.5 - t / 2), 0, 0.5, t, 1, 1, col);
    for (const z of wardrobe
      ? [v / 2, 1 - v / 2]
      : [v / 2, 0.253, 0.5, 0.747, 1 - v / 2])
      board(0, 0, z, 1 - 2 * t, 1, v, col);
    if (wardrobe)
      for (const x of [-1, 1]) {
        board(x * 0.247, -0.489, 0.5, 0.487, 0.035, 0.988, tone(col, 0.97));
        rod(
          [x * 0.044, -0.526, 0.43],
          [x * 0.044, -0.526, 0.56],
          0.012,
          0.012,
          dark,
          "metal",
        );
        for (const z of [0.435, 0.555])
          rod(
            [x * 0.044, -0.503, z],
            [x * 0.044, -0.526, z],
            0.009,
            0.009,
            dark,
            "metal",
          );
      }
  } else if (kind === "lamp") {
    lathe(
      0,
      0,
      [
        [0, 0.25],
        [0.012, 0.27],
        [0.032, 0.27],
        [0.05, 0.23],
        [0.055, 0],
      ],
      dark,
      "metal",
    );
    if (named(/хюгге/))
      lathe(
        0,
        0,
        [
          [0.05, 0.18],
          [0.085, 0.2],
          [0.38, 0.12],
          [0.67, 0.073],
          [0.74, 0.08],
        ],
        wood,
        "wood",
      );
    else rod([0, 0, 0.05], [0, 0, 0.76], 0.021, 0.021, brass, "metal");
    lathe(
      0,
      0,
      [
        [0.652, 0.48],
        [0.661, 0.497],
        [0.677, 0.495],
        [0.989, 0.34],
        [1, 0.33],
        [1, 0.303],
      ],
      col,
      named(/gemma/) ? "metal" : "linen",
    );
    lathe(
      0,
      0,
      [
        [0.999, 0.303],
        [0.681, 0.467],
        [0.65, 0.477],
      ],
      tone(col, 0.84),
      "linen",
    );
  } else if (kind === "vase") {
    const tall = h > w * 1.6;
    lathe(
      0,
      0,
      [
        [0, 0],
        [0, 0.24],
        [0.035, 0.3],
        [0.1, 0.4],
        [0.23, 0.48],
        [0.38, 0.493],
        [0.52, 0.46],
        [0.66, 0.37],
        [0.77, 0.245],
        [0.85, tall ? 0.16 : 0.24],
        [0.97, tall ? 0.16 : 0.25],
        [0.99, tall ? 0.18 : 0.27],
        [1, tall ? 0.175 : 0.265],
        [1, tall ? 0.135 : 0.225],
        [0.96, tall ? 0.125 : 0.218],
        [0.83, tall ? 0.12 : 0.21],
      ],
      col,
      "glass",
      named(/риф|гофр/) ? 18 : 0,
    );
    lathe(
      0,
      0,
      [
        [0.83, tall ? 0.12 : 0.21],
        [0.82, 0],
      ],
      tone(col, 0.47),
      "glaze",
    );
  } else if (kind === "plant") {
    const planter = named(/ящике/);
    if (planter) {
      board(0, 0, 0.16, 0.96, 0.9, 0.32, pale);
      board(0, 0, 0.323, 0.89, 0.81, 0.012, "#604e3e");
    } else
      lathe(
        0,
        0,
        [
          [0, 0.17],
          [0.015, 0.18],
          [0.29, 0.23],
          [0.31, 0.233],
          [0.32, 0.225],
          [0.32, 0.205],
        ],
        pale,
      );
    if (!planter)
      lathe(
        0,
        0,
        [
          [0.307, 0.211],
          [0.307, 0],
        ],
        "#564637",
        "wood",
      );
    if (planter)
      for (let i = 0; i < 14; i++) {
        const q = i * 2.4,
          x = (i / 13 - 0.5) * 0.83,
          y = 0.22 * Math.sin(q),
          z = 0.63 + 0.31 * (0.5 + 0.5 * Math.cos(i * 2));
        rod(
          [x * 0.92, 0, 0.32],
          [x, y, z],
          0.012,
          0.006,
          tone(col, 0.72),
          "leaf",
          6,
        );
        for (let j = 0; j < 5; j++) {
          const a = (j * tau) / 5;
          cushion(
            x + 0.031 * Math.cos(a),
            y + 0.083 * Math.sin(a),
            z + 0.022,
            0.081,
            0.15,
            0.065,
            i % 3 ? "#ddd5b4" : "#f3e9d9",
            "linen",
            0.84,
            0.92,
          );
        }
      }
    for (let i = 0; i < 20; i++) {
      const q = i * 2.39996,
        layer = i / 19,
        reach = 0.43 - 0.23 * layer,
        z = 0.43 + 0.54 * layer;
      const ox = reach * 0.46 * Math.cos(q),
        oy = reach * 0.46 * Math.sin(q);
      rod(
        [0.025 * Math.cos(q), 0.025 * Math.sin(q), 0.305],
        [ox, oy, z],
        0.007,
        0.003,
        tone(col, 0.63),
        "leaf",
        6,
      );
      patch(
        tone(col, 0.76 + (i % 5) * 0.075),
        "leaf",
        (u, v) => {
          const wide = Math.sin(Math.PI * v) ** 0.82 * 0.072 * (2 * u - 1),
            rad = reach * 0.64 * v;
          return [
            ox + rad * Math.cos(q) - wide * Math.sin(q),
            oy + rad * Math.sin(q) + wide * Math.cos(q),
            z +
              Math.sin(Math.PI * v) * 0.045 -
              v * 0.065 -
              Math.abs(2 * u - 1) * Math.sin(Math.PI * v) * 0.027,
          ];
        },
        4,
        9,
      );
    }
  } else if (kind === "pillow") {
    cushion(0, 0, 0.5, 1, 1, 1, col, "linen", 0.85, 0.44);
    patch(
      tone(col, 0.87),
      "linen",
      (u, v) => {
        const a = tau * u,
          r = 1 + 0.004 * Math.cos(tau * v);
        return [
          0.498 * r * pow(Math.cos(a), 0.44),
          0.498 * r * pow(Math.sin(a), 0.44),
          0.5 + 0.014 * Math.sin(tau * v),
        ];
      },
      56,
      6,
    );
  } else if (kind === "throw" || kind === "rug") {
    const folded = kind === "throw";
    const edge = 0.46,
      z = (u: number, v: number) =>
        folded
          ? 0.53 +
            0.2 * Math.cos(4 * Math.PI * u + 0.8 * Math.sin(v * 5)) +
            0.1 * Math.sin(v * 4 - u * 3)
          : 0.51;
    patch(
      col,
      "linen",
      (u, v) => [u - 0.5, (v - 0.5) * edge * 2, z(u, v)],
      36,
      24,
    );
    for (const side of [0, 1]) {
      for (let i = 0; i < 70; i++) {
        const u = (i + 0.5) / 70,
          v = side,
          direction = v ? 1 : -1;
        rod(
          [u - 0.5, direction * edge, z(u, v)],
          [
            u - 0.5 + 0.003 * Math.sin(i * 5),
            direction * (0.48 + 0.014 * (0.5 + 0.5 * Math.sin(i * 3))),
            0.28,
          ],
          0.0025,
          0.0015,
          tone(col, i % 2 ? 0.92 : 1.05),
          "linen",
          4,
        );
      }
      if (!folded)
        for (const offset of [0.023, 0.042])
          patch(
            tone(col, 0.79),
            "linen",
            (u, v) => [
              u - 0.5,
              (side ? 1 : -1) * (edge - offset + v * 0.005),
              0.52,
            ],
            1,
            1,
          );
    }
  }
  return result;
}
