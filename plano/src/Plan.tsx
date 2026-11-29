import { useEffect, useRef, useState } from "react";
import {
  Box,
  Layers2,
  MousePointer2,
  MessageSquare,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Camera,
  Minus,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { outsideWallMessage, maxRoomSize, minimumRoomSide, size, type Item, type Project } from "./model";
import { demoRise, HomeFurniture, HomeRoomFloor } from "./HomeRoomScene";
import { rotateOnPlan } from "./geometry/rotateOnPlan";
import { DEFAULT_DETECTED_ROOMS } from "./planBlueprint";

type Props = {
  p: Project;
  preview?: boolean;
  creating?: boolean;
  patch?: (u: Partial<Project>) => void;
  selected: string;
  select: (id: string) => void;
  change: (id: string, u: Partial<Item>) => void;
  problems: Record<string, string>;
  comment: boolean;
  setComment: (v: boolean) => void;
  addPin: (x: number, y: number) => void;
  sample?: boolean;
  openPlanUpload?: () => void;
  deleteItem?: (id: string) => void;
  deletePin?: (id: string) => void;
  notify?: (msg: string) => void;
  openInspector?: () => void;
};

const previewOrbit = { angle: -32, tilt: 0.68, roll: 0 };
const editorOrbit = { angle: -24, tilt: 0.68, roll: 0 };
const clampZoom = (value: number) => Math.min(1.5, Math.max(0.5, value));

function touchDistance(points: Map<number, DOMPoint>) {
  const [first, second] = points.values();
  return first && second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
}

function Drawing({ i, iso }: { i: Item; iso: boolean }) {
  const { w, d, kind } = i;
  if (i.demoShape === "bed") return (
    <g stroke="#8d7b68">
      <rect width={w} height={d} rx="3" fill="#d6c6ae" />
      <rect x={w * .06} y={d * .39} width={w * .88} height={d * .55} rx="3" fill="#9fa78c" />
      {[.1, .54].map((x) => <rect key={x} x={w * x} y={d * .1} width={w * .36} height={d * .2} rx="3" fill="#eee9db" />)}
    </g>
  );
  if (i.demoShape === "bench" || i.demoShape === "generic" || i.demoShape === "dresser") {
    return <rect width={w} height={d} rx="3" fill="#d6c6ae" stroke="#8d7b68" />;
  }
  if (i.demoShape === "rug") {
    return (
      <g fill="none" stroke="#9a786a">
        <rect width={w} height={d} rx="5" fill="#e1c0a7" />
        <rect x="5" y="5" width={w - 10} height={d - 10} rx="3" strokeWidth="2" />
        <rect x="12" y="12" width={w - 24} height={d - 24} rx="2" strokeDasharray="3 3" />
      </g>
    );
  }
  if (i.demoShape === "tv") return <rect width={w} height={d} rx="3" fill="#30353a" stroke="#181a1c" />;
  if (i.demoShape === "nightstand" || (iso && kind === "cabinet")) {
    return <rect width={w} height={d} rx="2" fill="url(#timber)" stroke="#927653" />;
  }
  if (kind === "sofa" || kind === "chair") {
    const chair = kind === "chair";
    const n = kind === "sofa" ? 3 : 1;
    return (
      <g stroke={chair ? "#81594f" : "#637664"} strokeWidth="1.3">
        <rect width={w} height={d} rx="9" fill={chair ? "#af786b" : "#8a9b84"} />
        <rect
          x="5"
          y="3"
          width={w - 10}
          height={d * 0.22}
          rx="6"
          fill={chair ? "#d8a395" : "#adbaa2"}
        />
        {Array.from({ length: n }, (_, k) => (
          <g key={k}>
            <rect
              x={12 + (k * (w - 24)) / n}
              y={d * 0.24}
              width={(w - 24) / n}
              height={d * 0.69}
              rx="6"
              fill={chair ? "#c38f80" : "url(#fabric)"}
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
            fill={chair ? "#d39a89" : "#a1b096"}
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
  preview = false,
  creating = false,
  patch,
  selected,
  select,
  change,
  problems,
  comment,
  setComment,
  addPin,
  openPlanUpload,
  deleteItem,
  deletePin,
  notify,
  openInspector,
}: Props) {
  const [iso, setIso] = useState(true),
    [orbit, setOrbit] = useState(preview ? previewOrbit : editorOrbit),
    [zones, setZones] = useState(false),
    [zoom, setZoom] = useState(preview ? 1.25 : 1),
    [pin, setPin] = useState(""),
    [outlet, setOutlet] = useState<number | null>(null);

  const createDialog = useRef<HTMLDialogElement>(null);
  const [uploadError, setUploadError] = useState("");
  useEffect(() => {
    if (creating) createDialog.current?.showModal();
    else createDialog.current?.close();
  }, [creating]);

  const planFileRef = useRef<HTMLInputElement>(null);
  const floorplanRef = useRef<SVGSVGElement>(null);
  const touch = useRef({
    points: new Map<number, DOMPoint>(),
    pinch: null as { distance: number; zoom: number } | null,
    suppressClick: false,
  });

  function handlePlanFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    setUploadError("");
    reader.onerror = () => {
      const message = "Не удалось прочитать файл. Попробуйте другое фото.";
      if (creating) setUploadError(message);
      else notify?.(message);
    };
    reader.onload = () => {
      const dataUrl = reader.result as string;
      patch?.({
        planImage: dataUrl,
        planImageOpacity: 0.65,
        source: "План застройщика",
        rooms: creating ? p.rooms : p.rooms?.length ? p.rooms : DEFAULT_DETECTED_ROOMS,
      });
      if (creating) {
        setIso(false);
        createDialog.current?.close();
      }
      notify?.("План застройщика загружен");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  const seenOutlets = useRef(new Set<number>());
  const displayedOrbit = useRef(orbit);
  const orbitRequest = useRef<typeof orbit | null>(null);
  const flick = useRef({ yaw: 0, roll: 0 });
  const lastHover = useRef<{ x: number; y: number; time: number } | null>(null);

  const resetFlick = () => {
    flick.current = { yaw: 0, roll: 0 };
    lastHover.current = null;
  };
  const displayedZoom = useRef(zoom);
  const resize = useRef<{ side: "w" | "d"; start: number; value: number; inverse: DOMMatrix } | null>(null);
  const world = useRef<SVGGElement>(null),
    rotation = useRef<{
      x: number;
      y: number;
      angle: number;
      tilt: number;
      roll: number;
      horizontalSwipe?: boolean;
    } | null>(null),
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

  useEffect(() => {
    const board = floorplanRef.current;
    if (!board || preview) return;

    const wheelZoom = (event: WheelEvent) => {
      if (!event.deltaY || drag.current || rotation.current || resize.current) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? board.clientHeight : 1;
      const sensitivity = event.ctrlKey ? 0.01 : 0.002;
      setZoom((current) => clampZoom(current * Math.exp(-event.deltaY * unit * sensitivity)));
    };

    board.addEventListener("wheel", wheelZoom, { passive: false });
    return () => board.removeEventListener("wheel", wheelZoom);
  }, [preview]);

  const { w, d } = p,
    door = Math.min(86, w - 30, d),
    chosen = p.items.find((i) => i.id === selected),
    fault = Object.values(problems).find(message => message === outsideWallMessage),
    unit = Math.max(1, Math.max(w, d) / 420),
    pad = 48 * unit;

  const { angle, tilt, roll } = orbit;
  const radians = (angle * Math.PI) / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  const rollRadians = (roll * Math.PI) / 180;
  const grid = Math.max(20, Math.ceil(Math.max(w, d) / 40 / 10) * 10);
  const tallest = Math.max(0, ...p.items.map((i) => i.h));
  const largestRise = demoRise(preview ? tallest : Math.max(tallest, 240), tilt);
  const diameter = Math.hypot(w, d) + 2 * pad;

  useEffect(() => {
    if (!preview) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastFrame = performance.now();
    let orbitTime = 0;
    let yawSpeed = 0.014;
    let rollSpeed = 0;

    function animate(time: number) {
      const elapsed = Math.max(0, Math.min(time - lastFrame, 50));
      lastFrame = time;
      const current = displayedZoom.current;
      const scrollProgress = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      const target = reduceMotion.matches ? 1.25 : 1.25 - scrollProgress * 0.56;
      if (current !== target) {
        const eased = 1 - Math.exp(-elapsed / 95);
        const next =
          Math.abs(target - current) < 0.001
            ? target
            : current + (target - current) * eased;
        displayedZoom.current = next;
        setZoom(next);
      }
      const requested = orbitRequest.current;
      const pose = displayedOrbit.current;
      if (requested) {
        const close =
          Math.abs(requested.angle - pose.angle) < 0.06 &&
          Math.abs(requested.tilt - pose.tilt) < 0.0008 &&
          Math.abs(requested.roll - pose.roll) < 0.04;
        const response = 1 - Math.exp(-elapsed / 35);
        const next =
          close || reduceMotion.matches
            ? requested
            : {
                angle: pose.angle + (requested.angle - pose.angle) * response,
                tilt: pose.tilt + (requested.tilt - pose.tilt) * response,
                roll: pose.roll + (requested.roll - pose.roll) * response,
              };
        if (next === requested) orbitRequest.current = null;
        displayedOrbit.current = next;
        setOrbit(next);
      }

      if (
        !reduceMotion.matches &&
        !requested &&
        !rotation.current &&
        !drag.current &&
        !resize.current
      ) {
        const momentum = flick.current;
        const previousPhase = orbitTime / 4200;
        orbitTime += elapsed;
        const tiltDelta = 0.032 * (Math.sin(orbitTime / 4200) - Math.sin(previousPhase));
        const decay = Math.exp(-elapsed / 400);
        flick.current = { yaw: momentum.yaw * decay, roll: momentum.roll * decay };
        const response = 1 - Math.exp(-elapsed / 140);
        yawSpeed += (0.014 + momentum.yaw - yawSpeed) * response;
        rollSpeed += (momentum.roll - rollSpeed) * response;
        const next = {
          angle: (pose.angle + elapsed * yawSpeed) % 360,
          tilt: Math.min(0.9, Math.max(0.36, pose.tilt + tiltDelta)),
          roll: Math.max(-19, Math.min(19, pose.roll + elapsed * rollSpeed)),
        };
        displayedOrbit.current = next;
        setOrbit(next);
      } else {
        yawSpeed = 0;
        rollSpeed = 0;
      }
      frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [preview]);

  const frameWidth = preview ? diameter * 1.23 : Math.abs(cos) * w + Math.abs(sin) * d + 2 * pad;
  const frameDepth = preview ? diameter * 1.02 : tilt * (Math.abs(sin) * w + Math.abs(cos) * d) + 2 * pad;
  const viewBox = iso
    ? `${(w - frameWidth) / 2} ${(d - frameDepth) / 2 - largestRise} ${frameWidth} ${frameDepth + largestRise}`
    : `${-pad} ${-pad} ${w + 2 * pad} ${d + 2 * pad}`;

  const depth = (i: Item) => {
    const bounds = size(i);
    return (i.x + bounds.w / 2) * sin + (i.y + bounds.d / 2) * cos;
  };

  function adjustOrbit(angle: number, tilt: number, roll = 0) {
    const next = {
      angle: preview ? angle : angle % 360,
      tilt: Math.max(0.36, Math.min(0.9, tilt)),
      roll: Math.max(-19, Math.min(19, roll)),
    };
    if (preview) orbitRequest.current = next;
    else setOrbit(next);
  }

  function project(x: number, y: number) {
    const dx = x - w / 2;
    const dy = y - d / 2;
    const planeX = iso ? cos * dx - sin * dy : dx;
    const planeY = iso ? tilt * (sin * dx + cos * dy) : dy;
    return [
      w / 2 + zoom * (Math.cos(rollRadians) * planeX - Math.sin(rollRadians) * planeY),
      d / 2 + zoom * (Math.sin(rollRadians) * planeX + Math.cos(rollRadians) * planeY),
    ];
  }

  function setDimension(side: "w" | "d", value: number) {
    const next = Math.min(maxRoomSize, Math.max(minimumRoomSide(p, side), Math.round(value)));
    if (next !== p[side] && patch) {
      patch({ [side]: next, source: "Ручной ввод" });
    }
  }

  function finishGesture() {
    if (resize.current || drag.current || rotation.current) resetFlick();
    resize.current = null;
    drag.current = null;
    rotation.current = null;
  }

  function startPlanGesture(event: React.PointerEvent<SVGSVGElement>) {
    if (preview) {
      orbitRequest.current = null;
      resetFlick();
      return;
    }

    const gesture = touch.current;
    if (!gesture.points.size) gesture.suppressClick = false;
    if (event.pointerType !== "touch") return;

    gesture.points.set(event.pointerId, new DOMPoint(event.clientX, event.clientY));
    if (gesture.points.size === 1) return;

    if (gesture.points.size === 2) {
      gesture.pinch = { distance: Math.max(1, touchDistance(gesture.points)), zoom };
      gesture.suppressClick = true;
      finishGesture();
    }
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function endPlanTouch(event: React.PointerEvent<SVGSVGElement>) {
    const gesture = touch.current;
    if (!gesture.points.delete(event.pointerId)) return;
    if (gesture.points.size < 2) gesture.pinch = null;
    else gesture.pinch = { distance: Math.max(1, touchDistance(gesture.points)), zoom };
  }

  function dimension(side: "w" | "d") {
    const offset = 33 * unit;
    const depthEdge = d + offset;
    const widthEdge = iso ? -offset : w + offset;
    const [x, y] = side === "w" ? project(0, depthEdge) : project(widthEdge, 0);
    const [endX, endY] = side === "w" ? project(w, depthEdge) : project(widthEdge, d);
    const length = Math.hypot(endX - x, endY - y);
    const dx = (endX - x) / length;
    const dy = (endY - y) / length;
    const trim = Math.min(length * 0.1, 24 * unit);
    const shortened = length - trim * 2;
    const direction = (Math.atan2(dy, dx) * 180) / Math.PI;
    const midX = (x + endX) / 2;
    const midY = (y + endY) / 2;
    const outward = Math.sign((midX - w / 2) * -dy + (midY - d / 2) * dx) || 1;
    const labelGap = 15 * unit;
    const head = 8 * unit;
    const arrow = `M0 0H${shortened} M${head} ${-head / 2}L0 0l${head} ${head / 2}
      M${shortened - head} ${-head / 2}L${shortened} 0l${-head} ${head / 2}`;
    return (
      <g
        key={side}
        className="plan-dimension"
        role="slider"
        tabIndex={0}
        aria-label={side === "w" ? "Длина комнаты" : "Ширина комнаты"}
        aria-valuenow={p[side]}
        aria-valuemin={minimumRoomSide(p, side)}
        aria-valuemax={maxRoomSize}
        aria-valuetext={`${p[side]} см`}
        aria-orientation={side === "w" ? "horizontal" : "vertical"}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const matrix = world.current?.getScreenCTM();
          if (!matrix) return;
          event.stopPropagation();
          event.preventDefault();
          setOutlet(null);
          const inverse = matrix.inverse();
          const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
          resize.current = { side, start: side === "w" ? at.x : at.y, value: p[side], inverse };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onKeyDown={(event) => {
          const values: Record<string, number> = {
            ArrowLeft: p[side] - 5,
            ArrowDown: p[side] - 5,
            ArrowRight: p[side] + 5,
            ArrowUp: p[side] + 5,
            Home: minimumRoomSide(p, side),
            End: maxRoomSize,
          };
          if (!Object.hasOwn(values, event.key)) return;
          event.stopPropagation();
          event.preventDefault();
          setDimension(side, values[event.key]);
        }}
      >
        <g transform={`translate(${x + dx * trim} ${y + dy * trim}) rotate(${direction})`}>
          <path className="dimension-hit" d={`M0 0H${shortened}`} strokeWidth={22 * unit} />
          <path className="dimension-line" d={arrow} strokeWidth={2.8 * unit} />
        </g>
        <text
          x={midX - dy * labelGap * outward}
          y={midY + dx * labelGap * outward}
          fontSize={11 * unit}
          strokeWidth={5 * unit}
          dominantBaseline="central"
          textAnchor="middle"
        >
          {p[side]} см
        </text>
      </g>
    );
  }

  const rotateItem = (item: Item) => {
    if (item.locked || comment) return;
    const next = rotateOnPlan(item, p);
    if (next) change(item.id, next);
  };

  const scene = (
    <g ref={world}>
      <defs>
        <pattern
          id="floor"
          width={grid}
          height={grid}
          patternUnits="userSpaceOnUse"
        >
          <rect width={grid} height={grid} fill="#ffffff" />
          <path
            d={`M0 ${grid}V0H${grid}`}
            fill="none"
            stroke="#e4e8e1"
            strokeWidth=".65"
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

      {iso ? (
        <HomeRoomFloor w={w} d={d} angle={angle} tilt={tilt} showWalls={!preview} />
      ) : (
        <rect
          x="-3"
          y="-3"
          width={w + 6}
          height={d + 6}
          fill="url(#timber)"
          stroke="#202020"
          strokeWidth="7"
        />
      )}


      <path d={`M24 ${d}h${door}`} stroke="white" strokeWidth="9" />
      <path
        d={`M24 ${d}v-${door} A${door} ${door} 0 0 1 ${24 + door} ${d}Z`}
        fill={zones ? "#8da68644" : "none"}
        stroke="#777"
        strokeDasharray="3 2"
        strokeWidth="1.3"
      />
      <path d={`M24 ${d}v-${door}`} stroke="#242424" strokeWidth="3" />
      <g stroke="#527083" fill="#d7effb" aria-label="Окно">
        <title>Окно</title>
        <rect x={w * 0.5} y={-7 * unit} width={w * 0.31} height={8 * unit} />
        <path d={`M${w * 0.5} ${-3 * unit}h${w * 0.31} M${w * 0.655} ${-7 * unit}v${8 * unit}`} />
      </g>

      {[...p.items]
        .sort(
          (a, b) =>
            Number(b.demoShape === "rug") - Number(a.demoShape === "rug") ||
            (iso ? depth(a) - depth(b) : 0)
        )
        .map((i) => {
          const j = p.items.indexOf(i),
            s = size(i),
            active = selected === i.id,
            color = problems[i.id] ? "#cb534a" : "#407ec3";

          return (
            <g
              key={i.id}
              className="plan-piece"
              aria-label={i.name}
              transform={`translate(${i.x} ${i.y})`}
              style={{
                cursor: comment ? "crosshair" : i.locked ? "pointer" : "grab",
              }}
              onPointerDown={(e) => {
                if (comment) return;
                e.stopPropagation();
                setOutlet(null);
                select(i.id);
                if (i.locked) return;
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

              {iso ? (
                <g transform={`translate(${s.w / 2} ${s.d / 2}) rotate(${i.angle}) translate(${-i.w / 2} ${-i.d / 2})`}>
                  <HomeFurniture item={i} angle={angle} tilt={tilt} />
                </g>
              ) : (
                <g transform={`translate(${s.w / 2} ${s.d / 2}) rotate(${i.angle}) translate(${-i.w / 2} ${-i.d / 2})`}>
                  <Drawing i={i} iso={false} />
                </g>
              )}

              {!preview && (active || problems[i.id]) && (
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

              {!preview && <g transform={`translate(${s.w / 2} ${s.d / 2})`}>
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
              </g>}

              {active && !comment && (
                <>
                  <g
                    transform={`translate(${s.w + 2} -2)`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (preview) change(i.id, { angle: (i.angle + 90) % 360 });
                      else rotateItem(i);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <title>Повернуть на 90°</title>
                    <circle r="9" fill="white" stroke={color} />
                    <text textAnchor="middle" dy="4" fontSize="13" fill={color}>
                      ↻
                    </text>
                  </g>
                  {deleteItem && (
                    <g
                      transform="translate(-2 -2)"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        deleteItem(i.id);
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <title>Удалить с плана</title>
                      <circle r="9" fill="#fdf2f2" stroke="#d9534f" strokeWidth="1.2" />
                      <text textAnchor="middle" dy="3.5" fontSize="12" fontWeight="bold" fill="#d9534f">
                        ×
                      </text>
                    </g>
                  )}
                </>
              )}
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
          {deletePin && pin === n.id && (
            <g
              transform="translate(12 -12)"
              onClick={(e) => {
                e.stopPropagation();
                deletePin(n.id);
              }}
              style={{ cursor: "pointer" }}
            >
              <circle r="7" fill="#fdf2f2" stroke="#d9534f" strokeWidth="1" />
              <text textAnchor="middle" dy="3" fontSize="10" fontWeight="bold" fill="#d9534f">
                ×
              </text>
            </g>
          )}
        </g>
      ))}
    </g>
  );

  return (
    <section className={preview ? "plan panel sf-home-room" : "plan panel"}>
      {creating && (
        <dialog ref={createDialog} className="create-plan-dialog" aria-labelledby="create-plan-title"
          onClose={() => { if (location.hash === "#create") location.replace("#planner"); }}>
          <h2 id="create-plan-title">Создать комнату</h2>
          <p>Загрузите фото плана застройщика, чтобы сохранить его в проекте.</p>
          <label>Фото плана<input type="file" accept="image/*" onChange={handlePlanFileChange} /></label>
          {uploadError && <p role="alert">{uploadError}</p>}
          <button type="button" onClick={() => createDialog.current?.close()}>Продолжить без фото</button>
        </dialog>
      )}
      {!preview && (
        <div className="panelhead">
          <h2>
            <ScanLine /> План комнаты
          </h2>
          <div className="segment">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                className={iso === v ? "active" : ""}
                aria-pressed={iso === v}
                title={v ? "Объёмный вид комнаты" : "Вид комнаты сверху"}
                onClick={() => setIso(v)}
              >
                {v ? <Box /> : <Layers2 />}
                {v ? "3D" : "2D"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={iso ? "board board--3d" : "board"}>
        {!preview && (
          <div className="boardtools">
            <div className="toolgroup">
              <button
                title="Выбор предмета"
                aria-label="Выбор предмета"
                aria-pressed={!comment}
                className={!comment ? "toolactive" : ""}
                onClick={() => setComment(false)}
              >
                <MousePointer2 />
              </button>
              <button
                title="Комментарий на плане"
                aria-label="Комментарий на плане"
                aria-pressed={comment}
                className={comment ? "toolactive" : ""}
                onClick={() => setComment(true)}
              >
                <MessageSquare />
              </button>
            </div>
            <button
              className={"zonebutton " + (zones ? "on" : "")}
              aria-label="Зоны проходов"
              aria-pressed={zones}
              onClick={() => setZones(!zones)}
            >
              <Layers2 />
              <span className="plan-tool-full">Зоны проходов</span>
              <span className="plan-tool-short">Проходы</span>
            </button>
            <input
              type="file"
              ref={planFileRef}
              style={{ display: "none" }}
              accept="image/*,.pdf"
              onChange={handlePlanFileChange}
            />
            <button
              className={"zonebutton " + (p.planImage ? "on" : "")}
              aria-label={p.planImage ? "Сменить чертёж" : "Фото застройщика"}
              title={
                p.planImage
                  ? "Сменить чертёж от застройщика"
                  : "Загрузить фото чертежа от застройщика"
              }
              onClick={() => planFileRef.current?.click()}
            >
              <Camera size={14} />
              <span className="plan-tool-full">{p.planImage ? "Сменить чертёж" : "Фото застройщика"}</span>
              <span className="plan-tool-short">Чертёж</span>
            </button>
            {p.planImage && (
              <button
                className="zonebutton"
                aria-label="Убрать чертёж"
                title="Удалить подложку чертежа"
                onClick={() => {
                  patch?.({ planImage: undefined });
                  notify?.("Чертёж застройщика удалён");
                }}
              >
                <Trash2 size={14} />
                <span className="plan-tool-full">Убрать чертёж</span>
                <span className="plan-tool-short">Убрать</span>
              </button>
            )}
          </div>
        )}

        <svg
          ref={floorplanRef}
          onPointerDownCapture={startPlanGesture}
          onPointerUpCapture={endPlanTouch}
          onPointerCancelCapture={endPlanTouch}
          onKeyDownCapture={preview ? resetFlick : undefined}
          className="floorplan"
          style={{ cursor: comment ? "crosshair" : iso ? "grab" : "default" }}
          aria-label="Интерактивный план комнаты"
          viewBox={viewBox}
          tabIndex={!preview || iso ? 0 : undefined}
          aria-keyshortcuts={preview ? undefined : "= - 0"}
          onKeyDown={(e) => {
            if (!preview && e.target === e.currentTarget && !e.ctrlKey && !e.metaKey && !e.altKey) {
              if (e.key === "+" || e.key === "=" || e.key === "-") {
                e.preventDefault();
                setZoom((current) => clampZoom(current + (e.key === "-" ? -0.1 : 0.1)));
                return;
              }
              if (e.key === "0") {
                e.preventDefault();
                setZoom(1);
                adjustOrbit(editorOrbit.angle, editorOrbit.tilt);
                return;
              }
            }
            if (!iso) return;
            const step = {
              ArrowLeft: [-8, 0],
              ArrowRight: [8, 0],
              ArrowUp: [0, -0.05],
              ArrowDown: [0, 0.05],
            }[e.key];
            if (!step) return;
            e.preventDefault();
            const pose = orbitRequest.current ?? orbit;
            adjustOrbit(pose.angle + step[0], pose.tilt + step[1], pose.roll);
          }}
          onPointerDown={(e) => {
            if (!iso || comment || e.button !== 0) return;
            e.preventDefault();
            setOutlet(null);
            rotation.current = { x: e.clientX, y: e.clientY, angle, tilt, roll };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const gesture = touch.current;
            if (gesture.points.has(e.pointerId)) {
              gesture.points.set(e.pointerId, new DOMPoint(e.clientX, e.clientY));
              const start = gesture.pinch;
              if (start) setZoom(clampZoom(start.zoom * touchDistance(gesture.points) / start.distance));
              if (gesture.suppressClick) return;
            }
            const resizing = resize.current;
            if (resizing) {
              const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(resizing.inverse);
              const position = resizing.side === "w" ? at.x : at.y;
              setDimension(resizing.side, resizing.value + position - resizing.start);
              return;
            }
            const from = rotation.current;
            if (from) {
              const dx = e.clientX - from.x;
              const dy = e.clientY - from.y;
              if (preview && e.pointerType === "touch" && from.horizontalSwipe === undefined) {
                if (Math.hypot(dx, dy) < 8) return;
                from.horizontalSwipe = Math.abs(dx) >= Math.abs(dy);
              }
              if (from.horizontalSwipe === false) return;
              adjustOrbit(
                from.angle + dx * 0.65,
                from.tilt + dy * 0.003,
                preview ? from.roll + dy * 0.15 : 0
              );
            }
            const g = drag.current;
            if (g) {
              const at = point(e);
              change(g.id, {
                x: Math.round(g.ox + at.x - g.x),
                y: Math.round(g.oy + at.y - g.y),
              });
            } else if (preview && !from && e.pointerType === "mouse" && !e.buttons) {
              const at = { x: e.clientX, y: e.clientY, time: performance.now() };
              const last = lastHover.current;
              lastHover.current = at;
              if (!last || at.time - last.time > 90) return;
              const span = Math.max(12, at.time - last.time);
              const vx = (at.x - last.x) / span;
              const vy = (at.y - last.y) / span;
              if (Math.hypot(vx, vy) < 0.8) return;
              flick.current = {
                yaw: Math.max(-0.085, Math.min(0.085, vx * 0.032)),
                roll: Math.max(-0.025, Math.min(0.025, vy * 0.012)),
              };
            }
          }}
          onPointerLeave={() => {
            lastHover.current = null;
          }}
          onLostPointerCapture={finishGesture}
          onPointerUp={finishGesture}
          onPointerCancel={finishGesture}
          onClickCapture={(e) => {
            if (!touch.current.suppressClick || e.detail === 0) return;
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            if (comment) {
              const at = point(e);
              if (at.x >= 0 && at.y >= 0 && at.x <= w && at.y <= d)
                addPin(Math.round(at.x), Math.round(at.y));
            }
          }}
        >
          {!comment && (
            <g aria-label="Размеры комнаты">
              {dimension("w")}
              {dimension("d")}
            </g>
          )}

          <g
            transform={`translate(${w / 2} ${d / 2}) scale(${zoom}) ${
              iso ? `rotate(${roll}) scale(1 ${tilt}) rotate(${angle})` : ""
            } translate(${-w / 2} ${-d / 2})`}
          >
            {scene}
          </g>

          {[0.28, 0.73].map((position, index) => {
            const [x, y] = project(w + 7 * unit, d * position);
            const towardCenter = x > w / 2 ? -1 : 1;
            const open = outlet === index;
            return (
              <g
                key={position}
                className="plan-outlet"
                aria-label="Розетка"
                transform={`translate(${x} ${y}) scale(${unit})`}
                onPointerDown={(event) => {
                  if (!comment) event.stopPropagation();
                }}
                onPointerEnter={(event) => {
                  if (
                    event.pointerType !== "mouse" ||
                    event.buttons ||
                    comment ||
                    resize.current ||
                    rotation.current ||
                    drag.current ||
                    seenOutlets.current.has(index)
                  )
                    return;
                  seenOutlets.current.add(index);
                  setOutlet(index);
                }}
                onPointerLeave={() =>
                  setOutlet((shown) => (shown === index ? null : shown))
                }
              >
                <circle r="8" fill="transparent" />
                <g className={open ? "outlet-symbol open" : "outlet-symbol"}>
                  <circle r="4.5" fill="white" stroke="#242424" strokeWidth="1.2" />
                  <circle cx="-1.5" r=".7" fill="#242424" />
                  <circle cx="1.5" r=".7" fill="#242424" />
                </g>
                {open && (
                  <text
                    x={towardCenter * 13}
                    y="0"
                    dominantBaseline="central"
                    textAnchor={towardCenter === -1 ? "end" : "start"}
                  >
                    Розетка
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {!preview && (
          <div className="plan-zoom" role="group" aria-label="Масштаб плана">
            <button type="button" aria-label="Уменьшить масштаб" disabled={zoom <= 0.5}
              onClick={() => setZoom((current) => clampZoom(current - 0.15))}>
              <Minus aria-hidden="true" />
            </button>
            <button type="button" aria-label="Увеличить масштаб" disabled={zoom >= 1.5}
              onClick={() => setZoom((current) => clampZoom(current + 0.15))}>
              <Plus aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {!preview && (fault || pin || comment) && (
        <div className={"planstatus " + (fault ? "danger" : "")} role="status">
          {fault ? <TriangleAlert /> : <ShieldCheck />}
          <span>
            {fault && <span className="block">{fault}</span>}
            {pin && p.pins.find((n) => n.id === pin)?.text}
            {!pin && comment && "Выберите место на плане, чтобы оставить заметку"}
          </span>
        </div>
      )}

      {!preview && (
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
      )}
      {chosen && openInspector && (
        <button type="button" className="plan-item-settings outline"
          aria-controls="selected-item-inspector" onClick={openInspector}>
          <Settings2 aria-hidden="true" /> Настроить предмет
        </button>
      )}
    </section>
  );
}
