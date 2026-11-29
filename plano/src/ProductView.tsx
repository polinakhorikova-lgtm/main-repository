import Volume from "./Volume";
import { demoRise, HomeFurniture } from "./HomeRoomScene";
import { type Product, type Kind } from "./model";

const order: Kind[] = ["chair", "sofa", "table", "cabinet", "desk", "shelf"];
export function ProductPhoto({ p }: { p: Product }) {
  if (p.imported) {
    const tilt = .68;
    const angle = -26;
    const span = Math.hypot(p.w, p.d) + 12;
    const rise = demoRise(p.h, tilt);
    return <div className="model-photo">
      <svg role="img" aria-label={`Схематичная модель · ${p.name}`} viewBox={`${-span / 2} ${-rise - 8} ${span * 1.6} ${span + rise}`}>
        <g transform={`scale(1 ${tilt}) rotate(${angle})`}>
          <HomeFurniture item={{ ...p, angle: 0 }} angle={angle} tilt={tilt} />
        </g>
      </svg>
    </div>;
  }
  if (p.url.includes("1345210373"))
    return (
      <div className="model-photo">
        <Volume product={p} angle={26} />
      </div>
    );
  const n = order.indexOf(p.kind);
  return (
    <div
      className="sf-photo"
      role="img"
      aria-label={p.name}
      style={{
        backgroundPosition: (n % 3) * 50 + "% " + Math.floor(n / 3) * 100 + "%",
      }}
    />
  );
}
export function Rotation({ p, angle }: { p: Product; angle: number }) {
  if (p.kind !== "chair") return <Volume product={p} angle={angle} />;
  const frame = ((Math.round(angle / 45) % 8) + 8) % 8;
  return (
    <div className="terra-wrap">
      <div
        role="img"
        aria-label={"Кресло «Терра», ракурс " + frame * 45 + "°"}
        className="terra-frame"
        style={{
          backgroundPosition:
            ((frame % 4) * 100) / 3 + "% " + Math.floor(frame / 4) * 100 + "%",
        }}
      />
    </div>
  );
}
