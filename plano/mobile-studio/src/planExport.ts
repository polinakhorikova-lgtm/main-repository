import type { Project } from "./model";
const NS = "http://www.w3.org/2000/svg";
export function planImage(p: Project, name: string) {
  const original = document.querySelector<SVGSVGElement>("svg.floorplan");
  if (!original) throw new Error("Откройте план комнаты");
  const copy = original.cloneNode(true) as SVGSVGElement;
  copy.removeAttribute("class");
  copy.removeAttribute("style");
  copy.setAttribute("xmlns", NS);
  const bounds = original.viewBox.baseVal;
  const outer = document.createElementNS(NS, "svg");
  outer.setAttribute("xmlns", NS);
  const width = Math.max(520, bounds.width),
    height = bounds.height + 80 + 24 * p.items.length;
  outer.setAttribute("viewBox", `0 0 ${width} ${height}`);
  outer.setAttribute("width", String(width));
  outer.setAttribute("height", String(height));
  function label(x: number, y: number, str: string, sz: number) {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", String(x));
    t.setAttribute("y", String(y));
    t.setAttribute("font-family", "Arial, sans-serif");
    t.setAttribute("font-size", String(sz));
    t.textContent = str;
    outer.append(t);
  }
  label(14, 25, name + " · " + p.w + " × " + p.d + " см", 18);
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(bounds.height));
  copy.setAttribute("y", "35");
  outer.append(copy);
  p.items.forEach((i, j) =>
    label(
      14,
      bounds.height + 67 + 24 * j,
      j + 1 + ". " + i.name + " · " + i.w + " × " + i.d + " см",
      13,
    ),
  );
  return new XMLSerializer().serializeToString(outer);
}
export function downloadPlan(p: Project, name: string) {
  const u = URL.createObjectURL(
    new Blob([planImage(p, name)], { type: "image/svg+xml;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name + " — план.svg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
