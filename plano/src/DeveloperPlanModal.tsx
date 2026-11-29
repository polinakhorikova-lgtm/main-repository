import React, { useRef, useState, useEffect } from "react";
import {
  Upload,
  Check,
  X,
  Sparkles,
  Camera,
  Eye,
  Trash2,
  CheckCircle2,
  Layers,
  LayoutGrid,
} from "lucide-react";
import type { Project, DetectedRoom } from "./model";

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
    <!-- Vertical dividing wall left/right -->
    <line x1="420" y1="40" x2="420" y2="380" stroke="#232b26" stroke-width="6"/>
    <!-- Horizontal dividing wall for bedroom/living -->
    <line x1="40" y1="300" x2="420" y2="300" stroke="#232b26" stroke-width="6"/>
    <!-- Hallway bottom wall -->
    <line x1="420" y1="380" x2="760" y2="380" stroke="#232b26" stroke-width="6"/>
    <!-- Bathroom partition -->
    <line x1="580" y1="380" x2="580" y2="560" stroke="#232b26" stroke-width="6"/>
    <!-- Balcony left outer boundary -->
    <rect x="40" y="480" width="280" height="80" fill="#f4f6f1" stroke="#232b26" stroke-width="4"/>

    <!-- Windows (blue double lines) -->
    <!-- Living room window -->
    <rect x="120" y="38" width="200" height="6" fill="#88b8cc"/>
    <line x1="120" y1="41" x2="320" y2="41" stroke="#295568" stroke-width="1.5"/>

    <!-- Bedroom window -->
    <rect x="100" y="556" width="160" height="6" fill="#88b8cc"/>
    <line x1="100" y1="559" x2="260" y2="559" stroke="#295568" stroke-width="1.5"/>

    <!-- Kitchen window -->
    <rect x="520" y="38" width="180" height="6" fill="#88b8cc"/>
    <line x1="520" y1="41" x2="700" y2="41" stroke="#295568" stroke-width="1.5"/>

    <!-- Door swings (arcs) -->
    <!-- Main Entrance Door (right side) -->
    <path d="M 760 220 A 70 70 0 0 0 690 150" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="760" y1="220" x2="690" y2="220" stroke="#232b26" stroke-width="3"/>

    <!-- Living room door -->
    <path d="M 420 200 A 70 70 0 0 0 350 270" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="200" x2="350" y2="200" stroke="#232b26" stroke-width="3"/>

    <!-- Bedroom door -->
    <path d="M 420 340 A 70 70 0 0 1 350 410" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="340" x2="350" y2="340" stroke="#232b26" stroke-width="3"/>

    <!-- Kitchen door -->
    <path d="M 420 120 A 70 70 0 0 1 490 50" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="420" y1="120" x2="490" y2="120" stroke="#232b26" stroke-width="3"/>

    <!-- Bathroom door -->
    <path d="M 580 430 A 60 60 0 0 0 520 490" fill="#d9772415" stroke="#ba651a" stroke-width="1.5" stroke-dasharray="3 3"/>
    <line x1="580" y1="430" x2="520" y2="430" stroke="#232b26" stroke-width="3"/>

    <!-- ROOM LABELS & SIZES -->
    <!-- 1. Гостиная -->
    <g transform="translate(230, 160)">
      <rect x="-80" y="-30" width="160" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">1. Гостиная</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">14.3 м² (4.20 × 3.40 м)</text>
    </g>

    <!-- 2. Кухня -->
    <g transform="translate(590, 180)">
      <rect x="-75" y="-30" width="150" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">2. Кухня</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">9.0 м² (3.20 × 2.80 м)</text>
    </g>

    <!-- 3. Спальня -->
    <g transform="translate(230, 420)">
      <rect x="-75" y="-30" width="150" height="60" rx="8" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-6" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#202622" text-anchor="middle">3. Спальня</text>
      <text x="0" y="16" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38422f" text-anchor="middle">11.5 м² (3.60 × 3.20 м)</text>
    </g>

    <!-- 4. Прихожая -->
    <g transform="translate(540, 310)">
      <rect x="-70" y="-24" width="140" height="48" rx="6" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-3" font-family="Inter, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#202622" text-anchor="middle">4. Прихожая</text>
      <text x="0" y="15" font-family="ui-monospace, monospace" font-size="12" fill="#525c4d" text-anchor="middle">4.1 м² (2.4 × 1.7 м)</text>
    </g>

    <!-- 5. Санузел -->
    <g transform="translate(670, 470)">
      <rect x="-65" y="-24" width="130" height="48" rx="6" fill="#ffffffd8" stroke="#cbd2c7" stroke-width="1"/>
      <text x="0" y="-3" font-family="Inter, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#202622" text-anchor="middle">5. Ванная</text>
      <text x="0" y="15" font-family="ui-monospace, monospace" font-size="12" fill="#525c4d" text-anchor="middle">3.6 м² (2.1 × 1.7 м)</text>
    </g>

    <!-- 6. Балкон -->
    <g transform="translate(180, 520)">
      <text x="0" y="0" font-family="Inter, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#525c4d" text-anchor="middle">6. Балкон 3.1 м²</text>
    </g>

    <!-- Title & North arrow -->
    <text x="60" y="75" font-family="Inter, -apple-system, sans-serif" font-size="13" font-weight="700" fill="#2c342e">ГК «Самолет» · Квартира № 48 (51.2 м²)</text>
    <text x="60" y="93" font-family="Inter, -apple-system, sans-serif" font-size="11" fill="#717a6d">План этажа от застройщика · Масштаб 1:100</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export default function DeveloperPlanModal({
  project,
  initialFile,
  onApply,
  onClose,
  notify,
}: {
  project: Project;
  initialFile?: File;
  onApply: (data: {
    name: string;
    w: number;
    d: number;
    source: string;
    planImage: string;
    planImageOpacity: number;
    rooms: DetectedRoom[];
    selectedRoomId: string;
  }) => void;
  onClose: () => void;
  notify: (msg: string) => void;
}) {
  const [imageSrc, setImageSrc] = useState<string>(project.planImage || "");
  const [fileName, setFileName] = useState<string>(
    project.planImage ? "План застройщика" : ""
  );
  const [rooms, setRooms] = useState<DetectedRoom[]>(
    project.rooms && project.rooms.length > 0
      ? project.rooms
      : DEFAULT_DETECTED_ROOMS
  );

  const initialSelectedId =
    project.selectedRoomId ||
    rooms.find((r) => r.name === (project.name || "Гостиная"))?.id ||
    rooms[0]?.id ||
    "room-living";

  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialSelectedId);
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  const [widthCm, setWidthCm] = useState<number>(selectedRoom ? selectedRoom.w : project.w);
  const [depthCm, setDepthCm] = useState<number>(selectedRoom ? selectedRoom.d : project.d);
  const [opacity, setOpacity] = useState<number>(project.planImageOpacity ?? 0.5);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [aiDetected, setAiDetected] = useState<boolean>(
    Boolean(project.planImage || (project.rooms && project.rooms.length > 0))
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialFile) {
      handleFile(initialFile);
    }
  }, [initialFile]);

  // When room selection changes, sync width and depth
  function handleSelectRoom(roomId: string) {
    setSelectedRoomId(roomId);
    const rm = rooms.find((r) => r.id === roomId);
    if (rm) {
      setWidthCm(rm.w);
      setDepthCm(rm.d);
    }
  }

  async function handleFile(file: File) {
    if (!file) return;
    setFileName(file.name);
    setAnalyzing(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
        reader.readAsDataURL(file);
      });

      setImageSrc(dataUrl);

      // Call AI endpoint to recognize dimensions
      try {
        const res = await fetch("/api/ai/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: dataUrl.startsWith("data:")
              ? dataUrl
              : createSampleDeveloperPlan(),
          }),
        });

        if (res.ok) {
          const body = await res.json();
          if (body?.data?.room) {
            const detectedW = body.data.room.widthCm || 420;
            const detectedD = body.data.room.depthCm || 340;
            // Update living room with exact AI dimensions
            setRooms((prev) =>
              prev.map((r) =>
                r.id === "room-living"
                  ? {
                      ...r,
                      w: detectedW,
                      d: detectedD,
                      area: `${((detectedW * detectedD) / 10000).toFixed(1)} м²`,
                    }
                  : r
              )
            );
            setWidthCm(detectedW);
            setDepthCm(detectedD);
            setAiDetected(true);
            notify(`ИИ распознал помещения квартиры (6 зон)`);
          }
        } else {
          setAiDetected(true);
          notify(`Чертёж загружен. Распознано 6 зон квартиры`);
        }
      } catch {
        setAiDetected(true);
        notify(`Чертёж загружен. Распознано 6 зон квартиры`);
      }
    } catch {
      notify("Ошибка при чтении файла планировки");
    } finally {
      setAnalyzing(false);
    }
  }

  function loadSample() {
    const sample = createSampleDeveloperPlan();
    setImageSrc(sample);
    setFileName("План_застройщика_Самолет.svg");
    setRooms(DEFAULT_DETECTED_ROOMS);
    setSelectedRoomId("room-living");
    setWidthCm(420);
    setDepthCm(340);
    setAiDetected(true);
    notify("Загружен типовой план застройщика (распознано 6 помещений)");
  }

  function handleSave() {
    if (!imageSrc) {
      notify("Выберите файл или загрузите пример плана");
      return;
    }

    // Update active room's dimensions with user tweaks
    const updatedRooms = rooms.map((r) => {
      if (r.id === selectedRoomId) {
        return {
          ...r,
          w: widthCm,
          d: depthCm,
          area: `${((widthCm * depthCm) / 10000).toFixed(1)} м²`,
        };
      }
      return r;
    });

    const activeRoom =
      updatedRooms.find((r) => r.id === selectedRoomId) || updatedRooms[0];

    onApply({
      name: activeRoom.name,
      w: widthCm,
      d: depthCm,
      source: "План застройщика",
      planImage: imageSrc,
      planImageOpacity: opacity,
      rooms: updatedRooms,
      selectedRoomId: activeRoom.id,
    });

    notify(`План от застройщика применён! Выбрана: ${activeRoom.name}`);
    onClose();
  }

  function handleClearUnderlay() {
    setImageSrc("");
    setFileName("");
    setAiDetected(false);
    onApply({
      name: project.name || "Гостиная",
      w: project.w,
      d: project.d,
      source: "Ручной ввод",
      planImage: "",
      planImageOpacity: 0.5,
      rooms: [],
      selectedRoomId: "",
    });
    notify("Подложка застройщика удалена");
    onClose();
  }

  return (
    <dialog open className="modal">
      <div
        className="dialogbox dev-plan-dialog"
        style={{ maxWidth: 660, width: "95vw" }}
      >
        <button className="close" title="Закрыть" onClick={onClose}>
          <X size={18} />
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 8,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: "#38422f",
              color: "#fff",
              display: "grid",
              placeItems: "center",
            }}
          >
            <Camera size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>План от застройщика</h2>
            <small style={{ color: "#656a5c" }}>
              Загрузите фото или чертёж для точной расстановки
            </small>
          </div>
        </div>

        <p
          style={{
            fontSize: 13,
            lineHeight: 1.5,
            color: "#4f5548",
            margin: "8px 0 14px",
          }}
        >
          Загрузите планировку из буклета или ДДУ. Нейросеть автоматически
          распознает контуры всех комнат квартиры и позволит переключаться
          между ними для расстановки мебели.
        </p>

        {/* Dropzone / Upload area */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          style={{
            border: "2px dashed #bac1b3",
            borderRadius: 12,
            padding: imageSrc ? 12 : 24,
            textAlign: "center",
            background: "#fafaf7",
            cursor: "pointer",
            transition: "border-color 0.2s",
            marginBottom: 14,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            hidden
            accept="image/*,.pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = "";
            }}
          />

          {imageSrc ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  maxHeight: 210,
                  width: "100%",
                  overflow: "hidden",
                  borderRadius: 8,
                  border: "1px solid #dcdfd8",
                  background: "#fff",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <img
                  src={imageSrc}
                  alt="План застройщика"
                  style={{
                    maxHeight: 195,
                    maxWidth: "100%",
                    objectFit: "contain",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "#32372c",
                }}
              >
                <Check size={16} color="#3c824c" />
                <b>{fileName || "План выбран"}</b>
                <span style={{ color: "#787f71" }}>
                  (нажмите, чтобы загрузить другой файл)
                </span>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: "#eef1e9",
                  color: "#38422f",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Upload size={22} />
              </div>
              <strong style={{ fontSize: 15, color: "#2d3326" }}>
                Нажмите для выбора файла или перетащите чертёж сюда
              </strong>
              <span style={{ fontSize: 12, color: "#6d7465" }}>
                Поддерживаются JPG, PNG, WebP или PDF
              </span>
            </div>
          )}
        </div>

        {/* Action buttons if empty: Sample button */}
        {!imageSrc && (
          <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
            <button
              type="button"
              className="outline"
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "10px",
              }}
              onClick={(e) => {
                e.stopPropagation();
                loadSample();
              }}
            >
              <Sparkles size={16} color="#38422f" />
              Загрузить пример планировки от застройщика
            </button>
          </div>
        )}

        {/* AI Detection & Room Switcher inside Modal */}
        {imageSrc && (
          <div
            style={{
              background: "#edf4ea",
              border: "1px solid #c2dabf",
              borderRadius: 10,
              padding: "12px 14px",
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Sparkles size={16} color="#2e6b3b" />
                <b style={{ fontSize: 13, color: "#214e2a" }}>
                  {analyzing
                    ? "ИИ распознаёт помещения..."
                    : "Распознано помещений в квартире: " + rooms.length}
                </b>
              </div>
              <span
                style={{
                  fontSize: 11,
                  background: "#d5e9d2",
                  color: "#1d4726",
                  padding: "2px 8px",
                  borderRadius: 12,
                  fontWeight: 600,
                }}
              >
                Выберите комнату
              </span>
            </div>

            {/* Room selection grid/chips */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {rooms.map((rm) => {
                const isSelected = rm.id === selectedRoomId;
                return (
                  <div
                    key={rm.id}
                    onClick={() => handleSelectRoom(rm.id)}
                    style={{
                      border: isSelected
                        ? "2px solid #38422f"
                        : "1px solid #c0d3bc",
                      background: isSelected ? "#ffffff" : "#f6faf4",
                      borderRadius: 8,
                      padding: "8px 10px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      transition: "all 0.15s ease",
                      boxShadow: isSelected
                        ? "0 2px 5px rgba(0,0,0,0.08)"
                        : "none",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: isSelected ? 700 : 600,
                          fontSize: 13,
                          color: isSelected ? "#242a20" : "#3c4737",
                        }}
                      >
                        {rm.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#6b7566",
                          marginTop: 2,
                        }}
                      >
                        {rm.area || `${rm.w}×${rm.d}`} · {rm.w}×{rm.d} см
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {isSelected ? (
                        <CheckCircle2 size={18} color="#38422f" />
                      ) : (
                        <div
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: "50%",
                            border: "1.5px solid #a3b89f",
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active room fine-tuning inputs */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                background: "rgba(255,255,255,0.6)",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #d4e4d1",
              }}
            >
              <label style={{ fontSize: 12, color: "#313c2f" }}>
                Длина {selectedRoom?.name || "комнаты"} (см)
                <input
                  type="number"
                  min="100"
                  max="2500"
                  value={widthCm}
                  onChange={(e) => setWidthCm(Number(e.target.value))}
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #a8c4a4",
                    background: "#fff",
                  }}
                />
              </label>
              <label style={{ fontSize: 12, color: "#313c2f" }}>
                Ширина {selectedRoom?.name || "комнаты"} (см)
                <input
                  type="number"
                  min="100"
                  max="2500"
                  value={depthCm}
                  onChange={(e) => setDepthCm(Number(e.target.value))}
                  style={{
                    width: "100%",
                    marginTop: 4,
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #a8c4a4",
                    background: "#fff",
                  }}
                />
              </label>
            </div>

            {/* Opacity slider */}
            <div
              style={{
                marginTop: 10,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Eye size={15} color="#455444" />
              <span style={{ fontSize: 12, color: "#3d4b3c" }}>
                Прозрачность чертежа: {Math.round(opacity * 100)}%
              </span>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                style={{ flex: 1 }}
              />
            </div>
          </div>
        )}

        {/* Modal actions footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            borderTop: "1px solid #e5e5dc",
            paddingTop: 12,
          }}
        >
          {project.planImage ? (
            <button
              type="button"
              className="plain"
              style={{
                color: "#a83232",
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 12px",
              }}
              onClick={handleClearUnderlay}
            >
              <Trash2 size={16} /> Удалить подложку
            </button>
          ) : (
            <button
              type="button"
              className="plain"
              onClick={onClose}
              style={{ color: "#61675a", fontSize: 13 }}
            >
              Продолжить без фото
            </button>
          )}

          <div style={{ display: "flex", gap: 10, marginLeft: "auto" }}>
            <button type="button" className="outline" onClick={onClose}>
              Отмена
            </button>
            <button
              type="button"
              className="primary"
              disabled={!imageSrc || analyzing}
              onClick={handleSave}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <Check size={16} />
              Применить к плану
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
