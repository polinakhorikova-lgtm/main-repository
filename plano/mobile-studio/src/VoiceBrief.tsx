import { useEffect, useRef, useState } from "react";
import { Mic, Square, Check } from "lucide-react";
import { isVaultProtected } from "./vault";
export function parseBrief(raw: string) {
  const text = raw
    .toLowerCase()
    .replace(/четыре/g, "4")
    .replace(/три(?=\s|$)/g, "3")
    .replace(/дв[ае](?=\s|$)/g, "2")
    .replace(/восемьдесят/g, "80")
    .replace(/тысяч[аиу]?/g, "тыс")
    .replace(/(\d),(\d)/g, "$1.$2");
  const dim = text.match(
    /(\d+(?:\.\d+)?)\s*(см|сантиметр\w*|м(?:етр[а-я]*)?)?\s*(?:на|[хx×])\s*(\d+(?:\.\d+)?)\s*(см|сантиметр[а-я]*|м(?:етр[а-я]*)?)?/,
  );
  const cm = (s: string, u?: string) =>
    Math.round(
      +s * (u?.startsWith("с") ? 1 : u?.startsWith("м") || +s < 20 ? 100 : 1),
    );
  const budget = text.match(
    /бюджет[^\d]{0,16}(\d+(?:[ \u00a0]\d{3})*(?:\.\d+)?)\s*(тыс|к\b)?/,
  );
  const sofa = text.match(
    /диван[^\d,]{0,16}(\d+(?:\.\d+)?)\s*(см|м(?:етр[а-я]*)?)?/,
  );
  return {
    w: dim ? cm(dim[1], dim[2] || dim[4]) : undefined,
    d: dim ? cm(dim[3], dim[4] || dim[2]) : undefined,
    budget: budget
      ? Number(budget[1].replace(/\s/g, "")) * (budget[2] ? 1000 : 1)
      : undefined,
    sofa: sofa ? cm(sofa[1], sofa[2]) : undefined,
  };
}
type Speech = {
  lang: string;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export default function VoiceBrief({
  apply,
}: {
  apply: (
    data: ReturnType<typeof parseBrief>,
    source: string,
    raw: string,
  ) => void;
}) {
  const [text, setText] = useState(""),
    [listening, listen] = useState(false),
    [spoken, setSpoken] = useState(false),
    [notice, setNotice] = useState("");
  const rec = useRef<Speech | null>(null);
  useEffect(
    () => () => {
      if (rec.current) {
        rec.current.onend = null;
        rec.current.onerror = null;
        rec.current.onresult = null;
        rec.current.abort();
      }
    },
    [],
  );
  function start() {
    if (isVaultProtected()) {
      setNotice("Для защищённого проекта используйте текстовый ввод.");
      return;
    }
    if (listening) {
      rec.current?.stop();
      return;
    }
    const browser = window as unknown as Record<string, new () => Speech>;
    const API = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!API) {
      setNotice(
        "Голосовой ввод недоступен в этом браузере. Введите фразу или используйте микрофон клавиатуры.",
      );
      return;
    }
    const r = new API();
    rec.current = r;
    r.lang = "ru-RU";
    r.interimResults = false;
    r.onresult = (e) => {
      setText(
        Array.from(e.results)
          .map((a) => a[0].transcript)
          .join(" "),
      );
      setSpoken(true);
    };
    r.onend = () => listen(false);
    r.onerror = () => {
      listen(false);
      setNotice(
        "Не удалось распознать речь. Проверьте разрешение на микрофон или введите текст.",
      );
    };
    try {
      r.start();
      listen(true);
      setNotice("");
    } catch {
      r.onerror();
    }
  }
  const result = parseBrief(text),
    desc = [
      result.w && result.d ? `Комната ${result.w} × ${result.d} см` : "",
      result.budget ? `Бюджет ${result.budget.toLocaleString("ru")} ₽` : "",
      result.sofa ? `Диван до ${result.sofa} см` : "",
    ].filter(Boolean);
  const valid =
    (!result.w || (result.w >= 50 && result.w <= 2000)) &&
    (!result.d || (result.d >= 50 && result.d <= 2000));
  return (
    <section className="guided-card">
      <h2>
        <Mic />
        Размеры и пожелания голосом
      </h2>
      <p>
        Можно сказать «комната 4 на 3, диван 2 метра, бюджет 80 тысяч». Голос
        обрабатывает служба распознавания вашего браузера.
      </p>
      <label className="field">
        Ваша фраза
        <textarea
          value={text}
          placeholder="Комната 4 на 3, бюджет 80 тысяч"
          onChange={(e) => {
            setText(e.target.value);
            setSpoken(false);
          }}
        />
      </label>
      <div className="actions">
        <button className="outline" onClick={start}>
          {listening ? <Square /> : <Mic />}
          {listening ? "Остановить" : "Надиктовать"}
        </button>
        <button
          className="primary"
          disabled={!desc.length || !valid}
          onClick={() => {
            apply(result, spoken ? "Голос" : "Текст", text);
            setNotice("Данные переданы в проект.");
          }}
        >
          <Check />
          Подтвердить
        </button>
      </div>
      <p aria-live="polite">
        {!valid
          ? "Проверьте размеры. Допустимый диапазон 50–2000 см."
          : desc.join(" · ") ||
            (text
              ? "Не удалось разобрать фразу. Укажите размеры и бюджет цифрами."
              : "")}
      </p>
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
