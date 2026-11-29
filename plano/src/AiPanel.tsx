import React, { useEffect, useRef, useState } from "react";
import { matches, schemas, type Schema } from "../server/contracts.mjs";
import type { Project } from "./model";

type Mode = keyof typeof schemas;
type Dimensions = { widthCm: number | null; depthCm: number | null; heightCm: number | null };
type Furniture = { category: string | null; name: string | null; dimensions: Dimensions; material: string | null; features: string[] };
type Segment = { kind: "wall" | "window" | "door"; start: {x: number; y: number}; end: {x: number; y: number} };
const modes: Record<Mode, string> = { brief: "Голос и текст", furniture: "Фото мебели", plan: "План комнаты", assistant: "Помощник" };
const labels: Record<string, string> = {
  room: "Размеры комнаты", dimensions: "Размеры предмета", widthCm: "Длина, см", depthCm: "Ширина, см",
  heightCm: "Высота, см", budgetRub: "Бюджет, ₽", furniture: "Мебель", category: "Категория", name: "Название",
  material: "Материал", features: "Характеристики", wishes: "Пожелания", constraints: "Ограничения",
  elements: "Элементы плана", kind: "Тип элемента", start: "Начало", end: "Конец", lengthCm: "Длина отрезка, см",
  notes: "Примечания", x: "X (0–1)", y: "Y (0–1)",
};
const segmentNames = { wall: "Стена", window: "Окно", door: "Дверь" };
const segmentColors = { wall: "#263a58", window: "#007da2", door: "#a74613" };
type FieldValue = null | string | number | FieldValue[] | { [key: string]: FieldValue };

function empty(schema: Schema): FieldValue {
  if (schema.properties) return Object.fromEntries(Object.entries(schema.properties).map(([key, field]) => [key, empty(field)]));
  if (schema.items) return [];
  if (schema.enum) return schema.enum[0];
  if (Array.isArray(schema.type)) return null;
  return schema.type === "number" ? 0 : "";
}

function Field({ name, value, schema, change }: { name?: string; value: FieldValue; schema: Schema; change: (value: FieldValue) => void }) {
  const label = name ? labels[name] || name : undefined;
  if (schema.properties) {
    const fields = Object.entries(schema.properties).map(([key, field]) => {
      const data = value as Record<string, FieldValue>;
      return <Field key={key} name={key} schema={field} value={data[key]} change={(next) => change({ ...data, [key]: next })} />;
    });
    return label ? <fieldset><legend>{label}</legend>{fields}</fieldset> : <div className="ai-fields">{fields}</div>;
  }
  if (schema.items) {
    const item = schema.items;
    const values = value as FieldValue[];
    return <fieldset><legend>{label}</legend>
      {values.map((entry, index) => <div key={index} className="ai-entry">
        <Field name={item.properties ? undefined : "Запись " + (index + 1)} schema={item} value={entry}
          change={(next) => change(values.map((current, n) => n === index ? next : current))} />
        <button type="button" onClick={() => change(values.filter((_, n) => n !== index))}>Убрать запись {index + 1}</button>
      </div>)}
      <button type="button" disabled={values.length >= (schema.maxItems ?? Infinity)} onClick={() => change([...values, empty(item)])}>Добавить запись</button>
    </fieldset>;
  }
  if (schema.enum) return <label>{label}<select value={String(value)} onChange={(event) => change(event.target.value)}>
    {schema.enum.map((option) => <option key={option} value={option}>{segmentNames[option as keyof typeof segmentNames] || option}</option>)}
  </select></label>;
  const numeric = [schema.type].flat().includes("number");
  const nullable = [schema.type].flat().includes("null");
  return <label>{label}<input type={numeric ? "number" : "text"} step={numeric ? "any" : undefined} value={value == null ? "" : String(value)}
    placeholder={nullable ? "Неизвестно" : undefined} onChange={(event) => {
      const next = event.target.value;
      change(next === "" && nullable ? null : numeric ? Number(next) : next);
    }} /></label>;
}

function dataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/;codecs=[^;]+(?=;base64,)/, ""));
    reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
    reader.readAsDataURL(file);
  });
}

export default function AiPanel({ patch, checks, addFurniture, close }: {
  patch: (values: Partial<Project>) => void;
  checks: string;
  addFurniture: (item: Furniture) => boolean;
  close: () => void;
}) {
  const [mode, setMode] = useState<Mode>("brief");
  const [text, setText] = useState("");
  const [file, setFile] = useState<Blob>();
  const [image, setImage] = useState("");
  const [draft, setDraft] = useState<FieldValue>();
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState<"suggested" | "manual" | "confirmed" | "advice">("manual");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      request.current?.abort();
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function record() {
    if (recording) {
      if (recorder.current?.state === "recording") recorder.current.stop();
      return;
    }
    setRecording(true);
    setMessage("");
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = mic;
      const device = new MediaRecorder(mic);
      recorder.current = device;
      const chunks: Blob[] = [];
      device.ondataavailable = (event) => chunks.push(event.data);
      device.onstop = () => {
        clearTimeout(timer.current);
        mic.getTracks().forEach((track) => track.stop());
        if (!mounted.current) return;
        setFile(new Blob(chunks, { type: device.mimeType.split(";")[0] }));
        setRecording(false);
        setMessage("Запись готова. Нажмите «Отправить в ИИ».");
      };
      device.start();
      timer.current = setTimeout(() => {
        if (device.state === "recording") device.stop();
      }, 60000);
    } catch {
      stream.current?.getTracks().forEach((track) => track.stop());
      setRecording(false);
      setMessage("Микрофон недоступен. Введите текст или загрузите запись.");
    }
  }

  async function analyze() {
    setBusy(true);
    setMessage("");
    const controller = new AbortController();
    request.current = controller;
    try {
      if (file && (!file.size || file.size > 5 * 1024 * 1024)) throw new Error("Выберите непустой файл до 5 МБ.");
      const media = file && mode !== "assistant" ? await dataUrl(file) : undefined;
      if (!media && mode !== "assistant" && mode !== "brief") throw new Error("Выберите изображение.");
      if (location.protocol === "file:") throw new Error("Для ИИ откройте «Форму» через сервер. Ручной ввод доступен здесь.");
      const body = mode === "assistant" ? { question: text, checks }
        : mode === "brief" ? (media ? { audio: media } : { text }) : { image: media };
      const response = await fetch("/api/ai/" + mode, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (!result) throw new Error("Сервер ИИ недоступен.");
      if (!response.ok) throw new Error(result.error || "Сервер ИИ недоступен.");
      if (!matches(result.data, schemas[mode])) throw new Error("Ответ ИИ не прошёл проверку формата.");
      setDraft(result.data);
      setStatus(result.status);
      setTranscript(result.transcript || "");
      setImage(mode === "plan" ? media || "" : "");
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Не удалось получить ответ.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function confirm() {
    if (!matches(draft, schemas[mode])) {
      setMessage("Проверьте поля. Размеры должны быть положительными, координаты — от 0 до 1, а пустые записи нужно убрать.");
      return;
    }
    if (mode === "brief" || mode === "plan") {
      const data = draft as unknown as { room: Dimensions; budgetRub?: number | null };
      const { widthCm, depthCm, heightCm } = data.room;
      patch({
        ...(widthCm == null ? {} : { w: widthCm }),
        ...(depthCm == null ? {} : { d: depthCm }),
        ...(heightCm == null ? {} : { h: heightCm }),
        ...(data.budgetRub == null ? {} : { budget: data.budgetRub }),
        ...(widthCm == null && depthCm == null && heightCm == null ? {} : { source: "Проверено пользователем" }),
      });
    }
    setStatus("confirmed");
    setMessage("Результат подтверждён.");
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ status, transcript: transcript || null, data: draft }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "forma-" + mode + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const segments = mode === "plan" && draft ? (draft as unknown as { elements: Segment[] }).elements : [];
  const advice = mode === "assistant" && draft ? draft as unknown as { explanation: string; alternatives: string[]; unknowns: string[] } : null;
  return <section className="ai-panel panel" aria-label="ИИ в планировщике">
    <div className="ai-actions"><h2>ИИ в планировщике</h2><button type="button" onClick={close}>Закрыть</button></div>
    <div className="ai-actions" aria-label="Функции ИИ">
      {(Object.keys(modes) as Mode[]).map((key) => <button key={key} type="button" disabled={busy || recording}
        aria-pressed={mode === key} onClick={() => {
          if (mode === key) return;
          setMode(key); setDraft(undefined); setFile(undefined); setImage(""); setText(""); setTranscript(""); setMessage("");
        }}>{modes[key]}</button>)}
    </div>
    {mode === "brief" || mode === "assistant" ? <label>{mode === "brief" ? "Описание комнаты" : "Вопрос о текущем проекте"}
      <textarea value={text} maxLength={12000} onChange={(event) => setText(event.target.value)} />
    </label> : null}
    {mode !== "assistant" && <label key={mode}>{mode === "brief" ? "Загрузить аудиозапись" : "Загрузить изображение"}
      <input type="file" disabled={busy || recording} accept={mode === "brief" ? "audio/webm,audio/ogg,audio/mp4,audio/mpeg,audio/wav" : "image/jpeg,image/png,image/webp"}
        onChange={(event) => setFile(event.target.files?.[0])} />
    </label>}
    {mode === "brief" && file && <p>Выбрана аудиозапись. <button type="button" disabled={busy || recording} onClick={() => setFile(undefined)}>Использовать текст</button></p>}
    <div className="ai-actions">
      {mode === "brief" && <button type="button" disabled={busy} onClick={() => void record()}>{recording ? "Остановить запись" : "Записать с микрофона"}</button>}
      <button className="primary" type="button" disabled={busy || recording} onClick={() => void analyze()}>{busy ? "Обработка…" : "Отправить в ИИ"}</button>
      {mode !== "assistant" && <button type="button" disabled={busy || recording || draft !== undefined} onClick={async () => {
        if (mode === "plan" && file && file.size <= 5 * 1024 * 1024) {
          try { setImage(await dataUrl(file)); } catch { setMessage("Не удалось открыть изображение."); }
        }
        setDraft(empty(schemas[mode])); setStatus("manual");
      }}>Ввести вручную</button>}
    </div>
    {mode === "assistant" && <details><summary>Что проверил планировщик</summary><p className="ai-checks">{checks}</p></details>}
    {message && <p role="status">{message}</p>}
    {transcript && <p>Расшифровка: {transcript}</p>}
    {advice && <div>
      <p>{advice.explanation}</p>
      {advice.alternatives.length > 0 && <><h3>Альтернативы</h3><ul>{advice.alternatives.map((line, index) => <li key={index}>{line}</li>)}</ul></>}
      {advice.unknowns.length > 0 && <><h3>Что нужно уточнить</h3><ul>{advice.unknowns.map((line, index) => <li key={index}>{line}</li>)}</ul></>}
    </div>}
    {draft !== undefined && mode !== "assistant" && <>
      <p>{status === "suggested" ? "Предложение ИИ. Проверьте и исправьте данные. Пустое поле означает, что значение неизвестно."
        : status === "confirmed" ? "Проверено пользователем." : "Заполните известные данные и подтвердите результат."}</p>
      {image && <div className="ai-overlay">
        <img src={image} alt="Загруженный план" />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-label="Разметка стен, дверей и окон">
          {segments.map((segment, index) => <line key={index} x1={segment.start.x} y1={segment.start.y} x2={segment.end.x} y2={segment.end.y}
            stroke={segmentColors[segment.kind]} strokeWidth="4" vectorEffect="non-scaling-stroke"><title>{segmentNames[segment.kind]}</title></line>)}
        </svg>
      </div>}
      <Field schema={schemas[mode]} value={draft} change={(next) => {
        setDraft(next); setMessage(""); if (status === "confirmed") setStatus("manual");
      }} />
      <div className="ai-actions">
        <button type="button" disabled={busy || status === "confirmed"} onClick={confirm}>{mode === "brief" ? "Подтвердить размеры и бюджет" : mode === "plan" ? "Подтвердить разметку и размеры" : "Подтвердить данные"}</button>
        <button type="button" disabled={status !== "confirmed" || busy} onClick={download}>Скачать JSON</button>
        {mode === "furniture" && <button type="button" disabled={status !== "confirmed" || busy} onClick={() => {
          const added = addFurniture(draft as unknown as Furniture);
          setMessage(added ? "Предмет добавлен на план как имеющаяся мебель." : "Для добавления укажите название, три размера и категорию: диван, стол, шкаф, кресло, рабочий стол или стеллаж.");
        }}>Добавить имеющуюся мебель</button>}
      </div>
    </>}
  </section>;
}
import "./ai.css";
