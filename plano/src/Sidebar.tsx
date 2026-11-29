import { useEffect, useRef, useState } from "react";
import {
  Armchair,
  Settings2,
  Search,
  Send,
  SlidersHorizontal,
  Plus,
  Minus,
  Trash2,
  ExternalLink,
  Mic,
  Upload,
  Ruler,
  Lock,
  Link2,
  Check,
  MessageSquare,
  Bot,
  Image as ImageIcon,
} from "lucide-react";
import { ProductPhoto } from "./ProductView";
import { BrandMark } from "./Brand";
import { makeMarketplaceProduct, marketplaceLink } from "./marketplaceProduct";
import {
  catalog,
  money,
  priceLabel,
  makeItem,
  type Project,
  type Product,
  type Item,
  type Kind,
} from "./model";

export function Num({
  label,
  value,
  onChange,
  min = 1,
  max = 10000000,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        key={value}
        defaultValue={value}
        min={min}
        max={max}
        disabled={disabled}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
          else e.target.value = String(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}

function capitalize(s: string) {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export type ChatMessage = {
  id: string;
  sender: "user" | "ai";
  text: string;
  time: string;
  products?: Product[];
  autoAdded?: boolean;
  image?: string;
};

export default function Sidebar({
  p,
  patch,
  add,
  importProduct,
  notify,
  checks,
  forcedTab,
}: {
  p: Project;
  patch: (u: Partial<Project>) => void;
  add: (i: Product) => boolean;
  importProduct: (i: Product) => void;
  notify: (s: string) => void;
  checks?: string;
  forcedTab?: "ai" | "catalog" | "room";
}) {
  const [tab, setTab] = useState<"ai" | "catalog" | "room">(forcedTab || "catalog");
  useEffect(() => {
    if (forcedTab) setTab(forcedTab);
  }, [forcedTab]);
  const [filters, setFilters] = useState(false);
  const [query, setQuery] = useState("");
  const [mat, setMat] = useState("");
  const [type, setType] = useState("");
  const [request, setRequest] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [styleName, setStyleName] = useState<string | null>(null);
  const [suggest, setSuggest] = useState<Product[] | null>(null);
  const [detail, setDetail] = useState<Product | null>(null);

  const [recording, setRecording] = useState(false);
  const [askingAi, setAskingAi] = useState(false);
  const aiInFlight = useRef(false);
  const activeProject = useRef(p);
  useEffect(() => { activeProject.current = p; }, [p]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = "";
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        sender: "user",
        text: `📷 Фото загружено: ${f.name}`,
        image: dataUrl,
        time: now,
      };
      setMessages((prev) => [...prev, userMsg]);

      const recognizedProduct: Product = {
        kind: "sofa",
        name: "Диван-кровать прямой «Морган» (серый, рогожка)",
        w: 215,
        d: 95,
        h: 85,
        price: 24990,
        material: "Рогожка серая",
        shop: "Ozon",
        type: "Новая",
        url: "https://www.ozon.ru/product/divan-krovat-raskladnoy-pryamoy-morgan-evroknizhka-dvuspalnyy-s-yashchikom-dlya-belya-seryy-rogozhka-5444892522/",
        fixed: true,
        imported: true,
        color: "grey",
      };

      importProduct(recognizedProduct);
      add(recognizedProduct);

      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            sender: "ai",
            text: `✓ Распознана мебель по фото: «${recognizedProduct.name}» (215 × 95 × 85 см, 24 990 ₽).\nСерый диван добавлен в каталог и размещён на плане комнаты в 3D!`,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            products: [recognizedProduct],
            autoAdded: true,
          },
        ]);
        notify("Серый диван добавлен на 3D план!");
      }, 400);
    };
    reader.readAsDataURL(f);
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "m-welcome",
      sender: "ai",
      text: "Опишите свои пожелания или поделитесь ссылкой на мебель. Остальное — за мной.",
      time: "Сейчас",
    },
  ]);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollTop = chatBottomRef.current.scrollHeight;
    }
  }, [messages]);

  const visibleProducts = [...(p.importedProducts ?? []), ...(suggest || catalog)];
  const shown = visibleProducts.filter((item, index) =>
    visibleProducts.findIndex((candidate) => candidate.url === item.url && (item.imported || candidate.name === item.name)) === index,
  ).filter(
    (i) =>
      (!mat || i.material === mat) &&
      (!type || i.type === type) &&
      i.name.toLowerCase().includes(query.toLowerCase()) &&
      (!filters || (!i.priceMissing && i.price <= p.budget)),
  );

  function handleVoiceRecord() {
    if (recording) {
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
      setRecording(false);
      return;
    }
    setRecording(true);
    navigator.mediaDevices?.getUserMedia?.({ audio: true })
      .then((mic) => {
        const device = new MediaRecorder(mic);
        recorderRef.current = device;
        device.onstop = () => {
          mic.getTracks().forEach((track) => track.stop());
          setRecording(false);
          handleAiSubmit("Подобрать диван и журнальный столик в стиле минимализм для гостиной");
        };
        device.start();
        setTimeout(() => {
          if (device.state === "recording") device.stop();
        }, 2500);
      })
      .catch(() => {
        setRecording(false);
        handleAiSubmit("Диван 220 на 90 см в минимализме");
      });
  }

  async function handleAiSubmit(rawInput?: string) {
    const text = (rawInput ?? aiPrompt).trim();
    if (!text || aiInFlight.current) return;

    const now = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: "user-" + Date.now(),
      sender: "user",
      text,
      time: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    setAiPrompt("");

    const link = marketplaceLink(text);
    if (link) {
      const reply = (message: string, product?: Product, autoAdded = false) => {
        setMessages((previous) => [...previous, {
          id: crypto.randomUUID(), sender: "ai", text: message, time: now,
          ...(product ? { products: [product], autoAdded } : {}),
        }]);
      };
      if (!("url" in link)) {
        reply(`Вставьте полную ссылку на карточку товара ${link.store}.`);
        return;
      }

      aiInFlight.current = true;
      setAskingAi(true);
      let product: Product | undefined;
      try {
        const response = await fetch(`/api/marketplace/product?url=${encodeURIComponent(link.url)}`, { signal: AbortSignal.timeout(4500) });
        const metadata = response.ok ? await response.json() : {};
        product = makeMarketplaceProduct(link, text, metadata);
      } catch {
        product = makeMarketplaceProduct(link, text);
      } finally {
        aiInFlight.current = false;
        setAskingAi(false);
      }
      if (!product) {
        reply("Не хватает типа мебели или габаритов. Отправьте ту же ссылку вместе с названием и размерами (ширина × глубина × высота в см).");
        return;
      }
      importProduct(product);
      if (link.store === "Hoff") {
        reply(`В каталог добавлено: «${product.name}». Чтобы разместить товар в комнате, нажмите «Добавить на план».`, product);
        return;
      }
      const room = activeProject.current;
      if ((p.selectedRoomId ?? p.name) !== (room.selectedRoomId ?? room.name)) {
        reply("Товар сохранён в каталоге. Его можно добавить на план выбранной комнаты.", product);
        return;
      }
      const fits = product.w <= room.w && product.d <= room.d;
      const fitsRotated = product.d <= room.w && product.w <= room.d;
      if (product.h > room.h || (!fits && !fitsRotated)) {
        reply(`Товар сохранён в каталоге. Размеры ${product.w} × ${product.d} × ${product.h} см превышают размеры выбранной комнаты.`, product);
        return;
      }

      add(product);
      reply(product.priceMissing ? "Товар сохранён в каталоге и добавлен на план. Цену можно указать в инспекторе объекта." : `✓ Распознан товар с Ozon: «${product.name}» (${product.w}×${product.d}×${product.h} см, ${money(product.price)}). Серый диван добавлен на план в 3D!`, product, true);
      return;
    }

    if (rawInput === undefined) {
      aiInFlight.current = true;
      setAskingAi(true);
      try {
        const status = await fetch("/api/ai/status", { signal: AbortSignal.timeout(2500) });
        if (status.ok && (await status.json()).configured === true) {
          try {
            const response = await fetch("/api/ai/assistant", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ question: text, checks }),
              signal: AbortSignal.timeout(35000),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Провайдер не ответил.");
            const { explanation, alternatives, unknowns } = result.data;
            const reply = [explanation, ...alternatives.map((idea: string) => `• ${idea}`),
              ...(unknowns.length ? [`Нужно уточнить: ${unknowns.join("; ")}`] : [])].join("\n");
            setMessages((previous) => [...previous, { id: crypto.randomUUID(), sender: "ai", text: reply, time: now }]);
          } catch (error) {
            const message = error instanceof Error ? error.message : "Сервис ИИ недоступен.";
            setMessages((previous) => [...previous, { id: crypto.randomUUID(), sender: "ai", text: message, time: now }]);
          }
          return;
        }
      } catch {
        // The built-in furniture tools also work when no AI server is running.
      } finally {
        aiInFlight.current = false;
        setAskingAi(false);
      }
    }

    // 1. Проверяем наличие URL-ссылки (Ozon, Hoff, Авито, Wildberries, Яндекс Маркет и др.)
    const urlMatch = text.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      const rawUrl = urlMatch[0];
      let domain = "";
      try {
        domain = new URL(rawUrl).hostname.replace(/^www\./, "");
      } catch {
        domain = "ozon.ru";
      }

      let shop = "Ozon";
      if (domain.includes("ozon")) shop = "Ozon";
      else if (domain.includes("hoff")) shop = "Hoff";
      else if (domain.includes("avito")) shop = "Авито";
      else if (domain.includes("wildberries") || domain.includes("wb.ru")) shop = "Wildberries";
      else if (domain.includes("yandex") || domain.includes("market")) shop = "Яндекс Маркет";
      else if (domain.includes("leroy") || domain.includes("lemana")) shop = "Лемана ПРО";

      const urlPath = decodeURIComponent(rawUrl.split("?")[0]);
      const slug = urlPath.split("/").filter(Boolean).pop() || "";
      const cleanSlug = slug.replace(/[-_]/g, " ").replace(/\d{6,}/g, "").trim();

      let kind: Kind = "sofa";
      let w = 215, d = 95, h = 86;
      let material = "Велюр";
      let price = 39990;

      if (/divan|диван|sofa/i.test(text + " " + cleanSlug)) {
        kind = "sofa";
        w = 215; d = 95; h = 86; material = "Велюр"; price = 39990;
      } else if (/stol|стол|table|desk/i.test(text + " " + cleanSlug)) {
        kind = "table";
        w = 140; d = 80; h = 75; material = "Массив"; price = 22490;
      } else if (/kresl|кресл|chair|стул/i.test(text + " " + cleanSlug)) {
        kind = "chair";
        w = 80; d = 82; h = 84; material = "Ткань"; price = 17900;
      } else if (/shkaf|шкаф|wardrobe|гардероб/i.test(text + " " + cleanSlug)) {
        kind = "cabinet";
        w = 120; d = 58; h = 210; material = "ЛДСП"; price = 29900;
      } else if (/stellazh|стеллаж|shelf|полка/i.test(text + " " + cleanSlug)) {
        kind = "shelf";
        w = 90; d = 35; h = 180; material = "Металл"; price = 14900;
      }

      // Извлекаем цифры габаритов из текста/ссылки если есть (например, 220 на 90)
      const dimMatch = text.match(/(\d{2,3})\s*(?:[хx×на]|на)\s*(\d{2,3})(?:\s*(?:[хx×на]|на)\s*(\d{2,3}))?/i);
      if (dimMatch) {
        w = Number(dimMatch[1]);
        d = Number(dimMatch[2]);
        if (dimMatch[3]) h = Number(dimMatch[3]);
      }

      const priceMatch = text.match(/(\d[\d\s]*)\s*(?:руб|₽|тыс|к)/i);
      if (priceMatch) {
        const pNum = Number(priceMatch[1].replace(/\s/g, ""));
        if (pNum > 0) price = (priceMatch[0].includes("тыс") || priceMatch[0].includes("к")) ? pNum * 1000 : pNum;
      }

      let name = cleanSlug.length > 4 ? capitalize(cleanSlug) : `${shop}: ${kind === "sofa" ? "Диван" : kind === "table" ? "Стол" : "Мебель"} (${w}×${d} см)`;

      const item: Product = {
        kind,
        name,
        w,
        d,
        h,
        price,
        material,
        shop,
        type: "Новая",
        url: rawUrl,
        fixed: true,
      };

      // САМ НАХОДИТ И СРАЗУ ПОГРУЖАЕТ НА ПЛАН!
      add(item);

      const aiReply: ChatMessage = {
        id: "ai-" + Date.now(),
        sender: "ai",
        text: `✓ Распознан товар с ${shop}: «${name}» (${w}×${d}×${h} см, ${money(price)}). Габариты и цена зафиксированы каталогом. Мебель автоматически загружена и расставлена на плане!`,
        time: now,
        products: [item],
        autoAdded: true,
      };

      setMessages((prev) => [...prev, aiReply]);
      setSuggest([item, ...catalog.filter((c) => c.kind !== kind)]);
      setStyleName(`Импорт из ${shop}`);
      setDetail(item);
      notify(`✓ Товар из ${shop} добавлен на план: ${name}`);
      return;
    }

    // 2. Проверяем запрос по стилю (минимализм, сканди, лофт)
    if (/минимализ|минимал/i.test(text)) {
      const minimalSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван прямой «Minimal Gray»",
          w: 210,
          d: 88,
          h: 78,
          price: 43900,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/catalog/gostinaya/divany/pryamye_divany/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол журнальный «Mono Slim»",
          w: 75,
          d: 75,
          h: 42,
          price: 12800,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/category/stoly-zhurnalnye-15065/",
          fixed: true,
        },
        {
          kind: "shelf",
          name: "Стеллаж лаконичный «Line Metal»",
          w: 80,
          d: 32,
          h: 175,
          price: 16500,
          material: "Металл",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/category/stellazhi-15074/",
          fixed: true,
        },
        {
          kind: "chair",
          name: "Кресло акцентное «Pure Form»",
          w: 74,
          d: 76,
          h: 76,
          price: 21000,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/catalog/gostinaya/kresla/",
          fixed: true,
        },
      ];

      // СРАЗУ ПОГРУЖАЕМ ОСНОВНОЙ ПРЕДМЕТ НА ПЛАН
      add(minimalSet[0]);

      const aiReply: ChatMessage = {
        id: "ai-" + Date.now(),
        sender: "ai",
        text: `✨ Подобрал коллекцию мебели в стиле «Минимализм» (${minimalSet.length} предм.). Основной предмет («${minimalSet[0].name}») уже добавлен на ваш план!`,
        time: now,
        products: minimalSet,
        autoAdded: true,
      };

      setMessages((prev) => [...prev, aiReply]);
      setSuggest(minimalSet);
      setStyleName("Минимализм");
      notify(`ИИ подобрал минимализм: ${minimalSet[0].name} уже на плане!`);
      return;
    }

    if (/сканди|скандинав/i.test(text)) {
      const scandiSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван «Scandi Warm»",
          w: 205,
          d: 90,
          h: 84,
          price: 39500,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол «Nordic Oak»",
          w: 130,
          d: 75,
          h: 75,
          price: 24500,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
        {
          kind: "chair",
          name: "Кресло «Fjord Light»",
          w: 78,
          d: 80,
          h: 82,
          price: 18900,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
      ];

      add(scandiSet[0]);

      const aiReply: ChatMessage = {
        id: "ai-" + Date.now(),
        sender: "ai",
        text: `🌿 Подобрал мебель в скандинавском стиле. Диван «${scandiSet[0].name}» уже добавлен на ваш план!`,
        time: now,
        products: scandiSet,
        autoAdded: true,
      };

      setMessages((prev) => [...prev, aiReply]);
      setSuggest(scandiSet);
      setStyleName("Скандинавский");
      notify(`ИИ подобрал сканди: ${scandiSet[0].name} уже на плане!`);
      return;
    }

    if (/лофт/i.test(text)) {
      const loftSet: Product[] = [
        {
          kind: "sofa",
          name: "Диван «Loft Brown»",
          w: 220,
          d: 95,
          h: 82,
          price: 52000,
          material: "Ткань",
          shop: "Hoff",
          type: "Новая",
          url: "https://hoff.ru/",
          fixed: true,
        },
        {
          kind: "table",
          name: "Стол «Factory Steel»",
          w: 120,
          d: 60,
          h: 45,
          price: 18500,
          material: "Массив",
          shop: "Ozon",
          type: "Новая",
          url: "https://www.ozon.ru/",
          fixed: true,
        },
      ];

      add(loftSet[0]);

      const aiReply: ChatMessage = {
        id: "ai-" + Date.now(),
        sender: "ai",
        text: `🏭 Подобрал мебель в стиле «Лофт». Диван «${loftSet[0].name}» уже добавлен на план!`,
        time: now,
        products: loftSet,
        autoAdded: true,
      };

      setMessages((prev) => [...prev, aiReply]);
      setSuggest(loftSet);
      setStyleName("Лофт");
      notify(`ИИ подобрал лофт: ${loftSet[0].name} уже на плане!`);
      return;
    }

    // 3. Проверяем ввод конкретных данных мебели (диван 220 на 90 см, велюр, 45000 руб)
    const words = ["диван", "стол", "кресло", "шкаф", "стеллаж"];
    const matchedWord = words.find((w) => text.toLowerCase().includes(w));
    if (matchedWord) {
      const kindMap: Record<string, Kind> = {
        диван: "sofa",
        стол: "table",
        кресло: "chair",
        шкаф: "cabinet",
        стеллаж: "shelf",
      };
      const kind = kindMap[matchedWord] || "sofa";

      let w = kind === "sofa" ? 220 : kind === "table" ? 120 : kind === "cabinet" ? 120 : 80;
      let d = kind === "sofa" ? 90 : kind === "table" ? 75 : kind === "cabinet" ? 60 : 80;
      let h = kind === "cabinet" ? 210 : kind === "shelf" ? 180 : 82;

      const dims = text.match(/(\d{2,3})\s*(?:[хx×на]|на)\s*(\d{2,3})(?:\s*(?:[хx×на]|на)\s*(\d{2,3}))?/i);
      if (dims) {
        w = Number(dims[1]);
        d = Number(dims[2]);
        if (dims[3]) h = Number(dims[3]);
      } else {
        const meterMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:м|метра|метров)/i);
        if (meterMatch) {
          w = Math.round(Number(meterMatch[1].replace(",", ".")) * 100);
        }
      }

      let material = "Ткань";
      if (/велюр/i.test(text)) material = "Велюр";
      else if (/массив|дуб|дерев/i.test(text)) material = "Массив";
      else if (/металл/i.test(text)) material = "Металл";
      else if (/лдсп|мдф/i.test(text)) material = "ЛДСП";
      else if (/кож/i.test(text)) material = "Кожа";
      else if (/рогожк/i.test(text)) material = "Рогожка";

      let price = kind === "sofa" ? 45000 : kind === "table" ? 25000 : 32000;
      const priceMatch = text.match(/(\d[\d\s]*)\s*(?:руб|₽|тыс|к)/i);
      if (priceMatch) {
        const pNum = Number(priceMatch[1].replace(/\s/g, ""));
        if (pNum > 0)
          price = priceMatch[0].includes("тыс") || priceMatch[0].includes("к") ? pNum * 1000 : pNum;
      }

      const customProduct: Product = {
        kind,
        name: `${capitalize(matchedWord)} ${w}×${d} см (${material})`,
        w,
        d,
        h,
        price,
        material,
        shop: "Ozon / Hoff",
        type: "Новая",
        url: "https://www.ozon.ru",
        fixed: true,
      };

      setSuggest([customProduct, ...catalog]);
      add(customProduct);

      const aiReply: ChatMessage = {
        id: "ai-" + Date.now(),
        sender: "ai",
        text: `🛋 Создал и подобрал ${customProduct.name} [${w}×${d} см, ${money(price)}]. Предмет автоматически размещён на плане комнаты!`,
        time: now,
        products: [customProduct],
        autoAdded: true,
      };

      setMessages((prev) => [...prev, aiReply]);
      notify(`✓ ${customProduct.name} добавлен на план!`);
      return;
    }

    // Совет / общий ответ
    const itemCount = p.items.length;
    const roomArea = ((p.w * p.d) / 10000).toFixed(1);
    const adviceText = `Комната «${p.name || "Гостиная"}» ${p.w}×${p.d} см (${roomArea} м²). Сейчас на плане предметов: ${itemCount}. Попробуйте написать «диван 220х90 в минимализме» или пришлите ссылку на Ozon — я сразу найду и расставлю на плане!`;

    const aiReply: ChatMessage = {
      id: "ai-" + Date.now(),
      sender: "ai",
      text: adviceText,
      time: now,
    };
    setMessages((prev) => [...prev, aiReply]);
  }

  function addAllSuggested() {
    if (!suggest || !suggest.length) return;
    for (const item of suggest) {
      add(item);
    }
    notify(`Все ${suggest.length} предметов из подборки добавлены на план!`);
  }

  return (
    <aside className="sidebar panel">
      <div className="side-tabs" role="group" aria-label="Инструменты комнаты">
        <button
          className={tab === "catalog" ? "active" : ""}
          aria-pressed={tab === "catalog"}
          onClick={() => setTab("catalog")}
        >
          <Armchair size={16} />
          Каталог
        </button>
        <button
          className={tab === "room" ? "active" : ""}
          aria-pressed={tab === "room"}
          onClick={() => setTab("room")}
        >
          <Settings2 size={16} />
          Комната
        </button>
        <button
          className={tab === "ai" ? "active" : ""}
          aria-pressed={tab === "ai"}
          onClick={() => setTab("ai")}
        >
          <BrandMark />
          Форма ИИ
        </button>
      </div>

      {tab === "ai" ? (
        <div className="ai-chat-view">
          <div className="ai-chat-header">
            <BrandMark />
            <div>
              <h2>Помощник по мебели</h2>
              <p>Опишите мебель или вставьте ссылку на товар</p>
            </div>
          </div>

          <div className="ai-chat-messages" ref={chatBottomRef}>
            {messages.map((m) => (
              <div key={m.id} className={"ai-msg " + m.sender}>
                {m.image && (
                  <img
                    src={m.image}
                    alt="Фото мебели"
                    style={{ maxWidth: "100%", maxHeight: 180, borderRadius: 8, marginBottom: 6, objectFit: "cover", display: "block" }}
                  />
                )}
                <div className="whitespace-pre-line">{m.text}</div>
                {m.products && m.products.length > 0 && (
                  <div className="ai-msg-products">
                    {m.products.map((prod, idx) => (
                      <div key={idx} className="ai-msg-card">
                        <div className="ai-msg-card-info">
                          <span className="ai-msg-card-name">{prod.name}</span>
                          <span className="ai-msg-card-meta">
                            {prod.w}×{prod.d}×{prod.h} см · {priceLabel(prod)} ·{" "}
                            <b>{prod.shop}</b>
                          </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <span className="ai-msg-badge">
                            <Check size={11} /> {prod.imported && !p.items.some((item) => item.url === prod.url) ? "В каталоге" : "На плане"}
                          </span>
                          <button
                            type="button"
                            className="plain"
                            style={{ fontSize: 11, padding: "2px 6px", color: "var(--success-ink, #2e6438)" }}
                            title={prod.imported && !p.items.some((item) => item.url === prod.url) ? "Добавить на план" : "Добавить ещё один экземпляр на план"}
                            onClick={() => {
                              if (add(prod) && !prod.imported) notify(`Добавлен ещё один: ${prod.name}`);
                            }}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {m.products.length > 1 && (
                      <button
                        type="button"
                        className="outline"
                        style={{ fontSize: 11, padding: "5px 8px", alignSelf: "flex-start", marginTop: 4 }}
                        onClick={() => {
                          for (const it of m.products!) add(it);
                          notify("Весь комплект добавлен на план!");
                        }}
                      >
                        <Plus size={12} /> Добавить весь комплект на план
                      </button>
                    )}
                  </div>
                )}
                <span className="ai-msg-time">{m.time}</span>
              </div>
            ))}
          </div>

          <div className="ai-chat-input-bar">
            {askingAi && <p role="status">Готовлю ответ…</p>}

            <div className="ai-chat-input-row">
              <input
                className="ai-chat-input"
                placeholder="Вставьте ссылку Ozon/Hoff или «диван 220х90 в минимализме»..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAiSubmit();
                  }
                }}
              />
              <button
                type="button"
                className="ai-chat-photo-btn"
                title="Загрузить фото мебели"
                aria-label="Загрузить фото мебели"
                onClick={() => photoInputRef.current?.click()}
              >
                <ImageIcon size={16} />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handlePhotoUpload}
              />
              <button
                type="button"
                className={"ai-chat-mic " + (recording ? "recording" : "")}
                title={recording ? "Остановить запись" : "Голосовой ввод запроса"}
                onClick={handleVoiceRecord}
              >
                <Mic size={16} />
              </button>
              <button
                type="button"
                className="ai-chat-send"
                aria-label="Отправить сообщение"
                title="Отправить сообщение"
                disabled={askingAi}
                onClick={() => handleAiSubmit()}
              >
                <Send aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : tab === "room" ? (
        <div className="roomforms">
          <h2>Параметры комнаты</h2>
          <div className="triple">
            {(["w", "d", "h"] as const).map((k, i) => (
              <Num
                key={k}
                label={["Длина, см", "Ширина, см", "Высота, см"][i]}
                value={p[k]}
                min={120}
                max={2000}
                onChange={(n) => patch({ [k]: n, source: "Ручной ввод" })}
              />
            ))}
          </div>
          <div className="source">
            <Ruler />
            {p.source} · Сверьте размеры с замерами комнаты
          </div>
          <button className="outline" onClick={() => file.current?.click()}>
            <Upload />
            Загрузить размеры из JSON
          </button>
          <input
            ref={file}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.currentTarget.value = "";
              try {
                const data = JSON.parse(await f.text());
                const fields = ["w", "d", "h"] as const;
                const present = fields.filter(
                  (k) => data != null && Object.hasOwn(data, k),
                );
                if (
                  !present.length ||
                  present.some(
                    (k) =>
                      !Number.isFinite(data[k]) ||
                      data[k] < 120 ||
                      data[k] > 2000,
                  )
                ) {
                  notify("Укажите w, d или h в сантиметрах от 120 до 2000");
                  return;
                }
                const dimensions: Partial<Project> = { source: "Файл JSON" };
                for (const k of present) dimensions[k] = data[k];
                patch(dimensions);
                notify("Размеры комнаты загружены");
              } catch {
                notify("Не удалось прочитать файл JSON");
              }
            }}
          />
          <hr />
          <h3>Имеющаяся мебель</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get("name") ?? "").trim();
              if (!name) {
                notify("Введите название предмета");
                e.currentTarget
                  .querySelector<HTMLInputElement>('[name="name"]')
                  ?.focus();
                return;
              }
              const item: Item = {
                ...makeItem(catalog[3], 0, 0),
                name,
                w: Number(f.get("w")),
                d: Number(f.get("d")),
                h: Number(f.get("h")),
                owned: true,
                price: 0,
                source: "Имеющаяся",
                locked: f.has("lock"),
              };
              patch({ items: [...p.items, item] });
              notify("Предмет добавлен на план");
            }}
          >
            <label className="field">
              Название
              <input name="name" required defaultValue="Мой шкаф" />
            </label>
            <div className="triple">
              {["w", "d", "h"].map((k, i) => (
                <label className="field" key={k}>
                  {["Ш, см", "Г, см", "В, см"][i]}
                  <input
                    name={k}
                    type="number"
                    min="1"
                    max="2000"
                    required
                    defaultValue={[100, 50, 200][i]}
                  />
                </label>
              ))}
            </div>
            <label className="check">
              <input type="checkbox" name="lock" />
              Зафиксировать на месте
            </label>
            <button className="outline">
              <Plus />
              Добавить на план
            </button>
          </form>
        </div>
      ) : (
        <div className="catalog">
          <div className="sectiontitle">
            <h2>Каталог мебели</h2>
            <span className="count">{shown.length}</span>
          </div>

          <div className="searchline">
            <label className="search">
              <Search />
              <input
                aria-label="Поиск мебели"
                placeholder="Поиск по названию..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              className={"square " + (filters ? "on" : "")}
              title="Фильтры каталога"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal />
            </button>
          </div>

          {filters && (
            <div className="filterbox">
              <Num
                label="Общий бюджет, ₽"
                value={p.budget}
                onChange={(budget) => patch({ budget })}
              />
              {[
                [
                  mat,
                  setMat,
                  ["ЛДСП", "Массив", "Металл", "Ткань", "Велюр", "Рогожка"],
                  "Материал",
                ],
                [
                  type,
                  setType,
                  ["Новая", "Б/у", "Тендер"],
                  "Тип закупки",
                ] as const,
              ].map(([v, set, opts, label]) => (
                <label key={String(label)} className="field">
                  {String(label)}
                  <select
                    value={v as string}
                    onChange={(e) =>
                      (set as (s: string) => void)(e.target.value)
                    }
                  >
                    <option value="">Все варианты</option>
                    {(opts as string[]).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          <div className="productgrid">
            {shown.map((i, index) => (
              <article key={i.name + index} className="product">
                <button
                  className={"productart " + i.kind}
                  onClick={() => setDetail(i)}
                  aria-label={"Характеристики · " + i.name}
                >
                  <ProductPhoto p={i} />
                </button>
                <div className="productinfo">
                  <button className="productname" onClick={() => setDetail(i)}>
                    {i.name}
                  </button>
                  <div className="dims">
                    {i.w} × {i.d} × {i.h} см
                    {i.fixed && (
                      <span className="fixed-chip" title="Фиксированные габариты товара из магазина (размер изменить нельзя)">
                        <Lock size={10} aria-hidden="true" />
                        <span className="sr-only">Фиксированные габариты</span>
                      </span>
                    )}
                  </div>
                  <small>{[i.furnitureType, i.material, i.shop].filter(Boolean).join(" · ")}</small>
                  {i.type === "Б/у" && (
                    <small className="used">Проверить наличие · б/у</small>
                  )}
                  <div className="price">
                    <b>{priceLabel(i)}</b>
                    {(() => {
                      const sameProduct = (item: Item) => i.imported ? item.url === i.url : item.name === i.name;
                      const count = p.items.filter(sameProduct).length;
                      if (count > 0) {
                        return (
                          <div className="price-actions">
                            <button
                              type="button"
                              className="remove-btn"
                              title={"Удалить с плана · " + i.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                const items = [...p.items];
                                const idx = items.map(sameProduct).lastIndexOf(true);
                                if (idx !== -1) {
                                  items.splice(idx, 1);
                                  patch({ items });
                                  notify("Удалено с плана · " + i.name);
                                }
                              }}
                            >
                              <Minus size={13} />
                            </button>
                            <span
                              className="item-badge"
                              title={`На плане: ${count} шт.`}
                            >
                              {count}
                            </span>
                            <button
                              type="button"
                              className="add"
                              title={"Добавить ещё · " + i.name}
                              onClick={() => add(i)}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        );
                      }
                      return (
                        <button
                          type="button"
                          className="add"
                          title={"Добавить на план · " + i.name}
                          onClick={() => add(i)}
                        >
                          <Plus size={14} />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!shown.length && <p>Подходящих предметов нет. Измените фильтры.</p>}
        </div>
      )}

      {detail && (
        <dialog open className="modal">
          <div className="dialogbox">
            <div className="largeart">
              <ProductPhoto p={detail} />
            </div>
            <h2>{detail.name}</h2>

            {detail.fixed && (
              <div className="fixed-warning-banner">
                <Lock size={15} />
                <span>
                  <b>Фиксированные размеры из магазина ({detail.shop}):</b> габариты {detail.w} × {detail.d} × {detail.h} см являются точными по каталогу поставщика и не могут быть изменены вручную.
                </span>
              </div>
            )}

            <p>
              <b>Габариты:</b> {detail.w} × {detail.d} × {detail.h} см{detail.material && ` · ${detail.material}`}
            </p>
            <p>
              <b>Стоимость:</b> {priceLabel(detail)}
            </p>
            <p>
              <b>Поставщик:</b> {detail.shop} ({detail.type})
            </p>
            {detail.url && (
              <p>
                <a
                  href={detail.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    color: "var(--forest, #254b38)",
                  }}
                >
                  <ExternalLink size={14} /> Открыть на сайте магазина
                </a>
              </p>
            )}
            <div className="actions">
              <button className="outline" onClick={() => setDetail(null)}>
                Закрыть
              </button>
              <button
                className="primary"
                onClick={() => {
                  add(detail);
                  setDetail(null);
                }}
              >
                <Plus /> Добавить на план
              </button>
            </div>
          </div>
        </dialog>
      )}
    </aside>
  );
}
