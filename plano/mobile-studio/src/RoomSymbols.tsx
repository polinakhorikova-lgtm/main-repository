import { featureFrame, roomFeatures, type RoomFeature } from "./roomGeometry";
import type { Project } from "./model";

export default function RoomSymbols({
  p,
  zones = false,
  selected,
  onSelect,
}: {
  p: Project;
  zones?: boolean;
  selected?: string;
  onSelect?: (f: RoomFeature) => void;
}) {
  return (
    <>
      {roomFeatures(p).map((f) => {
        const b = featureFrame(p, f),
          width = f.width,
          sign = f.outward ? -1 : 1;
        return (
          <g
            key={f.id}
            transform={`matrix(${b.tx} ${b.ty} ${b.nx} ${b.ny} ${b.x} ${b.y})`}
            onClick={
              onSelect
                ? (e) => {
                    e.stopPropagation();
                    onSelect(f);
                  }
                : undefined
            }
          >
            <title>
              {{ door: "Дверь", window: "Окно", outlet: "Розетка" }[f.kind]} ·{" "}
              {f.offset} см
            </title>
            {selected === f.id && (
              <rect
                x="-3"
                y="-8"
                width={width + 6}
                height="16"
                rx="4"
                fill="#e9b486"
              />
            )}
            {f.kind === "door" ? (
              <>
                <path d={`M0 0H${width}`} stroke="#f7f2e6" strokeWidth="10" />
                <path
                  d={`M0 0V${sign * width}A${width} ${width} 0 0 ${sign === 1 ? 0 : 1} ${width} 0Z`}
                  fill={zones ? "#99ae8240" : "none"}
                  stroke="#949a82"
                  strokeWidth="1.3"
                  strokeDasharray="3 2"
                />
                <path
                  d={`M0 0V${sign * width}`}
                  stroke="#65735d"
                  strokeWidth="2.5"
                />
              </>
            ) : f.kind === "window" ? (
              <g stroke="#507e89" fill="#d9ebee">
                <rect x="0" y="-5" width={width} height="7" />
                <path d={`M0 -1.5H${width} M${width / 2} -5v7`} />
              </g>
            ) : (
              <g
                transform={`translate(${width / 2} 0)`}
                stroke="#526459"
                fill="#fffcf1"
              >
                <circle r="4.5" />
                <path d="M-1.4 -1.6v3 M1.4 -1.6v3" />
              </g>
            )}
            {onSelect && (
              <rect
                x="-3"
                y="-10"
                width={width + 6}
                height="20"
                fill="transparent"
              />
            )}
          </g>
        );
      })}
    </>
  );
}
