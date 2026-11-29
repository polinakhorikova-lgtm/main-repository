import type { ReactNode } from "react";
import type { Item } from "./model";

type Point = readonly [x: number, y: number, height: number];
type Outline = [number, number][];
type Camera = { angle: number; tilt: number };
type Finish = { top: string; side: string; dark: string; edge: string };

const oak = { top: "url(#demo-oak)", side: "#ac8260", dark: "#8e684d", edge: "#77563f" };
const plaster = { top: "#eee9db", side: "#ded7c7", dark: "#c9c1af", edge: "#9f9584" };
const ceramic = { top: "#ded3bb", side: "#bfb09a", dark: "#a3937b", edge: "#8d7d67" };
const charcoal = { top: "#494b43", side: "#333731", dark: "#222620", edge: "#20241e" };
export function demoRise(height: number, tilt: number) {
  return height * Math.sqrt(1 - tilt ** 2);
}

function projector({ angle, tilt }: Camera) {
  const radians = angle * Math.PI / 180;
  const across = Math.sin(radians);
  const along = Math.cos(radians);
  const rise = Math.sqrt(1 - tilt ** 2) / tilt;
  return {
    across, along,
    points: (points: Point[]) => points.map(([x, y, z]) =>
      `${(x - across * z * rise).toFixed(2)},${(y - along * z * rise).toFixed(2)}`).join(" "),
  };
}

type Projection = ReturnType<typeof projector>;

function rounded(x: number, y: number, w: number, d: number, radius = 0): Outline {
  const r = Math.min(radius, w / 2, d / 2);
  if (!r) return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  return [
    [x + w - r, y + r], [x + w - r, y + d - r],
    [x + r, y + d - r], [x + r, y + r],
  ].flatMap(([cx, cy], corner) => Array.from({ length: 4 }, (_, step): [number, number] => {
    const angle = ((corner - 1) + step / 3) * Math.PI / 2;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  }));
}

function oval(x: number, y: number, w: number, d: number): Outline {
  return Array.from({ length: 24 }, (_, k) => {
    const angle = k * Math.PI / 12;
    return [x + Math.cos(angle) * w / 2, y + Math.sin(angle) * d / 2];
  });
}

function prism(view: Projection, upper: Outline, base: number, top: number, finish: Finish, lower = upper) {
  return (
    <g stroke={finish.edge} strokeWidth=".55" strokeLinejoin="round">
      {upper.map(([x, y], k) => {
        const next = (k + 1) % upper.length;
        const [nx, ny] = upper[next];
        const light = view.across * (ny - y) - view.along * (nx - x);
        if (light <= 0.0001) return null;
        const [bx, by] = lower[k];
        const [nbx, nby] = lower[next];
        return <polygon key={k} points={view.points([[bx, by, base], [nbx, nby, base], [nx, ny, top], [x, y, top]])}
          fill={ny > y || (ny === y && nx < x) ? finish.side : finish.dark} />;
      })}
      <polygon points={view.points(upper.map(([x, y]) => [x, y, top]))} fill={finish.top} />
    </g>
  );
}

export function HomeRoomFloor({ w, d, showWalls, ...camera }: Camera & { w: number; d: number; showWalls: boolean }) {
  const view = projector(camera);
  const wallH = 220;
  const windowW = Math.min(180, Math.max(80, w * 0.38));
  const windowStartX = Math.max(20, w * 0.45);
  const doorW = Math.min(86, Math.max(60, d * 0.28));
  const doorStartY = Math.max(20, d - doorW - 20);

  return (
    <g pointerEvents="none">
      <defs>
        <pattern id="demo-oak" width="68" height="17" patternUnits="userSpaceOnUse">
          <rect width="68" height="17" fill="#bf9870" />
          <path d="M1 5q19-4 35 0t31 0M2 13q18 2 26-2t25 0m-19 3q12-4 25 0"
            fill="none" stroke="#836143" strokeWidth=".65" opacity=".45" />
        </pattern>
        <pattern id="demo-parquet" width="88" height="88" patternUnits="userSpaceOnUse">
          <rect width="88" height="88" fill="#c39c73" />
          <path d="M0 11H44v11H0Zm0 22H44v11H0ZM44 44H88v11H44Zm0 22H88v11H44ZM55 0h11v44H55Zm22 0h11v44H77ZM11 44h11v44H11Zm22 0h11v44H33Z"
            fill="#d3af86" />
          <path d="M0 0H88V88H0ZM44 0v88M0 44h88M0 11h44m-44 11h44m-44 11h44M55 0v44m11-44v44m11-44v44M11 44v44m11-44v44m11-44v44M44 55h44m-44 11h44m-44 11h44"
            fill="none" stroke="#917051" strokeWidth=".76" opacity=".74" />
          <path d="M4 5q16-3 34 0M8 16q18 2 30-1M3 28q12-3 32 0M11 38h24M49 4q3 17 0 32m11-28q-2 18 1 31m9-36v36m12-28q-3 11 0 27M5 51v31m11-27q3 15 0 26m11-31v32m11-28 1 28M49 49h33m-29 11q14-3 30 0m-33 11 28 1m-24 11h30"
            fill="none" stroke="#94704f" strokeWidth=".6" opacity=".46" />
        </pattern>
        <pattern id="demo-rug" width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill="#d6c6ae" />
          <path d="M0 1h5M1 0v5" stroke="#8d7b68" strokeWidth=".35" opacity=".54" />
        </pattern>
        <filter id="demo-floor-shadow" x="-.2" y="-.3" width="1.4" height="1.6">
          <feGaussianBlur stdDeviation="11" />
        </filter>
        {showWalls && <>
        <linearGradient id="wall-back-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3f0e8" />
          <stop offset="85%" stopColor="#e5e0d4" />
          <stop offset="100%" stopColor="#d3ccc0" />
        </linearGradient>
        <linearGradient id="wall-left-gradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#d7d2c6" />
          <stop offset="100%" stopColor="#e2ded4" />
        </linearGradient>
        <linearGradient id="sunbeam-soft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="50%" stopColor="#fff9e6" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#fff9e6" stopOpacity="0" />
        </linearGradient>
        </>}
      </defs>

      {showWalls && <>
      {/* 3D Задняя стена комнаты (Back wall) */}
      <polygon
        points={view.points([[0, 0, 0], [w, 0, 0], [w, 0, wallH], [0, 0, wallH]])}
        fill="url(#wall-back-gradient)"
        stroke="#c4bdae"
        strokeWidth=".7"
      />

      {/* 3D Левая стена комнаты (Left wall) */}
      <polygon
        points={view.points([[0, d, 0], [0, 0, 0], [0, 0, wallH], [0, d, wallH]])}
        fill="url(#wall-left-gradient)"
        stroke="#bab3a3"
        strokeWidth=".7"
      />

      {/* Угловая тень на стыке двух стен */}
      <polyline
        points={view.points([[0, 0, 0], [0, 0, wallH]])}
        stroke="#8b8273"
        strokeWidth="2.5"
        opacity="0.3"
      />

      {/* Окно на задней стене */}
      <polygon
        points={view.points([
          [windowStartX, 0, 85],
          [windowStartX + windowW, 0, 85],
          [windowStartX + windowW, 0, 205],
          [windowStartX, 0, 205],
        ])}
        fill="#eef7fc"
        stroke="#758897"
        strokeWidth="1.5"
      />
      <polyline
        points={view.points([
          [windowStartX + windowW / 2, 0, 85],
          [windowStartX + windowW / 2, 0, 205],
        ])}
        stroke="#758897"
        strokeWidth="1.2"
      />
      <polyline
        points={view.points([
          [windowStartX, 0, 145],
          [windowStartX + windowW, 0, 145],
        ])}
        stroke="#758897"
        strokeWidth="1.2"
      />
      {/* Подоконник */}
      <polygon
        points={view.points([
          [windowStartX - 4, 0, 83],
          [windowStartX + windowW + 4, 0, 83],
          [windowStartX + windowW + 4, 5, 85],
          [windowStartX - 4, 5, 85],
        ])}
        fill="#ffffff"
        stroke="#9eb0be"
        strokeWidth=".8"
      />

      {/* Дверной проём на левой стене */}
      <polygon
        points={view.points([
          [0, doorStartY, 0],
          [0, doorStartY + doorW, 0],
          [0, doorStartY + doorW, 205],
          [0, doorStartY, 205],
        ])}
        fill="#26221d"
        stroke="#5e5144"
        strokeWidth="1"
        opacity="0.85"
      />

      {/* Плинтус вдоль стен (Skirting board) */}
      <polygon
        points={view.points([[0, 0, 0], [w, 0, 0], [w, 0, 8], [0, 0, 8]])}
        fill="#b38a60"
        stroke="#805d3b"
        strokeWidth=".5"
      />
      <polygon
        points={view.points([[0, d, 0], [0, 0, 0], [0, 0, 8], [0, d, 8]])}
        fill="#9c754f"
        stroke="#6d4d2e"
        strokeWidth=".5"
      />

      {/* Мягкая тень от стен на полу */}
      <polygon
        points={view.points([[0, 0, 0], [w, 0, 0], [w, 16, 0], [16, 16, 0], [16, d, 0], [0, d, 0]])}
        fill="#000000"
        opacity="0.08"
      />
      </>}

      {/* Тень под полом комнаты */}
      <rect x="-4" y="1" width={w + 8} height={d + 8} rx="4" fill="#3e3426" opacity=".27"
        transform={`translate(${view.across * 17} ${view.along * 17})`} filter="url(#demo-floor-shadow)" />

      {/* Основной дубовый паркетный пол с деревянным торцом */}
      {prism(view, rounded(0, 0, w, d), -10, 0, { ...oak, top: "url(#demo-parquet)" })}

      {/* Мягкий луч солнечного света из окна на паркете */}
      {showWalls && <polygon
        points={view.points([
          [windowStartX + 10, 0, 0],
          [windowStartX + windowW - 10, 0, 0],
          [windowStartX + windowW + 50, d * 0.7, 0],
          [windowStartX - 15, d * 0.7, 0],
        ])}
        fill="url(#sunbeam-soft)"
      />}
    </g>
  );
}

export function HomeFurniture({ item, ...camera }: Camera & { item: Pick<Item, "w" | "d" | "h" | "kind" | "demoShape" | "angle" | "imported"> & { name?: string; material?: string; color?: string } }) {
  const { w, d, h, kind, demoShape } = item;
  const wood = item.imported ? { ...oak, top: "#bd9b7c" } : oak;
  const view = projector({ ...camera, angle: camera.angle + item.angle });
  const block = (x: number, y: number, width: number, depth: number, z: number, top: number, finish: Finish, r = 0) =>
    prism(view, rounded(x, y, width, depth, r), z, top, finish);
  const round = (x: number, y: number, width: number, depth: number, z: number, top: number, finish: Finish, taper = 1) =>
    prism(view, oval(x, y, width, depth), z, top, finish, oval(x, y, width * taper, depth * taper));
  const legs = (inset: number, top: number) => [inset, w - inset].flatMap(x =>
    [inset, d - inset].map(y => <g key={`${x},${y}`}>{round(x, y, 5.5, 5.5, 0, top, wood, .73)}</g>));
  let drawing: ReactNode;

  if (demoShape === "rug") return (
    <g stroke="#aa957b">
      <rect width={w} height={d} rx="5" fill="url(#demo-rug)" />
      <rect x="5" y="5" width={w - 10} height={d - 10} rx="3" fill="none" strokeWidth="2" />
      <rect x="11" y="11" width={w - 22} height={d - 22} rx="2" fill="none" strokeDasharray="3 2" />
    </g>
  );

  if (demoShape === "bed") {
    const mattress = h * .56;
    drawing = <>
      {block(0, 0, w, d, 5, mattress * .65, wood, 2)}
      {block(w * .025, d * .03, w * .95, d * .94, mattress * .65, mattress, plaster, 4)}
      {block(0, 0, w, d * .04, 0, h, wood, 3)}
      {block(w * .1, d * .09, w * .36, d * .21, mattress, mattress + 4, plaster, 4)}
      {block(w * .54, d * .09, w * .36, d * .21, mattress, mattress + 4, plaster, 4)}
      {block(w * .03, d * .37, w * .94, d * .57, mattress, mattress + 2, { ...plaster, top: "#929c81" }, 2)}
    </>;
  } else if (item.imported && kind === "cabinet") {
    const drawers = demoShape === "nightstand" ? 1 : demoShape === "dresser" ? 3 : 0;
    const base = drawers ? h * .21 : 0;
    drawing = <>
      {drawers > 0 && legs(Math.min(w, d) * .15, base + 1)}
      {block(0, 0, w, d, base, h, wood, 2)}
      {demoShape !== "generic" && view.along > 0 && (drawers > 0 ?
        Array.from({ length: drawers }, (_, i) => {
          const z = base + ((i + 1) * (h - base)) / (drawers + 1);
          return <polyline key={i} points={view.points([[w * .1, d + .2, z], [w * .9, d + .2, z]])} stroke="#694d35" strokeWidth="1.1" />;
        }) : <polyline points={view.points([[w / 2, d + .2, h * .06], [w / 2, d + .2, h * .94]])} stroke="#694d35" strokeWidth="1.1" />)}
    </>;
  } else if (demoShape === "bench") {
    drawing = <>{legs(Math.min(w, d) * .16, h * .72)}{block(0, 0, w, d, h * .7, h, plaster, 5)}</>;
  } else if (kind === "sofa" || kind === "chair") {
    const chair = kind === "chair";
    const nameStr = (item.name || "").toLowerCase();
    const matStr = (item.material || "").toLowerCase();
    const isGrey = item.color === "grey" ||
      /серый|серая|серое|серые|рогожка|grey|gray|морган|morgan/.test(nameStr + " " + matStr);

    const cloth = chair
      ? { top: "#a99176", side: "#8a715a", dark: "#735b49", edge: "#6b5746" }
      : isGrey
      ? { top: "#82878d", side: "#64696f", dark: "#4d5156", edge: "#3e4246" }
      : { top: "#747e68", side: "#58644f", dark: "#485341", edge: "#414d3e" };
    const cushion = {
      ...cloth,
      top: chair ? "#b7a087" : isGrey ? "#9ba1a8" : "#89937b",
      side: chair ? "#8a715a" : isGrey ? "#777c82" : "#58644f",
    };
    const throwPillow = isGrey
      ? { top: "#c2c7cd", side: "#9fa5ac", dark: "#7e848a", edge: "#6b7076" }
      : { ...cloth, top: "#d2c4a6", side: "#ab997b", dark: "#998467" };
    const count = chair ? 1 : w < 185 ? 2 : 3;
    const seatWidth = (w - 28) / count;
    const seat = h * .51;
    const sections = [
      { x: w / 2, y: 11, shape: block(5, 1, w - 10, 21, h * .28, h, cloth, 8) },
      ...[3, w - 15].map(x => ({ x: x + 6, y: d / 2, shape: block(x, 13, 12, d - 14, h * .25, h * .74, cloth, 5) })),
      ...Array.from({ length: count }, (_, k) => {
        const x = 14 + k * seatWidth;
        return { x: x + seatWidth / 2, y: d * .55, shape: block(x + 1, 23, seatWidth - 2, d - 27, h * .36, seat, cushion, 7) };
      }),
      ...Array.from({ length: count }, (_, k) => {
        const x = 14 + k * seatWidth;
        return { x: x + seatWidth / 2, y: 23, shape: block(x + 2, 15, seatWidth - 4, 15, seat, h * .9, cushion, 7) };
      }),
      { x: w - 28, y: 34, shape: block(w - 39, 29, 20, 14, seat, h * .69, throwPillow, 6) },
    ];
    drawing = <>{legs(9, 14)}{block(2, 2, w - 4, d - 4, 12, h * .39, cloth, 9)}
      {sections.sort((a, b) => (a.x - b.x) * view.across + (a.y - b.y) * view.along)
        .map(({ x, y, shape }) => <g key={`${x}-${y}`}>{shape}</g>)}</>;
  } else if (demoShape === "plant") {
    const middleX = w / 2;
    const middleY = d / 2;
    const pot = h * .33;
    const leaves = Array.from({ length: 11 }, (_, k) => {
      const angle = k * 2.4;
      const spread = w * (k > 7 ? .21 : .38);
      const x = middleX + Math.cos(angle) * spread;
      const y = middleY + Math.sin(angle) * d * spread / w;
      const z = h * (.47 + k * .048);
      return { x, y, z, angle };
    });
    drawing = <>
      {round(middleX, middleY, w * .66, d * .66, 0, pot, ceramic, .77)}
      {round(middleX, middleY, w * .54, d * .54, pot - 1, pot + .2, { ...charcoal, top: "#504436" })}
      <polyline points={view.points([[middleX, middleY, pot], [middleX - 2, middleY, h * .62], [middleX + 2, middleY, h * .94]])}
        fill="none" stroke="#536047" strokeWidth="2" />
      {leaves.map(({ x, y, z, angle }) => <g key={angle}>
        <polyline points={view.points([[middleX, middleY, z - 8], [(middleX + x) / 2, (middleY + y) / 2, z], [x, y, z + 3]])}
          fill="none" stroke="#4a5b3f" strokeWidth="1.25" />
        <polygon points={view.points([[x, y, z + 3], [x + Math.cos(angle - .9) * 9, y + Math.sin(angle - .9) * 9, z + 10],
          [x + Math.cos(angle) * 10, y + Math.sin(angle) * 10, z + 12], [x + Math.cos(angle + .9) * 8, y + Math.sin(angle + .9) * 8, z + 6]])}
          fill={angle % 2 > 1 ? "#75865a" : "#4c6846"} stroke="#42573c" strokeWidth=".5" />
      </g>)}
    </>;
  } else if (demoShape === "tv") {
    const stand = h * .37;
    const panel = (x: number, z: number, width: number, height: number, y: number) =>
      view.points([[x, y, z], [x + width, y, z], [x + width, y, z + height], [x, y, z + height]]);
    drawing = <>
      {legs(8, 10)}{block(0, 0, w, d, 8, stand, oak, 2)}
      {view.along > 0 && [5, w * .5 + 2].map(x => <g key={x}>
        <polygon points={panel(x, 12, w * .5 - 7, stand - 17, d + .2)} fill="#b49774" stroke="#775b45" />
        <polyline points={view.points([[x + 8, d + .4, stand - 9], [x + 18, d + .4, stand - 9]])} stroke="#523f32" strokeWidth="1.6" />
      </g>)}
      {block(w * .36, d * .24, w * .28, d * .48, stand, stand + 3, charcoal, 2)}
      {block(w * .47, d * .33, w * .06, 6, stand, stand + 11, charcoal)}
      {block(8, d * .3, w - 16, 5, stand + 8, h, charcoal, 1)}
      {view.along > 0 && <polygon points={panel(11, stand + 11, w - 22, h - stand - 14, d * .3 + 5.1)}
        fill="#242c2b" stroke="#616c65" strokeWidth="1" />}
    </>;
  } else if (kind === "table") {
    drawing = <>
      {legs(d * .27, h - 4)}
      {round(w / 2, d / 2, w, d, h - 5, h, { ...oak, top: "#eee0c7" })}
      {block(w * .35, d * .42, 22, 15, h, h + 2, { ...plaster, top: "#aabb9c" }, 1)}
      {round(w * .65, d * .57, 12, 12, h, h + 1, ceramic)}
      {round(w * .65, d * .57, 7, 7, h + 1, h + 6, plaster)}
    </>;
  } else {
    drawing = <>
      {legs(7, h - 4)}{block(0, 0, w, d, h - 5, h, wood, 3)}
      {round(w * .65, d * .55, 15, 15, h, h + 16, ceramic, .77)}
      <polyline points={view.points([[w * .65, d * .55, h + 15], [w * .62, d * .5, h + 23], [w * .7, d * .49, h + 28]])}
        fill="none" stroke="#687756" strokeWidth="1.8" />
    </>;
  }

  return <g>
    <rect x="-2" y="-2" width={w + 4} height={d + 4} rx={Math.min(w, d) * .2} fill="#3e3426" opacity=".15" />
    {drawing}
  </g>;
}
