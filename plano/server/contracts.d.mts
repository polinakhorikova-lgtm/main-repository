export type Schema = {
  type: string | string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  enum?: string[];
  maxItems?: number;
};
export const schemas: Record<"brief" | "furniture" | "plan" | "assistant", Schema>;
export function matches(value: unknown, schema: Schema): boolean;
