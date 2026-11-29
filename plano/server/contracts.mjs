const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items, maxItems = 30) => ({ type: "array", items, maxItems });
const text = { type: "string", minLength: 1, maxLength: 2000 };
const optionalText = { ...text, type: ["string", "null"] };
const measure = { type: ["number", "null"], exclusiveMinimum: 0, maximum: 100000 };
const dimensions = object({ widthCm: measure, depthCm: measure, heightCm: measure });
const furniture = object({
  category: optionalText, name: optionalText, dimensions,
  material: optionalText, features: list(text),
});
const coordinate = { type: "number", minimum: 0, maximum: 1 };
const point = object({ x: coordinate, y: coordinate });
export const schemas = {
  brief: object({
    room: dimensions, furniture: list(furniture),
    budgetRub: { ...measure, maximum: 1000000000000 },
    wishes: list(text), constraints: list(text),
  }),
  furniture,
  plan: object({
    room: dimensions,
    elements: list(object({
      kind: { type: "string", enum: ["wall", "window", "door"] },
      start: point, end: point, lengthCm: measure,
    }), 80),
    notes: list(text),
  }),
  assistant: object({ explanation: text, alternatives: list(text, 8), unknowns: list(text, 8) }),
};

export function matches(value, schema) {
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  if (![schema.type].flat().includes(type)) return false;
  if (type === "null") return true;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (type === "object") {
    return Object.keys(value).length === schema.required.length &&
      schema.required.every((key) => Object.hasOwn(value, key) && matches(value[key], schema.properties[key]));
  }
  if (type === "array") return value.length <= schema.maxItems && value.every((item) => matches(item, schema.items));
  if (type === "string") return value.trim().length >= (schema.minLength ?? 0) && value.length <= (schema.maxLength ?? Infinity);
  return Number.isFinite(value) && value > (schema.exclusiveMinimum ?? -Infinity) &&
    value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity);
}
