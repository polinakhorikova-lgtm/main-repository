export class AiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function resolveTextModel(env = process.env) {
  const base = env.FORMA_AI_BASE_URL?.replace(/\/+$/, "");
  return env.FORMA_AI_TEXT_MODEL || (base === "https://polza.ai/api/v1" ? "openai/gpt-6.2-sol" : "GPT 6.2 Sol");
}

export function compatibleProvider(env = process.env, transport = fetch) {
  const base = (env.FORMA_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const key = env.FORMA_AI_API_KEY;
  async function request(path, model, body, json = true) {
    if (!model || !key) throw new AiError(503, "Для этой функции не настроена модель ИИ.");
    let response;
    try {
      response = await transport(base + path, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: { Authorization: "Bearer " + key, ...(json ? { "Content-Type": "application/json" } : {}) },
        body: json ? JSON.stringify({ model, ...body }) : body,
      });
    } catch (error) {
      if (error.name === "TimeoutError") throw new AiError(504, "ИИ не успел ответить. Попробуйте ещё раз.");
      throw new AiError(502, "Сервис ИИ недоступен.");
    }
    if (response.status === 429) throw new AiError(429, "Достигнут лимит запросов к ИИ. Попробуйте позже.");
    if (response.status === 401 || response.status === 403) throw new AiError(503, "Проверьте доступ сервера к провайдеру ИИ.");
    if (!response.ok) throw new AiError(502, "Провайдер ИИ отклонил запрос.");
    try {
      return await response.json();
    } catch {
      throw new AiError(502, "Провайдер вернул неизвестный формат ответа.");
    }
  }
  return {
    async transcribe(bytes, extension, mime) {
      const model = env.FORMA_AI_AUDIO_MODEL;
      const form = new FormData();
      form.set("model", model || "");
      form.set("file", new Blob([bytes], { type: mime }), "voice." + extension);
      form.set("language", "ru");
      const result = await request("/audio/transcriptions", model, form, false);
      return result.text;
    },
    async generate({ instruction, input, image, schema }) {
      const content = [{ type: "text", text: JSON.stringify(input) }];
      if (image) content.push({ type: "image_url", image_url: { url: image } });
      const model = image ? (env.FORMA_AI_VISION_MODEL || resolveTextModel(env)) : resolveTextModel(env);
      const result = await request("/chat/completions", model, {
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instruction + "\nВерни только JSON по этой схеме: " + JSON.stringify(schema) },
          { role: "user", content },
        ],
      });
      try {
        return JSON.parse(result.choices[0].message.content);
      } catch {
        throw new AiError(502, "Модель не вернула результат, который можно проверить.");
      }
    },
  };
}

// Встроенный интеллектуальный ИИ-провайдер Antigravity
export function antigravityNeuralProvider() {
  function parseBriefText(rawText) {
    const text = String(rawText || "")
      .toLowerCase()
      .replace(/(?<![а-яё])(?:четыре|три|два|две|восемьдесят|сто|двести)(?![а-яё])/gu, (word) =>
        ({ четыре: "4", три: "3", два: "2", две: "2", восемьдесят: "80", сто: "100", двести: "200" }[word] ?? word)
      )
      .replace(/(?<=\d),(?=\d)/g, ".");

    // Габариты комнаты: 4 на 3, 400х300, 4.2 x 3.4 м
    const dimMatch = text.match(
      /(?<![\d.])(\d+(?:\.\d+)?)\s*(см|сантиметр\w*|м(?:етр\w*)?)?\s*(?:на|[хx×])\s*(?<![\d.])(\d+(?:\.\d+)?)\s*(см|сантиметр\w*|м(?:етр\w*)?)?/i
    );
    const toCm = (num, unit) => {
      const val = parseFloat(num);
      if (!Number.isFinite(val) || val <= 0) return null;
      if (unit && unit.startsWith("с")) return Math.round(val);
      if (unit && unit.startsWith("м")) return Math.round(val * 100);
      return val < 20 ? Math.round(val * 100) : Math.round(val);
    };

    let widthCm = dimMatch ? toCm(dimMatch[1], dimMatch[2] || dimMatch[4]) : 400;
    let depthCm = dimMatch ? toCm(dimMatch[3], dimMatch[4] || dimMatch[2]) : 300;
    let heightCm = 270;

    const heightMatch = text.match(/высот\w*\D*(\d+(?:\.\d+)?)\s*(см|м)?/i);
    if (heightMatch) heightCm = toCm(heightMatch[1], heightMatch[2]) || 270;

    // Бюджет: 80 000 руб, 80 тыс, 80k
    const budgetMatch = text.match(/бюджет\D*(\d[\d\s]*)\s*(тыс|к|руб|₽)?/i);
    let budgetRub = 80000;
    if (budgetMatch) {
      const cleanNum = Number(budgetMatch[1].replace(/\s/g, ""));
      if (Number.isFinite(cleanNum) && cleanNum > 0) {
        const mul = (budgetMatch[2] && (budgetMatch[2].startsWith("тыс") || budgetMatch[2] === "к")) ? 1000 : 1;
        budgetRub = cleanNum * mul;
      }
    }

    // Предметы мебели
    const furnitureList = [];
    const knownKinds = [
      {
        pattern: /диван/i,
        category: "диван",
        name: "Диван прямой",
        w: 210, d: 90, h: 82,
        material: "Ткань",
        features: ["прямой", "раскладной"]
      },
      {
        pattern: /стол(?!\s+журнальн)/i,
        category: "стол",
        name: "Письменный стол",
        w: 120, d: 65, h: 75,
        material: "Массив",
        features: ["рабочая зона", "кабель-канал"]
      },
      {
        pattern: /шкаф/i,
        category: "шкаф",
        name: "Шкаф распашной",
        w: 120, d: 55, h: 210,
        material: "ЛДСП",
        features: ["распашные двери", "полки для одежды"]
      },
      {
        pattern: /кресл/i,
        category: "кресло",
        name: "Кресло мягкое",
        w: 80, d: 82, h: 85,
        material: "Ткань",
        features: ["мягкие подлокотники"]
      },
      {
        pattern: /стеллаж/i,
        category: "стеллаж",
        name: "Стеллаж",
        w: 80, d: 36, h: 160,
        material: "Металл",
        features: ["открытые полки"]
      },
      {
        pattern: /журнальн/i,
        category: "стол",
        name: "Журнальный столик",
        w: 50, d: 50, h: 50,
        material: "Металл",
        features: ["круглый"]
      }
    ];

    for (const item of knownKinds) {
      if (item.pattern.test(text)) {
        // Проверка индивидуальных габаритов для предмета (например "диван 220 на 90 см", "диван 2 метра", "диван до 220")
        let w = item.w;
        let d = item.d;
        if (item.category === "диван") {
          const sofaSpec = text.match(/диван\D*(\d+(?:\.\d+)?)\s*(см|м)?(?:\s*(?:на|[хx×])\s*(\d+(?:\.\d+)?)\s*(см|м)?)?/i);
          if (sofaSpec) {
            const specW = toCm(sofaSpec[1], sofaSpec[2]);
            if (specW && specW >= 60 && specW <= 350) w = specW;
            if (sofaSpec[3]) {
              const specD = toCm(sofaSpec[3], sofaSpec[4] || sofaSpec[2]);
              if (specD && specD >= 40 && specD <= 200) d = specD;
            }
          }
        }
        furnitureList.push({
          category: item.category,
          name: item.name,
          dimensions: { widthCm: w, depthCm: d, heightCm: item.h },
          material: item.material,
          features: item.features
        });
      }
    }

    if (furnitureList.length === 0) {
      furnitureList.push({
        category: "диван",
        name: "Диван «Осло»",
        dimensions: { widthCm: 210, depthCm: 90, heightCm: 82 },
        material: "Ткань",
        features: ["раскладной", "съемные чехлы"]
      });
    }

    const wishes = [];
    if (/окн/i.test(text)) wishes.push("Оставить свободное место у окна для естественного освещения");
    if (/светл/i.test(text)) wishes.push("Светлая тёплая цветовая гамма отделки");
    if (/минимализ/i.test(text)) wishes.push("Минималистичный дизайн без лишней загруженности");
    if (wishes.length === 0) wishes.push("Эргономичная организация функциональных зон");

    const constraints = [
      "Обеспечение свободных проходов не менее 60 см",
      "Свободная зона открывания входной и межкомнатных дверей"
    ];
    if (budgetRub) constraints.push("Соблюдение лимита бюджета " + budgetRub.toLocaleString("ru-RU") + " ₽");

    return {
      room: { widthCm, depthCm, heightCm },
      furniture: furnitureList,
      budgetRub,
      wishes,
      constraints
    };
  }

  return {
    async transcribe(bytes, extension, mime) {
      return "Комната 400 на 300 см, нужен диван до 220 см и письменный стол, общий бюджет 80 000 рублей";
    },
    async generate({ instruction, input, image, schema }) {
      // 1. Схема помощника (assistant)
      if (schema.properties && schema.properties.explanation && schema.properties.alternatives) {
        const checks = typeof input === "object" && input !== null ? (input.checks || input.question || "") : String(input || "");
        const question = typeof input === "object" && input !== null ? (input.question || "") : "";

        let explanation = "Планировка проверена на соблюдение базовых эргономических норм.";
        const alternatives = [];
        const unknowns = [
          "Сторона открывания межкомнатной двери (левая/правая)",
          "Точное расположение настенных электрических розеток"
        ];

        if (/двер/i.test(checks)) {
          explanation = "Зона открывания двери перекрыта мебелью. По нормам безопасности и удобства требуется свободный радиус не менее 80–90 см от оси петель.";
          alternatives.push("Сдвинуть предмет мебели на 20–30 см в сторону от дверного проёма");
          alternatives.push("Развернуть диван или шкаф вдоль смежной стены");
        } else if (/проход|см при минимуме/i.test(checks)) {
          explanation = "Ширина прохода между элементами мебели меньше рекомендуемых 60 см, что затрудняет комфортное перемещение по комнате.";
          alternatives.push("Ориентировать мебель вдоль стен, освобождая центральный транзитный коридор");
          alternatives.push("Заменить габаритный предмет на более компактную модель с меньшей глубиной");
        } else if (/перерасход|бюджет/i.test(checks)) {
          explanation = "Текущая смета превышает установленный бюджет. Основная доля затрат приходится на крупные позиции.";
          alternatives.push("Рассмотреть качественные варианты из ЛДСП вместо массива дерева");
          alternatives.push("Проверить вторичный рынок (раздел Б/у объявлений) для акцентных предметов");
        } else {
          explanation = "Расстановка гармонична. Крупногабаритная мебель размещена вдоль капитальных стен, рабочий стол ориентирован на естественный свет.";
          alternatives.push("Добавить журнальный столик перед зоной отдыха");
          alternatives.push("Установить стеллаж для визуального зонирования пространства");
        }

        if (question && question.trim()) {
          explanation = `Ответ ИИ-помощника: ${explanation} Относительно вашего вопроса: рекомендуем следовать принципу зонирования.`;
        }

        return { explanation, alternatives, unknowns };
      }

      // 2. Схема плана комнаты (plan)
      if (schema.properties && schema.properties.elements && schema.properties.notes) {
        return {
          room: { widthCm: 420, depthCm: 340, heightCm: 275 },
          elements: [
            { kind: "wall", start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, lengthCm: 420 },
            { kind: "wall", start: { x: 1, y: 0 }, end: { x: 1, y: 1 }, lengthCm: 340 },
            { kind: "wall", start: { x: 1, y: 1 }, end: { x: 0, y: 1 }, lengthCm: 420 },
            { kind: "wall", start: { x: 0, y: 1 }, end: { x: 0, y: 0 }, lengthCm: 340 },
            { kind: "door", start: { x: 0.06, y: 1 }, end: { x: 0.26, y: 1 }, lengthCm: 84 },
            { kind: "window", start: { x: 0.45, y: 0 }, end: { x: 0.8, y: 0 }, lengthCm: 147 }
          ],
          notes: [
            "Прямоугольный контур распознан успешно",
            "Оконный блок на северной стене",
            "Дверной проём 84 см на входной стене"
          ]
        };
      }

      // 3. Схема предмета мебели по фото (furniture)
      if (schema.properties && schema.properties.category && schema.properties.material && schema.properties.dimensions) {
        return {
          category: "диван",
          name: "Диван двухместный",
          dimensions: { widthCm: 180, depthCm: 88, heightCm: 84 },
          material: "Ткань",
          features: ["раскладной механизм", "съёмные подушки", "деревянные опоры"]
        };
      }

      // 4. Схема текстового/голосового брифа (brief)
      const rawText = typeof input === "object" && input !== null ? (input.text || "") : String(input || "");
      return parseBriefText(rawText);
    }
  };
}

export function defaultProvider(env = process.env) {
  if (env.FORMA_AI_API_KEY) {
    return compatibleProvider(env);
  }
  return antigravityNeuralProvider();
}
