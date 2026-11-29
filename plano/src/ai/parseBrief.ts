type Field = "room" | "sofa" | "budget";
type Ambiguity = { field: Field; reason: "unit_inferred" | "multiple_values" | "invalid_value" | "qualifier"; evidence: string };

export function parseBrief(raw: string) {
  const text = raw.toLowerCase()
    .replace(/(?<![а-яё])(?:четыре|три|два|две|восемьдесят)(?![а-яё])/gu,
      (word) => ({ четыре: "4", три: "3", два: "2", две: "2", восемьдесят: "80" } as Record<string, string>)[word] ?? word)
    .replace(/(?<=\d),(?=\d)/g, ".");
  const ambiguities: Ambiguity[] = [];
  const unit = "(см|сантиметр[а-я]*|м(?:етр[а-я]*)?)";
  const number = "(?<![\\d.])(-?\\d+(?:\\.\\d+)?)";
  const roomPattern = new RegExp(number + "\\s*" + unit + "?\\s*(?:на|[хx×])\\s*" + number + "\\s*" + unit + "?(?![а-яё\\d]|\\.\\d)", "gu");
  const sofaPattern = new RegExp("диван(?:а)?\\s+(?:(до|около|примерно|не более|от)\\s+)?" + number + "\\s*" + unit + "?(?![а-яё\\d]|\\.\\d)", "gu");
  const budgetPattern = /бюджет\s*[:=]?\s*(?:(до|около|примерно|не более|от)\s+)?(-?\d+(?:[ \u00a0\u202f]\d{3})*(?:\.\d+)?)\s*(тыс(?:яч[а-я]*)?|к(?![а-яё])|₽|руб[а-я]*)?(?![а-яё\d]|\.\d)/gu;
  function single(field: Field, candidates: RegExpMatchArray[]) {
    if (candidates.length > 1) ambiguities.push({ field, reason: "multiple_values", evidence: candidates.map((match) => match[0]).join(" | ") });
    return candidates.length === 1 ? candidates[0] : undefined;
  }
  function positive(field: Field, value: number, evidence: string) {
    if (Number.isFinite(value) && value > 0) return value;
    ambiguities.push({ field, reason: "invalid_value", evidence });
    return null;
  }
  function cm(value: string, suffix?: string) {
    const numeric = Number(value);
    return numeric * (suffix ? (suffix.startsWith("с") ? 1 : 100) : (numeric < 20 ? 100 : 1));
  }
  // A dimension pair next to “диван” is not a room candidate.
  const pairs = [...text.matchAll(roomPattern)].filter((match) => !/диван(?:а)?\s+(?:(?:до|около|примерно|не более|от)\s+)?$/u.test(text.slice(0, match.index)));
  const room = single("room", pairs);
  const sofa = single("sofa", [...text.matchAll(sofaPattern)]);
  const budget = single("budget", [...text.matchAll(budgetPattern)]);
  if (room && !room[2] && !room[4]) ambiguities.push({ field: "room", reason: "unit_inferred", evidence: room[0] });
  if (sofa && !sofa[3]) ambiguities.push({ field: "sofa", reason: "unit_inferred", evidence: sofa[0] });
  if (budget && !budget[3]) ambiguities.push({ field: "budget", reason: "unit_inferred", evidence: budget[0] });
  if (sofa?.[1]) ambiguities.push({ field: "sofa", reason: "qualifier", evidence: sofa[0] });
  if (budget?.[1]) ambiguities.push({ field: "budget", reason: "qualifier", evidence: budget[0] });
  return {
    raw,
    roomWidthCm: room ? positive("room", cm(room[1], room[2] || room[4]), room[0]) : null,
    roomDepthCm: room ? positive("room", cm(room[3], room[4] || room[2]), room[0]) : null,
    sofaWidthCm: sofa ? positive("sofa", cm(sofa[2], sofa[3]), sofa[0]) : null,
    budgetRub: budget ? positive("budget", Number(budget[2].replace(/\s/g, "")) *
      (budget[3]?.startsWith("тыс") || budget[3] === "к" ? 1000 : 1), budget[0]) : null,
    ambiguities,
  };
}
