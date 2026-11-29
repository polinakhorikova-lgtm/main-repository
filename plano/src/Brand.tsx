import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import "./brand.css";

// Positions and sizes of the beams in the isometric mark.
const beams = [
  { x: -10, y: -3, z: 11, w: 6, l: 20, h: 4 },
  { x: 0, y: -3, z: 11, w: 6, l: 20, h: 4 },
  { x: 10, y: -3, z: 11, w: 6, l: 20, h: 4 },
  { x: 0, y: 10, z: 11, w: 26, l: 6, h: 4 },
  { x: -3, y: 10, z: 3, w: 20, l: 6, h: 4 },
  { x: -3, y: 10, z: -5, w: 20, l: 6, h: 4 },
  { x: 10, y: -10, z: 0, w: 6, l: 6, h: 18 },
  { x: 10, y: 0, z: -2, w: 6, l: 6, h: 22 },
  { x: 10, y: 10, z: -4, w: 6, l: 6, h: 26 },
];
const faces = ["top", "bottom", "front", "back", "left", "right"];
const turns = [
  "rotateX(54deg) rotateY(0deg) rotateZ(45deg)",
  "rotateX(71deg) rotateY(-26deg) rotateZ(135deg)",
  "rotateX(117deg) rotateY(0deg) rotateZ(225deg)",
  "rotateX(71deg) rotateY(26deg) rotateZ(315deg)",
  "rotateX(54deg) rotateY(0deg) rotateZ(405deg)",
].map((transform) => ({ transform }));

const spinPreference = "(any-hover: hover) and (prefers-reduced-motion: no-preference)";

export function BrandMark({ animated = false }: { animated?: boolean }) {
  const model = useRef<HTMLSpanElement>(null);
  const motion = useRef<Animation | null>(null);

  useEffect(() => {
    if (!animated) return;
    const preference = window.matchMedia(spinPreference);
    function stopIfDisabled() {
      if (!preference.matches) motion.current?.cancel();
    }
    preference.addEventListener("change", stopIfDisabled);
    return () => {
      preference.removeEventListener("change", stopIfDisabled);
      motion.current?.cancel();
    };
  }, [animated]);

  function startSpin(event: PointerEvent<HTMLSpanElement>) {
    const cube = model.current;
    if (!cube || event.pointerType === "touch" || !window.matchMedia(spinPreference).matches) return;

    const spin = () => {
      motion.current = cube.animate(turns, { duration: 4200, iterations: Infinity });
    };

    const returning = motion.current;
    if (returning?.playState === "running") {
      returning.onfinish = spin;
    } else {
      spin();
    }
  }

  function settleCube(event: PointerEvent<HTMLSpanElement>) {
    const cube = model.current;
    const active = motion.current;
    if (!cube || active?.playState !== "running" || event.pointerType === "touch") return;

    const currentPose = getComputedStyle(cube).transform;
    active.cancel();
    const restPose = getComputedStyle(cube).transform;
    motion.current = cube.animate(
      [{ transform: currentPose }, { transform: restPose }],
      { duration: 500, easing: "cubic-bezier(0.2, 0.7, 0.25, 1)" },
    );
  }

  return (
    <span
      className="sf-brand-mark"
      aria-hidden="true"
      onPointerEnter={animated ? startSpin : undefined}
      onPointerLeave={animated ? settleCube : undefined}
    >
      <span className="sf-brand-model" ref={model}>
        {beams.map(({ x, y, z, w, l, h }) => (
          <span
            className="sf-brand-beam"
            key={`${x}:${y}:${z}`}
            style={{
              "--x": x, "--y": y, "--z": z,
              "--w": w, "--l": l, "--h": h,
            } as CSSProperties}
          >
            {faces.map((face) => (
              <span className="sf-brand-face" data-face={face} key={face} />
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}

export default function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="sf-brand"
      type="button"
      onClick={onClick}
      aria-label="Форма — на главную"
    >
      <BrandMark animated />
      <svg className="sf-brand-name" viewBox="0 0 152 34" aria-hidden="true">
        <path d="M15 3v28 M11 7C6 7 2 11 2 17s4 10 9 10 M19 7c5 0 9 4 9 10s-4 10-9 10" />
        <path d="M54 7a12.5 12.5 0 0 0-14 20.5 M44 29a12.5 12.5 0 0 0 13-18.5" />
        <path d="M66 5h9a7 7 0 0 1 0 14h-9V9 M66 23v7" />
        <path d="M90 30V5l10 13 10-13v13 M110 22v8" />
        <path d="M118 30l11-25 11 25 M122 22h8" />
        <circle cx="148" cy="28" r="2" />
      </svg>
    </button>
  );
}
