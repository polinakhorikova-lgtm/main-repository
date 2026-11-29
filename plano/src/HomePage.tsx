import { useEffect, useState, type ReactNode } from "react";
import { Armchair, Box, Layers3, Plus } from "lucide-react";
import "./showroom.css";
import Brand from "./Brand";
import Plan from "./Plan";
import { catalog, makeItem, minimumRoomSide, roomSize, size, type Item, type Project } from "./model";

function homepageDemo(): Project {
  return {
    w: 570,
    d: 490,
    h: 275,
    budget: 80000,
    source: "Ручной ввод",
    tender: false,
    purpose: "",
    person: "",
    article: "",
    pins: [],
    items: [
      { ...makeItem(catalog[1], 137, 175), name: "Ковёр", w: 289, d: 228, h: 2, demoShape: "rug" },
      { ...makeItem(catalog[0], 93, 306), angle: 180 },
      { ...makeItem(catalog[0], 443, 138), name: "Двухместный диван", w: 167, d: 79, h: 72, angle: 90 },
      { ...makeItem(catalog[1], 231, 233), w: 113, d: 67, h: 41 },
      { ...makeItem(catalog[2], 98, 124), angle: 270 },
      { ...makeItem(catalog[3], 55, 241), name: "Приставной столик", w: 46, d: 43, h: 48, demoShape: "nightstand" },
      { ...makeItem(catalog[4], 352, 36), name: "Телевизор", w: 147, d: 37, h: 102, demoShape: "tv" },
      { ...makeItem(catalog[1], 28, 50), name: "Растение у окна", w: 42, d: 42, h: 119, demoShape: "plant" },
      { ...makeItem(catalog[1], 490, 66), name: "Растение в углу", w: 44, d: 44, h: 129, demoShape: "plant" },
      { ...makeItem(catalog[1], 343, 376), name: "Растение у дивана", w: 39, d: 39, h: 88, demoShape: "plant" },
    ],
  };
}

function keepInRoom(item: Item, { w, d }: Project): Item {
  const bounds = size(item);
  return {
    ...item,
    x: Math.max(0, Math.min(item.x, w - bounds.w)),
    y: Math.max(0, Math.min(item.y, d - bounds.d)),
  };
}

export default function HomePage({ themeToggle }: { themeToggle: ReactNode }) {
  const [sample, setSample] = useState(homepageDemo);
  const [selected, select] = useState("");
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastFrame = 0;
    let position = window.scrollY;
    let target = position;
    let velocity = 0;
    let swipe: {
      x: number;
      y: number;
      start: number;
      lastY: number;
      lastTime: number;
      speed: number;
      direction?: "vertical" | "horizontal";
    } | null = null;

    function scrollLimit() {
      const root = document.scrollingElement;
      return root ? Math.max(0, root.scrollHeight - root.clientHeight) : 0;
    }

    function glide(time: number) {
      const elapsed = Math.max(0, Math.min(50, time - lastFrame));
      lastFrame = time;
      const distance = target - position;
      if (Math.abs(distance) < 0.7 && Math.abs(velocity) < 0.03) {
        window.scrollTo({ top: target, behavior: "instant" });
        frame = 0;
        return;
      }
      // A critically damped spring starts and settles without a sudden jump.
      const spring = 0.014;
      const decay = Math.exp(-elapsed * spring);
      const impulse = velocity - spring * distance;
      position = target + (-distance + elapsed * impulse) * decay;
      velocity = (velocity - elapsed * spring * impulse) * decay;
      window.scrollTo({ top: position, behavior: "instant" });
      frame = requestAnimationFrame(glide);
    }

    function stopGlide() {
      cancelAnimationFrame(frame);
      frame = 0;
      velocity = 0;
    }

    function glideTo(next: number) {
      target = Math.max(0, Math.min(scrollLimit(), next));
      if (frame || Math.abs(target - window.scrollY) < 0.7) return;
      position = window.scrollY;
      velocity = 0;
      lastFrame = performance.now();
      frame = requestAnimationFrame(glide);
    }

    function onWheel(event: WheelEvent) {
      if (motion.matches || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!scrollLimit()) return;
      event.preventDefault();
      glideTo((frame ? target : window.scrollY) + event.deltaY * unit);
    }

    function startSwipe(event: TouchEvent) {
      swipe = null;
      if (motion.matches || event.touches.length !== 1 ||
        (event.target instanceof Element && event.target.closest("a, button, .plan-piece, .plan-dimension"))) return;
      stopGlide();
      const touch = event.touches[0];
      swipe = { x: touch.clientX, y: touch.clientY, start: window.scrollY, lastY: touch.clientY, lastTime: performance.now(), speed: 0 };
    }

    function moveSwipe(event: TouchEvent) {
      if (!swipe || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dy = swipe.y - touch.clientY;
      const dx = touch.clientX - swipe.x;
      if (!swipe.direction && Math.hypot(dx, dy) >= 8) {
        swipe.direction = Math.abs(dy) > Math.abs(dx) ? "vertical" : "horizontal";
      }
      if (swipe.direction !== "vertical") return;
      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      swipe.speed = (swipe.lastY - touch.clientY) / Math.max(8, now - swipe.lastTime);
      swipe.lastY = touch.clientY;
      swipe.lastTime = now;
      glideTo(swipe.start + dy);
    }

    function finishSwipe(event: TouchEvent) {
      if (event.type === "touchend" && swipe?.direction === "vertical" && performance.now() - swipe.lastTime < 95) {
        glideTo(target + Math.max(-210, Math.min(210, swipe.speed * 110)));
      }
      swipe = null;
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", startSwipe, { passive: true });
    window.addEventListener("touchmove", moveSwipe, { passive: false });
    window.addEventListener("touchend", finishSwipe, { passive: true });
    window.addEventListener("touchcancel", finishSwipe, { passive: true });
    window.addEventListener("pointerdown", stopGlide);
    window.addEventListener("keydown", stopGlide);
    window.addEventListener("hashchange", stopGlide);
    motion.addEventListener("change", stopGlide);
    return () => {
      stopGlide();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", startSwipe);
      window.removeEventListener("touchmove", moveSwipe);
      window.removeEventListener("touchend", finishSwipe);
      window.removeEventListener("touchcancel", finishSwipe);
      window.removeEventListener("pointerdown", stopGlide);
      window.removeEventListener("keydown", stopGlide);
      window.removeEventListener("hashchange", stopGlide);
      motion.removeEventListener("change", stopGlide);
    };
  }, []);

  const patch = (update: Partial<Project>) => setSample((previous) => {
    const next = { ...previous, ...update };
    next.w = Math.max(minimumRoomSide(previous, "w"), roomSize(next.w));
    next.d = Math.max(minimumRoomSide(previous, "d"), roomSize(next.d));
    return { ...next, items: next.items.map((item) => keepInRoom(item, next)) };
  });
  const change = (id: string, update: Partial<Item>) => setSample((previous) => ({
    ...previous,
    items: previous.items.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, ...update };
      const bounds = size(next);
      return bounds.w > previous.w || bounds.d > previous.d ? item : keepInRoom(next, previous);
    }),
  }));

  return (
    <div className="sf sf-home-page">
      <div className="sf-wrap sf-home">
        <div className="sf-head">
          <Brand onClick={() => window.scrollTo(0, 0)} />
          <div className="sf-home-actions">
            <a className="sf-room" href="#planner">
              <Plus />
              Создать комнату
            </a>
            {themeToggle}
          </div>
        </div>
        <main className="sf-home-main">
          <Plan p={sample} preview patch={patch} selected={selected} select={select}
            change={change} problems={{}} comment={false} setComment={() => {}} addPin={() => {}} />
        </main>
      </div>
      <section className="sf-home-about" id="about" aria-labelledby="home-about-title">
        <div className="sf-home-about-copy">
          <h1 id="home-about-title">Планировка<br /> комнаты</h1>
          <p>Создай свою 3D-комнату, расставь мебель в удобном для тебя месте. Выгрузи смету и найди мебель подходящего размера.</p>
          <ul className="sf-home-about-features">
            <li><Box aria-hidden="true" /> 3D-визуализация</li>
            <li><Armchair aria-hidden="true" /> Подбор мебели</li>
            <li><Layers3 aria-hidden="true" /> Выгрузка сметы</li>
          </ul>
          <a className="sf-room sf-home-about-action" href="#planner"><Plus aria-hidden="true" /> Создать комнату</a>
        </div>
        <span className="sf-home-chalk-tag" aria-hidden="true">#хоум</span>
      </section>
    </div>
  );
}
