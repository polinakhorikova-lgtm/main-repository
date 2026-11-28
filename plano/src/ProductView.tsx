import Volume from "./Volume";
import { type Product, type Kind } from "./model";

const order: Kind[] = ["chair", "sofa", "table", "cabinet", "desk", "shelf"];
export function ProductPhoto({ p }: { p: Product }) {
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
