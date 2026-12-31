import { emitTo } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { useAppState, useSelectedPet } from "./hooks/useAppStore";
import { petWindowScaleFromSize } from "./lib/petWindowUi";
import {
  approach, cell, crossing, interval, makeParadeFrames, paradePose, paradeTeam, salute,
} from "./lib/petParade";

export function ParadeWindow() {
  const state = useAppState();
  const leader = useSelectedPet();
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state || !leader || !stage.current) return;
    const root = stage.current;
    let cancelled = false;
    let frameId = 0;
    const finish = () => emitTo("pet", "parade-ended");

    async function run() {
      const team = paradeTeam(state!.pets, leader!);
      if (team.length !== 9) return finish();
      const atlases = await Promise.all(team.map(makeParadeFrames));
      if (cancelled) return;
      const size = Math.min(cell * petWindowScaleFromSize(state!.petWindowSize), innerWidth / 8);
      const position = (window as Window & { paradeOrigin?: number[] }).paradeOrigin;
      const origin = position?.map(pixel => pixel / devicePixelRatio) ?? [innerWidth / 2, innerHeight];
      const runners = atlases.map(atlas => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = cell;
        canvas.style.cssText = "position:absolute;left:0;top:0;width:" + size + "px;height:" + size + "px";
        root.append(canvas);
        return { atlas, canvas, ctx: canvas.getContext("2d")!, frame: -1 };
      });
      await emitTo("pet", "parade-ready");
      if (cancelled) return;
      const start = performance.now();
      const duration = approach + salute + crossing + interval * (team.length - 1);
      function draw(now: number) {
        const time = Math.max(0, now - start);
        runners.forEach((runner, i) => {
          const pose = paradePose(time, i, innerWidth, innerHeight, size, origin);
          runner.canvas.hidden = !pose;
          if (!pose) return;
          if (runner.frame !== pose.frame) {
            runner.ctx.clearRect(0, 0, cell, cell);
            runner.ctx.drawImage(runner.atlas, cell * pose.frame, 0, cell, cell, 0, 0, cell, cell);
            runner.frame = pose.frame;
          }
          runner.canvas.style.transform = `translate3d(${pose.x - size / 2}px,${pose.y - size}px,0)`;
        });
        if (time < duration) frameId = requestAnimationFrame(draw);
        else void finish();
      }
      frameId = requestAnimationFrame(draw);
    }
    void run().catch(error => {
      console.error(error);
      if (!cancelled) void finish();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      root.replaceChildren();
    };
  }, [state, leader]);
  return <div ref={stage} aria-hidden="true" />;
}
