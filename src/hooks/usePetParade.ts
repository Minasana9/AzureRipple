import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { emitTo } from "@tauri-apps/api/event";
import { useEffect, useRef, useState } from "react";
import { paradeInterval } from "../lib/petParade";

export function requestParade() {
  return emitTo("pet", "parade-request");
}

export function usePetParade(leader: string | undefined, enabled: boolean, available: boolean) {
  const [playing, setPlaying] = useState(false);
  const hasLeader = Boolean(leader);
  const canPlay = useRef(available);
  const cancel = useRef<() => void>(() => {});
  useEffect(() => {
    canPlay.current = available;
    if (!available) cancel.current();
  }, [available]);

  useEffect(() => {
    if (!hasLeader) return;
    let disposed = false;
    let busy = false;
    let inRoom = true;
    let timeout: number;
    let pending: Promise<void> | undefined;
    function stop() {
      if (!busy) return;
      busy = false;
      window.clearTimeout(timeout);
      inRoom = true;
      setPlaying(false);
      void emitTo("settings", "house-parade", false).catch(() => {});
      void pending?.then(() => invoke("close_pet_parade")).catch(console.error);
    }
    cancel.current = stop;
    function start() {
      if (disposed || busy || !canPlay.current || document.hidden) return;
      busy = true;
      timeout = window.setTimeout(stop, 24000);
      pending = invoke<void>("prepare_pet_parade");
      void pending.catch(stop);
    }
    const pet = getCurrentWebviewWindow();
    const subscriptions = [
      pet.listen("parade-request", start),
      pet.listen("house-status-request", () => {
        void emitTo("settings", "house-parade", !inRoom).catch(() => {});
      }),
      pet.listen("parade-ready", () => {
        if (!busy || disposed) return;
        inRoom = false;
        setPlaying(true);
        void emitTo("settings", "house-parade", true).catch(() => {});
      }),
      pet.listen("parade-ended", stop),
    ];
    const timer = enabled ? window.setInterval(() => {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) start();
    }, paradeInterval) : undefined;
    return () => {
      disposed = true;
      window.clearInterval(timer);
      stop();
      for (const sub of subscriptions) void sub.then(unlisten => unlisten());
    };
  }, [hasLeader, enabled]);

  useEffect(() => { cancel.current(); }, [leader]);
  return playing;
}
