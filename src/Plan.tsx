import { useRef, useState } from "react";
import {
  Box,
  Layers2,
  MousePointer2,
  MessageSquare,
  Minus,
  Plus,
  Maximize,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Compass,
} from "lucide-react";
import { size, type Item, type Project } from "./model";
type Props = {
  removeItem: (id:string)=>void;
  p: Project;
  selected: string;
  select: (id: string) => void;
  change: (id: string, u: Partial<Item>) => void;
  problems: Record<string, string>;
  comment: boolean;
  setComment: (v: boolean) => void;
  addPin: (x: number, y: number) => void;
};
function Drawing({ i }: { i: Item }) {
  const { w, d, kind } = i;
  if (kind === "sofa" || kind === "chair") {
    const n = kind === "sofa" ? 3 : 1;
    return (
      <g stroke="#637664" strokeWidth="1.3">
        <rect width={w} height={d} rx="9" fill="#8a9b84" />
        <rect
          x="5"
          y="3"
          width={w - 10}
          height={d * 0.22}
          rx="6"
          fill="#adbaa2"
        />
        {Array.from({ length: n }, (_, k) => (
          <g key={k}>
            <rect
              x={12 + (k * (w - 24)) / n}
              y={d * 0.24}
              width={(w - 24) / n}
              height={d * 0.69}
              rx="6"
              fill="url(#fabric)"
            />
            <path
              d={`M${17 + (k * (w - 24)) / n} ${d * 0.87} h${(w - 24) / n - 10}`}
              opacity=".35"
            />
          </g>
        ))}
        {[1, w - 13].map((x) => (
          <rect
            key={x}
            x={x}
            y="12"
            width="12"
            height={d - 16}
            rx="5"
            fill="#a1b096"
          />
        ))}
      </g>
    );
  }
  const round = kind === "table";
  return (
    <g stroke="#927653" strokeWidth="1.4">
      <rect width={w} height={d} rx={round ? d / 2 : 2} fill="url(#timber)" />
      {kind === "cabinet" || kind === "shelf" ? (
        <>
          <rect x="3" y="3" width={w - 6} height={d - 6} fill="none" />
          <path
            d={`M${w / 2} 2 v${d - 4} M4 4 L${w / 2} ${d / 2} L4 ${d - 4} M${w - 4} 4 L${w / 2} ${d / 2} L${w - 4} ${d - 4}`}
            opacity=".5"
          />
        </>
      ) : (
        <g transform={`translate(${w * 0.58} ${d * 0.5})`}>
          <rect
            x="-22"
            y="-10"
            width="15"
            height="22"
            fill="#ded7bd"
            transform="rotate(-14)"
          />
          <circle r="8" fill="#e8e4d3" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse
              key={a}
              cy="-4"
              ry="6"
              rx="2.7"
              transform={`rotate(${a})`}
              fill="#75866a"
              stroke="#617258"
              strokeWidth=".6"
            />
          ))}
        </g>
      )}
    </g>
  );
}
export default function Plan({
  p,
  selected, removeItem,
  select,
  change,
  problems,
  comment,
  setComment,
  addPin,
}: Props) {
  const [iso, setIso] = useState(false),
    [zones, setZones] = useState(false),
    [zoom, setZoom] = useState(1),
    [pin, setPin] = useState("");
  const world = useRef<SVGGElement>(null),
    drag = useRef<{
      id: string;
      x: number;
      y: number;
      ox: number;
      oy: number;
    } | null>(null);
  const point = (e: React.PointerEvent | React.MouseEvent) => {
    const m = world.current?.getScreenCTM();
    return m
      ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
      : new DOMPoint();
  };
  const { w, d } = p,
    door = Math.min(86, w - 30, d),
    chosen = p.items.find((i) => i.id === selected),
    fault = problems[selected] || Object.values(problems)[0],
    pad = Math.max(w, d) * 0.16;
  const scene = (
    <g ref={world}>
      <defs>
        <pattern
          id="floor"
          width="65"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <rect width="65" height="20" fill="#ece5d6" />
          <path
            d="M0 0H65 M0 10H65 M18 0V10 M51 10V20"
            stroke="#c4b9a4"
            strokeWidth=".65"
          />
          <path
            d="M4 4h9 M25 15h16 M38 6h18"
            stroke="#d7cfbd"
            strokeWidth=".6"
          />
        </pattern>
        <pattern id="fabric" width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill="#aebb9f" />
          <path d="M0 3L3 0" stroke="#94a58c" strokeWidth=".4" />
        </pattern>
        <pattern
          id="timber"
          width="9"
          height="10"
          patternUnits="userSpaceOnUse"
        >
          <rect width="9" height="10" fill="#cfb18c" />
          <path
            d="M0 3Q4 2 9 3 M3 7h5"
            stroke="#b39875"
            fill="none"
            strokeWidth=".6"
          />
        </pattern>
      </defs>
      <rect
        x="-3"
        y="-3"
        width={w + 6}
        height={d + 6}
        fill="url(#floor)"
        stroke="#475047"
        strokeWidth="7"
      />
      <path d={`M24 ${d}h${door}`} stroke="#ece5d6" strokeWidth="9" />
      <path
        d={`M24 ${d}v-${door} A${door} ${door} 0 0 1 ${24 + door} ${d}Z`}
        fill={zones ? "#8da68644" : "none"}
        stroke="#939784"
        strokeDasharray="3 2"
        strokeWidth="1.3"
      />
      <path d={`M24 ${d}v-${door}`} stroke="#586356" strokeWidth="3" />
      <g stroke="#587e85" fill="#dfedf0">
        <rect x={w * 0.5} y="-6" width={w * 0.31} height="6" />
        <path d={`M${w * 0.5} -3h${w * 0.31} M${w * 0.655} -6v6`} />
      </g>
      {[0.28, 0.73].map((v) => (
        <g
          key={v}
          transform={`translate(${w} ${d * v})`}
          stroke="#566459"
          fill="#f4f4e9"
        >
          <circle r="4" />
          <path d="M-1 -2v3 M1 -2v3" />
        </g>
      ))}
      <g
        fill="#606c62"
        fontSize="10"
        textAnchor="middle"
        fontFamily="monospace"
      >
        <path
          d={`M0 -19v-10 M0 -24H${w} M${w} -19v-10 M-20 0h-10 M-25 0V${d} M-20 ${d}h-10`}
          fill="none"
          stroke="#849187"
        />
        <rect x={w / 2 - 24} y="-32" width="48" height="14" fill="#f5f6ef" />
        <text x={w / 2} y="-21">
          {w} см
        </text>
        <g transform={`translate(-25 ${d / 2}) rotate(-90)`}>
          <rect x="-23" y="-9" width="46" height="13" fill="#f5f6ef" />
          <text y="2">{d} см</text>
        </g>
      </g>
      {[...p.items]
        .sort((a, b) => (iso ? a.y - a.x * 0.625 - (b.y - b.x * 0.625) : 0))
        .map((i) => {
          const j = p.items.indexOf(i),
            s = size(i),
            rise = iso ? Math.min(i.h, 180) * 0.48 : 0,
            hx = rise * 0.53,
            hy = -rise * 0.85,
            active = selected === i.id,
            color = problems[i.id] ? "#cb534a" : "#407ec3";
          return (
            <g
              key={i.id}
              transform={`translate(${i.x} ${i.y})`}
              style={{
                cursor: comment ? "crosshair" : i.locked ? "pointer" : "grab",
              }}
              onPointerDown={(e) => {
                if (comment) return;
                e.stopPropagation();
                select(i.id);
                if (i.locked || iso) return;
                const at = point(e);
                drag.current = { id: i.id, x: at.x, y: at.y, ox: i.x, oy: i.y };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
            >
              {zones && (
                <rect
                  x="-30"
                  y="-30"
                  width={s.w + 60}
                  height={s.d + 60}
                  fill="#51976716"
                  stroke="#8ea990"
                  strokeDasharray="4 4"
                />
              )}
              {iso && (
                <g stroke="#737767" strokeWidth="1">
                  <polygon
                    points={`0,${s.d} ${s.w},${s.d} ${s.w + hx},${s.d + hy} ${hx},${s.d + hy}`}
                    fill={i.kind === "sofa" ? "#84917a" : "#ac9373"}
                  />
                  <polygon
                    points={`0,0 0,${s.d} ${hx},${s.d + hy} ${hx},${hy}`}
                    fill={i.kind === "sofa" ? "#707e69" : "#947957"}
                  />
                </g>
              )}
              <g transform={`translate(${hx} ${hy})`}>
                <g
                  transform={`translate(${s.w / 2} ${s.d / 2}) rotate(${i.angle}) translate(${-i.w / 2} ${-i.d / 2})`}
                >
                  <Drawing i={i} />
                </g>
                {(active || problems[i.id]) && (
                  <rect
                    x="-2"
                    y="-2"
                    width={s.w + 4}
                    height={s.d + 4}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    strokeDasharray={active ? "" : "5 2"}
                  />
                )}
                <g transform={`translate(${s.w / 2} ${s.d / 2})`}>
                  <circle r="10" fill="#fcfbf4" stroke="#929b8d" />
                  <text
                    textAnchor="middle"
                    dy="3.3"
                    fontSize="9"
                    fill="#37463b"
                    fontFamily="monospace"
                  >
                    {String(j + 1).padStart(2, "0")}
                  </text>
                </g>
                {active && !i.locked && !comment && (
                  <g
                    transform={`translate(${s.w + 2} -2)`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      change(i.id, { angle: (i.angle + 90) % 360 });
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <title>Повернуть на 90°</title>
                    <circle r="9" fill="white" stroke={color} />
                    <text textAnchor="middle" dy="4" fontSize="13" fill={color}>
                      ↻
                    </text>
                  </g>
                )}
              </g>
            </g>
          );
        })}
      {p.pins.map((n, j) => (
        <g
          key={n.id}
          transform={`translate(${n.x} ${n.y})`}
          onClick={(e) => {
            e.stopPropagation();
            setPin(pin === n.id ? "" : n.id);
          }}
          style={{ cursor: "pointer" }}
        >
          <circle r="10" fill="#bf842a" />
          <text textAnchor="middle" y="4" fill="white" fontSize="11">
            {j + 1}
          </text>
          <title>{n.text}</title>
        </g>
      ))}
    </g>
  );
  return (
    <section className="plan panel">
      <div className="panelhead">
        <h2>
          <ScanLine />
          План комнаты
        </h2>
        <div className="segment">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              className={iso === v ? "active" : ""}
              onClick={() => setIso(v)}
            >
              {v ? <Box /> : <Layers2 />}
              {v ? "3D" : "2D"}
            </button>
          ))}
        </div>
      </div>
      <div className="board">
        {fault && (
          <div className="floatingwarning" role="status">
            <TriangleAlert />
            {fault}
          </div>
        )}
        <div className="boardtools">
          <div className="toolgroup">
            <button
              title="Выбор предмета"
              className={!comment ? "toolactive" : ""}
              onClick={() => setComment(false)}
            >
              <MousePointer2 />
            </button>
            <button
              title="Комментарий на плане"
              className={comment ? "toolactive" : ""}
              onClick={() => setComment(true)}
            >
              <MessageSquare />
            </button>
          </div>
          <button
            className={"zonebutton " + (zones ? "on" : "")}
            onClick={() => setZones(!zones)}
          >
            <Layers2 /> Зоны проходов
          </button>
        </div>
        <svg
          className="floorplan"
          style={{ cursor: comment ? "crosshair" : "default" }}
          aria-label="Интерактивный план комнаты"
          viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${d + 2 * pad}`}
          onPointerMove={(e) => {
            const g = drag.current;
            if (g) {
              const at = point(e);
              change(g.id, {
                x: Math.round(g.ox + at.x - g.x),
                y: Math.round(g.oy + at.y - g.y),
              });
            }
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onClick={(e) => {
            if (comment) {
              const at = point(e);
              if (at.x >= 0 && at.y >= 0 && at.x <= w && at.y <= d)
                addPin(Math.round(at.x), Math.round(at.y));
            }
          }}
        >
          <g
            transform={`translate(${w / 2} ${d / 2}) scale(${zoom * (iso ? 0.82 : 1)}) ${iso ? "scale(1 .68) rotate(-32)" : ""} translate(${-w / 2} ${-d / 2})`}
          >
            {iso && (
              <rect x="-6" y="9" width={w + 12} height={d + 6} fill="#8c9382" />
            )}
            {scene}
          </g>
        </svg>
        <div className="boardfoot">
          <span className="north">
            <Compass size={18} /> С
          </span>
          <div className="toolgroup">
            <button
              title="Уменьшить"
              onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
            >
              <Minus />
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button
              title="Увеличить"
              onClick={() => setZoom(Math.min(2, zoom + 0.1))}
            >
              <Plus />
            </button>
            <button title="Вписать план" onClick={() => setZoom(1)}>
              <Maximize />
            </button>
          </div>
        </div>
      </div>
      <div className={"planstatus " + (fault ? "danger" : "")}>
        {fault ? <TriangleAlert /> : <ShieldCheck />}
        <span>
          {pin
            ? p.pins.find((n) => n.id === pin)?.text
            : comment
              ? "Кликните по плану, чтобы оставить заметку"
              : fault || "Свободные проходы · конфликтов нет"}
        </span>
      </div>
      {chosen && <div className="selection-actions"><strong>{chosen.name}</strong><button onClick={()=>removeItem(chosen.id)}>Удалить</button></div>}
      <div className="planlegend">
        <span>
          <i className="dot sage" />К закупке
        </span>
        <span>
          <i className="dot tan" />
          Имеющаяся мебель
        </span>
        <span className="ml-auto">
          {chosen ? "Выбран 1 объект" : "Размеры в см"}
        </span>
      </div>
    </section>
  );
}
