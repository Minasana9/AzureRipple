import { invoke } from "@tauri-apps/api/core";
import { emitTo } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useEffect, useState } from "react";
import { approachMs, cursorFits, distance, trip } from "../lib/exploration";
import type { ExplorationPrefs, Point, Sample, Start } from "../lib/exploration";
import type { PetSummary } from "../lib/appTypes";
import { createPainter } from "../lib/explorationArt";

const sample = (height: number, findEdge: boolean, pinned?: number) =>
  invoke<Sample | null>("sample_desktop", { height, findEdge, pinned });

export function useDesktopExploration(id: string | undefined, height: number, prefs: ExplorationPrefs) {
  const { windowRest, cursorHug, idleSeconds, restSeconds } = prefs;
  const [active, setActive] = useState(false);
  const [look, setLook] = useState(0);
  useEffect(() => {
    if (!id || (!windowRest && !cursorHug) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pet = getCurrentWebviewWindow();
    const delay = cursorHug ? Math.max(15, idleSeconds) * 1000 : Infinity;
    const interval = Math.max(30, restSeconds) * 1000;
    let nextSeat = performance.now() + interval / 5;
    let lastMove = performance.now();
    let resting = false;
    let cursor: Point | undefined;
    let stopped = false;
    let timer: number;
    let pending: Promise<void> | undefined;
    let start: Start | undefined;

    async function finish() {
      if (!pending) return;
      const opening = pending;
      pending = undefined;
      start = undefined;
      clearTimeout(timer);
      setActive(false);
      await opening.then(() => invoke("close_exploration")).catch(console.error);
      nextSeat = performance.now() + interval;
      if (!resting) lastMove = performance.now();
      resting = false;
      if (!stopped) timer = window.setTimeout(check, 500);
    }
    async function check() {
      const s = await sample(height, windowRest && performance.now() >= nextSeat).catch(() => null);
      if (stopped) return;
      const now = performance.now();
      if (!s || !cursor || s.pressed || distance(cursor, s.cursor) > 1) {
        cursor = s?.cursor;
        lastMove = now;
      }
      const idle = now - lastMove;
      if (s && !document.hidden && !s.pressed) {
        const eligible = cursorHug && cursorFits(s, height);
        const approach = eligible && idle >= delay - approachMs;
        if (approach || (windowRest && now >= nextSeat && s.edge)) {
          setLook(0);
          resting = !approach;
          start = { sample: s, idle, delay: cursorHug ? delay : 0, mode: approach ? "cursor" : "edge" };
          pending = invoke<void>("open_exploration");
          void pending.catch(finish);
          timer = window.setTimeout(finish, 8000);
          return;
        }
        if (eligible && idle >= delay / 2) {
          const pos = await pet.outerPosition().catch(() => null);
          if (stopped) return;
          if (pos) setLook(s.cursor[0] + s.area[0] < pos.x + innerWidth * s.scale / 2 ? -1 : 1);
        } else setLook(0);
      } else setLook(0);
      timer = window.setTimeout(check, 400);
    }

    const listeners = [
      pet.listen("explore-ready", () => {
        if (!start || stopped) return;
        clearTimeout(timer);
        timer = window.setTimeout(finish, (start.delay || 0) + 100000);
        void emitTo("exploration", "explore-start", start).catch(finish);
      }),
      pet.listen("explore-visible", () => { if (pending && !stopped) setActive(true); }),
      pet.listen("explore-moved", () => { resting = false; }),
      pet.listen("explore-ended", finish),
    ];
    timer = window.setTimeout(check, 400);
    return () => {
      stopped = true;
      clearTimeout(timer);
      setLook(0);
      void finish();
      for (const sub of listeners) void sub.then(remove => remove());
    };
  }, [id, height, windowRest, cursorHug, idleSeconds, restSeconds]);
  return { active, look };
}

export function useExplorationStage(canvas: HTMLCanvasElement | null, pet: PetSummary | null, height: number) {
  // Unrelated app-state events can replace the PetSummary object mid-trip.
  const id = pet?.id;
  useEffect(() => {
    if (!canvas || !pet) return;
    let disposed = false;
    let timer: number;
    let frame: number;
    let started = false;
    const finish = () => emitTo("pet", "explore-ended");
    const subscription = getCurrentWebviewWindow().listen<Start>("explore-start", async event => {
      if (started || disposed) return;
      started = true;
      const start = event.payload;
      const scale = start.sample.scale;
      const origin = (window as Window & { paradeOrigin?: Point }).paradeOrigin ?? [innerWidth / 2, innerHeight];
      const home: Point = [origin[0], origin[1] - 8 * scale];
      if (!start.delay) start.delay = Infinity;
      const next = trip(start, home, height * scale);
      try {
        const draw = await createPainter(canvas, pet, height);
        if (disposed) return;
        const began = performance.now();
        let previous = began - 100;
        let lastSample = began;
        let s: Sample | null = start.sample;
        let tracking = start.mode === "edge";
        let pinned = tracking ? start.sample.edge?.[0] : undefined;
        async function refresh() {
          s = await sample(height, pinned !== undefined, pinned).catch(() => null);
          if (!disposed && tracking && s && (s.pressed || distance(s.cursor, start.sample.cursor) > 1 || performance.now() - began + start.idle >= start.delay)) {
            tracking = false;
            void emitTo("pet", "explore-moved");
          }
          lastSample = performance.now();
          if (!disposed && s) timer = window.setTimeout(refresh, 35);
        }
        function render(now: number) {
          if (disposed) return;
          if (now - previous >= 15) {
            previous = now;
            const pose = s && now - lastSample < 2000 && next(s, now - began);
            if (!pose) {
              clearTimeout(timer);
              void finish();
              return;
            }
            if (pose.motion === "run" || pose.motion === "fall" || pose.motion === "hug") pinned = undefined;
            draw(pose, now - began, scale);
          }
          frame = requestAnimationFrame(render);
        }
        void refresh();
        render(began);
        await emitTo("pet", "explore-visible");
      } catch {
        if (!disposed) void finish();
      }
    });
    void subscription.then(() => { if (!disposed) void emitTo("pet", "explore-ready"); });
    return () => {
      disposed = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      void subscription.then(remove => remove());
    };
  }, [canvas, id, height]);
}
