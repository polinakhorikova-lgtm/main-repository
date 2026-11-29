import { useId } from "react";

type Palette = [string, string, string];

const oak: Palette = ["#b38455", "#936641", "#d9b489"];
const walnut: Palette = ["#845f44", "#684a36", "#b58b68"];
const steel: Palette = ["#585951", "#383b35", "#83867b"];
const linen: Palette = ["#d5cbb9", "#ab9c88", "#eee4d3"];
const olive: Palette = ["#818d73", "#697361", "#a4ae95"];

function project(x: number, y: number, z: number) {
  return [x + y * 0.63, x * 0.21 - y * 0.4 - z].join(",");
}

function Box({
  x,
  y,
  z,
  w,
  d,
  h,
  colors,
}: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  colors: Palette;
}) {
  const a = project(x, y, z),
    b = project(x + w, y, z),
    c = project(x + w, y + d, z);
  const A = project(x, y, z + h),
    B = project(x + w, y, z + h);
  const C = project(x + w, y + d, z + h),
    D = project(x, y + d, z + h);
  return (
    <g strokeLinejoin="round" strokeWidth=".45">
      <polygon
        points={[a, b, B, A].join(" ")}
        fill={colors[0]}
        stroke={colors[0]}
      />
      <polygon
        points={[b, c, C, B].join(" ")}
        fill={colors[1]}
        stroke={colors[1]}
      />
      <polygon
        points={[A, B, C, D].join(" ")}
        fill={colors[2]}
        stroke={colors[2]}
      />
    </g>
  );
}

function Sofa({ prefix, chair = false }: { prefix: string; chair?: boolean }) {
  const seat = chair ? "#ce9d5d" : "#a8b39c";
  const seam = chair ? "#926d42" : "#788772";
  return (
    <g
      transform={chair ? "translate(44,-5) scale(.67,1.05)" : undefined}
      strokeLinejoin="round"
    >
      <g fill="#6b5140">
        <path d="M27 75l5 1-1 11-4-1zM126 95l6-2-1 10-4 1zM156 74l5-2-1 9-4 2z" />
      </g>
      <path
        d="M26 64l33-15 100 15-2 15-29 19q-2 1-6 0L27 78q-3-1-3-5z"
        fill={`url(#${prefix}-dark)`}
      />
      <path d="M28 66l97 20 31-17-1 7-29 18-99-21z" fill={seam} />
      <path
        d="M43 52l7-21q1-6 7-6l98 19q6 1 5 7l-5 22-26 12-87-21z"
        fill={`url(#${prefix}-dark)`}
      />
      <path
        d="M46 51l6-20q1-4 5-4l96 19q4 1 3 5l-5 20-24 10z"
        fill={`url(#${prefix}-fabric)`}
      />
      {!chair && (
        <path
          d="M104 38q3 0 2 4l-5 20"
          fill="none"
          stroke={seam}
          strokeWidth="1.3"
        />
      )}
      <path
        d="M31 64q-2-2 1-4l22-10q3-2 7-1l86 18q4 1 1 4l-22 14q-3 2-6 1z"
        fill={seat}
        stroke={seam}
        strokeWidth="1"
      />
      <path
        d="M31 64l89 20q4 1 7-1l21-13-1 6-21 13q-3 2-7 1L32 70z"
        fill={`url(#${prefix}-fabric)`}
      />
      {!chair && (
        <path
          d="M99 57L77 70q-3 2-3 5v4"
          fill="none"
          stroke={seam}
          strokeWidth="1.15"
        />
      )}
      <path
        d="M22 52q0-3 3-5l21-11q4-2 8 0l3 3q2 2 1 6l-3 9-23 14-10 1z"
        fill={`url(#${prefix}-fabric)`}
      />
      <path
        d="M22 52q2-3 6-2l5 2 1 22-8-2q-4-1-4-5z"
        fill={`url(#${prefix}-dark)`}
      />
      <path
        d="M122 76q-1-4 4-7l24-14q4-2 8 0l4 3q2 2 1 6l-3 12-27 17-10 1z"
        fill={`url(#${prefix}-fabric)`}
      />
      <path
        d="M122 76q1-3 5-3l6 2 1 16q0 4-4 5l-5-1q-3-1-3-6z"
        fill={`url(#${prefix}-dark)`}
      />
      <path d="M135 76l23-14" stroke={seat} strokeWidth="1.3" opacity=".9" />
    </g>
  );
}

function CoffeeTable() {
  return (
    <g transform="translate(25 76)">
      <Box x={4} y={32} z={0} w={9} d={7} h={27} colors={walnut} />
      <Box x={90} y={32} z={0} w={9} d={7} h={27} colors={walnut} />
      <Box x={4} y={2} z={0} w={9} d={7} h={27} colors={oak} />
      <Box x={90} y={2} z={0} w={9} d={7} h={27} colors={oak} />
      <Box x={0} y={0} z={26} w={104} d={43} h={4} colors={oak} />
      {[6, 18, 24, 35].map((y) => (
        <path
          key={y}
          d={`M${project(5, y, 30.2)} L${project(96, y + 1, 30.2)}`}
          stroke="#ae855c"
          opacity=".48"
          strokeWidth=".65"
        />
      ))}
    </g>
  );
}

function Cabinet() {
  return (
    <g transform="translate(55 91)">
      <Box x={2} y={1} z={0} w={55} d={20} h={4} colors={walnut} />
      <Box x={0} y={0} z={4} w={60} d={25} h={78} colors={oak} />
      {[2, 31].map((x) => (
        <g key={x}>
          <Box
            x={x}
            y={-1}
            z={5}
            w={27}
            d={1}
            h={75}
            colors={["#bd936a", "#946f4f", "#d0ad83"]}
          />
          {[3, 9, 18, 22].map((n) => (
            <path
              key={n}
              d={`M${project(x + n, -1, 7)} Q${project(x + n - 2, -1, 35)} ${project(x + n, -1, 78)}`}
              fill="none"
              stroke="#9c7555"
              opacity=".32"
              strokeWidth=".65"
            />
          ))}
        </g>
      ))}
      {[26, 33].map((x) => (
        <Box
          key={x}
          x={x}
          y={-2.7}
          z={36}
          w={1.7}
          d={1.5}
          h={9}
          colors={steel}
        />
      ))}
    </g>
  );
}

function Desk() {
  return (
    <g transform="translate(25 86)">
      {[35, 1].map((y) => (
        <g key={y}>
          {[3, 93].map((x) => (
            <Box key={x} x={x} y={y} z={0} w={3} d={3} h={47} colors={steel} />
          ))}
        </g>
      ))}
      <Box x={68} y={1} z={35} w={32} d={32} h={12} colors={oak} />
      <Box x={78} y={0} z={41} w={10} d={1} h={1} colors={steel} />
      <Box x={0} y={0} z={47} w={102} d={40} h={3} colors={oak} />
    </g>
  );
}

function Shelving() {
  return (
    <g transform="translate(42 93)">
      <Box x={0} y={19} z={0} w={82} d={2} h={77} colors={linen} />
      <Box x={0} y={0} z={0} w={3} d={21} h={78} colors={oak} />
      {[0, 25, 50, 75].map((z, i) => (
        <g key={z}>
          <Box x={0} y={0} z={z} w={82} d={21} h={3} colors={oak} />
          {i === 0 && (
            <Box x={9} y={2} z={3} w={23} d={13} h={14} colors={linen} />
          )}
          {i === 1 &&
            [0, 1, 2, 3].map((k) => (
              <Box
                key={k}
                x={48 + k * 5}
                y={3}
                z={28}
                w={4}
                d={10}
                h={13 + (k % 3) * 2}
                colors={k % 2 ? olive : walnut}
              />
            ))}
        </g>
      ))}
      <Box x={79} y={0} z={0} w={3} d={21} h={78} colors={oak} />
    </g>
  );
}

export function Art({ kind }: { kind: string }) {
  const prefix = useId().replace(/:/g, "");
  const chair = kind === "chair";
  const low = kind === "table" || kind === "desk";
  const narrow = ["chair", "cabinet", "shelf"].includes(kind);
  return (
    <svg
      viewBox="0 0 180 115"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={`${prefix}-fabric`}
          x2=".27"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor={chair ? "#e2b577" : "#bcc5ae"} />
          <stop offset=".58" stopColor={chair ? "#c89861" : "#a3b096"} />
          <stop offset="1" stopColor={chair ? "#ae804e" : "#84927c"} />
        </linearGradient>
        <linearGradient
          id={`${prefix}-dark`}
          x2=".3"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor={chair ? "#c39359" : "#98a68c"} />
          <stop offset="1" stopColor={chair ? "#90663f" : "#73816f"} />
        </linearGradient>
        <radialGradient id={`${prefix}-shadow`}>
          <stop stopColor="#645948" stopOpacity=".27" />
          <stop offset="1" stopColor="#645948" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="90"
        cy={low ? 87 : 93}
        rx={narrow ? 48 : 76}
        ry={narrow ? 12 : 14}
        transform={`rotate(7 90 ${low ? 87 : 93})`}
        fill={`url(#${prefix}-shadow)`}
      />
      {kind === "table" ? (
        <CoffeeTable />
      ) : kind === "cabinet" ? (
        <Cabinet />
      ) : kind === "desk" ? (
        <Desk />
      ) : kind === "shelf" ? (
        <Shelving />
      ) : (
        <Sofa prefix={prefix} chair={chair} />
      )}
    </svg>
  );
}

export default Art;
