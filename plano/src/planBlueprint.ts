import type { DetectedRoom } from "./model";

export const DEFAULT_DETECTED_ROOMS: DetectedRoom[] = [
  {
    id: "room-living",
    name: "Гостиная",
    w: 420,
    d: 340,
    h: 270,
    area: "14.3 м²",
    purpose: "Зона отдыха и приёма гостей",
  },
  {
    id: "room-kitchen",
    name: "Кухня",
    w: 320,
    d: 280,
    h: 270,
    area: "9.0 м²",
    purpose: "Кухонный гарнитур и обеденная зона",
  },
  {
    id: "room-bedroom",
    name: "Спальня",
    w: 360,
    d: 320,
    h: 270,
    area: "11.5 м²",
    purpose: "Кровать, гардероб и зона сна",
  },
  {
    id: "room-hall",
    name: "Прихожая",
    w: 240,
    d: 170,
    h: 270,
    area: "4.1 м²",
    purpose: "Входная зона и шкаф для одежды",
  },
  {
    id: "room-bath",
    name: "Ванная комната",
    w: 210,
    d: 170,
    h: 270,
    area: "3.6 м²",
    purpose: "Санузел, ванна и стиральная машина",
  },
  {
    id: "room-balcony",
    name: "Балкон / Лоджия",
    w: 270,
    d: 115,
    h: 270,
    area: "3.1 м²",
    purpose: "Зона отдыха и панорамное остекление",
  },
];

export function createSampleDeveloperPlan(): string {
  const W = 800;
  const H = 600;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#fafaf7"/>
    <defs>
      <pattern id="archgrid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e8e9e2" stroke-width="0.6"/>
      </pattern>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#archgrid)"/>

    <!-- Outer perimeter wall -->
    <rect x="40" y="40" width="720" height="520" fill="none" stroke="#232b26" stroke-width="8"/>

    <!-- Internal walls -->
    <line x1="420" y1="40" x2="420" y2="380" stroke="#232b26" stroke-width="6"/>
    <line x1="40" y1="300" x2="420" y2="300" stroke="#232b26" stroke-width="6"/>
    <line x1="420" y1="380" x2="760" y2="380" stroke="#232b26" stroke-width="6"/>
    <line x1="580" y1="380" x2="580" y2="560" stroke="#232b26" stroke-width="6"/>
    <rect x="40" y="480" width="280" height="80" fill="#f4f6f1" stroke="#232b26" stroke-width="4"/>

    <!-- Windows (blue double lines) -->
    <rect x="120" y="38" width="200" height="6" fill="#88b8cc"/>
    <line x1="120" y1="41" x2="320" y2="41" stroke="#295568" stroke-width="1.5"/>

    <rect x="100" y="556" width="160" height="6" fill="#88b8cc"/>
    <line x1="100" y1="559" x2="260" y2="559" stroke="#295568" stroke-width="1.5"/>

    <rect x="520" y="38" width="180" height="6" fill="#88b8cc"/>
    <line x1="520" y1="41" x2="700" y2="41" stroke="#295568" stroke-width="1.5"/>

    <!-- Door swings (arcs) -->
    <path d="M 760 220 A 70 70 0 0 0 690 150" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="760" y1="220" x2="690" y2="220" stroke="#232b26" stroke-width="3"/>

    <path d="M 420 200 A 70 70 0 0 0 350 270" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="200" x2="350" y2="200" stroke="#232b26" stroke-width="3"/>

    <path d="M 420 340 A 70 70 0 0 1 350 410" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="340" x2="350" y2="340" stroke="#232b26" stroke-width="3"/>

    <path d="M 420 120 A 70 70 0 0 1 490 50" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="120" x2="490" y2="120" stroke="#232b26" stroke-width="3"/>

    <path d="M 580 430 A 60 60 0 0 0 520 490" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="580" y1="430" x2="520" y2="430" stroke="#232b26" stroke-width="3"/>

    <!-- ROOM LABELS & SIZES -->
    <g transform="translate(230, 160)">
      <rect x="-80" y="-30" width="160" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">1. Гостиная</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">14.3 м² (4.20 × 3.40 м)</text>
    </g>

    <g transform="translate(590, 180)">
      <rect x="-75" y="-30" width="150" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">2. Кухня</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">9.0 м² (3.20 × 2.80 м)</text>
    </g>

    <g transform="translate(230, 420)">
      <rect x="-75" y="-30" width="150" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">3. Спальня</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">11.5 м² (3.60 × 3.20 м)</text>
    </g>

    <g transform="translate(540, 310)">
      <rect x="-70" y="-24" width="140" height="48" rx="6" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-3" font-family="Inter, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#202622" text-anchor="middle">4. Прихожая</text>
      <text x="0" y="15" font-family="ui-monospace, monospace" font-size="12" fill="#525c4d" text-anchor="middle">4.1 м² (2.4 × 1.7 м)</text>
    </g>

    <g transform="translate(670, 470)">
      <rect x="-65" y="-24" width="130" height="48" rx="6" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-3" font-family="Inter, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#202622" text-anchor="middle">5. Ванная</text>
      <text x="0" y="15" font-family="ui-monospace, monospace" font-size="12" fill="#525c4d" text-anchor="middle">3.6 м² (2.1 × 1.7 м)</text>
    </g>

    <g transform="translate(180, 520)">
      <text x="0" y="0" font-family="Inter, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#525c4d" text-anchor="middle">6. Балкон 3.1 м²</text>
    </g>

    <text x="60" y="75" font-family="Inter, -apple-system, sans-serif" font-size="13" font-weight="700" fill="#2c342e">ГК «Самолет» · Квартира № 48 (51.2 м²)</text>
    <text x="60" y="93" font-family="Inter, -apple-system, sans-serif" font-size="11" fill="#717a6d">План этажа от застройщика · Масштаб 1:100</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
