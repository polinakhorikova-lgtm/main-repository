import { catalog, productKey, type Product } from "./model";
import families from "./variants.json";
const colors = [
  ["Молочный", "#e9dfca"],
  ["Песочный", "#ba9670"],
  ["Оливковый", "#828558"],
  ["Терракота", "#b46f54"],
  ["Синий", "#53728b"],
  ["Графит", "#4c4d4a"],
];
export default function Finishes({
  product,
  change,
}: {
  product: Product;
  change: (u: Partial<Product>) => void;
}) {
  const original =
    Object.values(families)
      .flat()
      .find((v) => v.sku === product.sku) ||
    catalog.find((i) => productKey(i) === productKey(product));
  return (
    <fieldset className="finishes">
      <legend>
        Цвет в проекте · {product.colorName || product.finish || "Исходный"}
      </legend>
      <div>
        <button
          aria-label="Исходный цвет"
          aria-pressed={!product.colorName}
          onClick={() =>
            change({ color: original?.color, colorName: undefined })
          }
          className="natural-swatch"
        />
        {colors.map(([name, hex]) => (
          <button
            key={hex}
            style={{ background: hex }}
            title={name}
            aria-label={name}
            aria-pressed={product.color === hex}
            onClick={() => change({ color: hex, colorName: name })}
          />
        ))}
      </div>
      <small>
        Палитра для примерки. Доступные обивки и отделки уточняйте у продавца.
      </small>
    </fieldset>
  );
}
