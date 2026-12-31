import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Minus, Plus, Scan } from "lucide-react";

const fill = 3 / 1.6;
const zones = [
  ["全景", "All", .5, 1],
  ["卧室", "Bedroom", .15, 2.7],
  ["客厅", "Lounge", .55, fill],
  ["阳台", "Balcony", .88, 2.4],
] as const;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(n, max));
}

// Coordinates are fractions of the full painting, independent of window size.
function frame(x: number, y: number, zoom: number) {
  const width = 1 / zoom;
  const height = Math.min(1, fill / zoom);
  return { x: clamp(x, 0, 1 - width), y: clamp(y, 0, 1 - height), zoom, width, height };
}

function zone(index: number) {
  const [, , center, zoom] = zones[index];
  return frame(center - .5 / zoom, .5 - fill / (2 * zoom), zoom);
}

function magnify(view: ReturnType<typeof frame>, scale: number, x = .5, y = .5) {
  const zoom = clamp(view.zoom * scale, 1, 4);
  return frame(view.x + x * (view.width - 1 / zoom),
    view.y + y * (view.height - Math.min(1, fill / zoom)), zoom);
}

export function HousePanorama({ zh, focus, children, status }: {
  zh: boolean; focus: number; children: ReactNode; status: ReactNode;
}) {
  const [view, setView] = useState(() => zone(focus));
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{id: number; x: number; y: number; view: typeof view}>();
  useEffect(() => setView(zone(focus)), [focus]);
  useEffect(() => {
    const element = viewport.current!;
    function wheel(event: WheelEvent) {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      if (!event.deltaY) return;
      const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 24);
      setView(v => magnify(v, Math.exp(-clamp(delta, -150, 150) * .002),
        (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height));
    }
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);

  return <div className="panorama">
    <div className="panorama-frame" ref={viewport} style={{aspectRatio: 3 / Math.min(view.zoom, fill)}}
      role="region" aria-label={zh ? "小屋全景，拖动平移，滚轮缩放" : "Panorama, drag to pan, scroll to zoom"}
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === "+" || e.key === "=") setView(v => magnify(v, 1.25));
        else if (e.key === "-") setView(v => magnify(v, .8));
        else if (e.key === "Home") setView(zone(0));
        else if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) {
          const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
          const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
          setView(v => frame(v.x + dx * v.width / 6, v.y + dy * v.height / 6, v.zoom));
        } else return;
        e.preventDefault();
      }}
      onFocus={e => {
        const target = e.target;
        if (target === e.currentTarget || !target.matches(":focus-visible")) return;
        const x = parseFloat(target.style.left) / 100;
        const y = parseFloat(target.style.top) / 100;
        if (Number.isFinite(x + y)) setView(v =>
          x < v.x || x > v.x + v.width || y < v.y || y > v.y + v.height
            ? frame(x - v.width / 2, y - v.height / 2, v.zoom) : v);
      }}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest("button")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, view };
      }}
      onLostPointerCapture={() => { drag.current = undefined; }}
      onPointerMove={e => {
        const start = drag.current;
        if (!start || start.id !== e.pointerId) return;
        const v = start.view;
        setView(frame(v.x + (start.x - e.clientX) * v.width / e.currentTarget.clientWidth,
          v.y + (start.y - e.clientY) * v.height / e.currentTarget.clientHeight, v.zoom));
      }}>
      <div className="panorama-world" style={{
        width: view.zoom * 100 + "%", left: -view.x / view.width * 100 + "%",
        top: -view.y / view.height * 100 + "%",
        "--center": (view.x + view.width / 2) * 100 + "%",
        "--bottom": (1 - view.y - view.height + view.height * .03) * 100 + "%",
        "--visible": view.width * 100 + "%",
      } as CSSProperties}>{children}</div>
      <div className="house-status" role="status">{status}</div>
    </div>
    <div className="panorama-bar">
      {zones.map(([cn,en], i) => <button type="button" key={en} aria-pressed={view.zoom === zone(i).zoom && view.x === zone(i).x && view.y === zone(i).y} onClick={() => setView(zone(i))}>
        {i === 0 && <Scan size={15} />}{zh ? cn : en}
      </button>)}
      <button type="button" disabled={view.zoom <= 1} aria-label={zh ? "缩小" : "Zoom out"}
        onClick={() => setView(v => magnify(v, .8))}><Minus size={15}/></button>
      <output aria-label={zh ? "缩放比例" : "Zoom"}>{Math.round(view.zoom * 100)}%</output>
      <button type="button" disabled={view.zoom >= 4} aria-label={zh ? "放大" : "Zoom in"}
        onClick={() => setView(v => magnify(v, 1.25))}><Plus size={15}/></button>
    </div>
  </div>;
}
