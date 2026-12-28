import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { MotionState } from "../lib/petAnimation";
import {
  nativeMoveJitterThreshold,
  pointerMoveJitterThreshold,
} from "../lib/petWindowUi";

const DRAG_LAND_THRESHOLD_PX = 200;
const WIN_DRAG_START_THRESHOLD_PX = 4;
const WIN_DRAG_SETTLE_MS = 320;
const WIN_NATIVE_MOVE_THRESHOLD_PX = 2;
const WIN_DIRECTION_FLIP_THRESHOLD_PX = 8;

export type MotionHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
};

export type UseMotionStateResult = {
  state: MotionState;
  handlers: MotionHandlers;
  notifyActivity: () => void;
  lastActivityAtMs: number;
};

const isWindows = /windows/i.test(navigator.userAgent);

export function useMotionState(opts?: { onDragLand?: () => void }): UseMotionStateResult {
  const [state, setState] = useState<MotionState>({ kind: "anchored" });
  const [lastActivityAtMs, setLastActivityAtMs] = useState(() => Date.now());
  const stateRef = useRef<MotionState>({ kind: "anchored" });
  const dragPointerRef = useRef<{ lastClientX: number } | null>(null);
  const nativeDragRef = useRef<{ lastX: number | null; flipAccumX: number }>({
    lastX: null,
    flipAccumX: 0,
  });
  // Windows: wait for a tiny 4px movement before handing off to native DWM startDragging()
  // so normal clicks still fire onClick/onDoubleClick while dragging runs at native 120/144Hz.
  const winPendingDragRef = useRef<{
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const winSettleTimerRef = useRef<number | null>(null);
  const dragDistanceRef = useRef(0);
  const onDragLandRef = useRef(opts?.onDragLand);

  useEffect(() => {
    onDragLandRef.current = opts?.onDragLand;
  }, [opts?.onDragLand]);

  const setMotionState = useCallback((next: MotionState) => {
    const prev = stateRef.current;
    if (
      prev.kind === next.kind &&
      (prev.kind !== "dragging" ||
        (next.kind === "dragging" && prev.direction === next.direction))
    ) {
      return;
    }
    stateRef.current = next;
    setState(next);
  }, []);

  const notifyActivity = useCallback(() => {
    setLastActivityAtMs(Date.now());
  }, []);

  const clearWinSettleTimer = useCallback(() => {
    if (winSettleTimerRef.current !== null) {
      window.clearTimeout(winSettleTimerRef.current);
      winSettleTimerRef.current = null;
    }
  }, []);

  const finishDrag = useCallback(() => {
    clearWinSettleTimer();
    const total = dragDistanceRef.current;
    dragDistanceRef.current = 0;
    dragPointerRef.current = null;
    nativeDragRef.current = { lastX: null, flipAccumX: 0 };
    winPendingDragRef.current = null;
    setMotionState({ kind: "anchored" });
    if (total >= DRAG_LAND_THRESHOLD_PX) {
      onDragLandRef.current?.();
    }
  }, [clearWinSettleTimer, setMotionState]);

  // ── macOS: native startDragging + tauri://move listener ──
  const onPointerDownMac = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      dragPointerRef.current = { lastClientX: event.clientX };
      nativeDragRef.current = { lastX: null, flipAccumX: 0 };
      dragDistanceRef.current = 0;
      notifyActivity();
      void getCurrentWebviewWindow().startDragging();
    },
    [notifyActivity],
  );

  // ── Windows: native OS drag after 4px threshold (zero IPC lag) ──
  const onPointerDownWin = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      clearWinSettleTimer();
      winPendingDragRef.current = {
        startX: event.screenX,
        startY: event.screenY,
        active: false,
      };
      nativeDragRef.current = { lastX: null, flipAccumX: 0 };
      dragDistanceRef.current = 0;
      notifyActivity();
    },
    [clearWinSettleTimer, notifyActivity],
  );

  const onPointerDown = isWindows ? onPointerDownWin : onPointerDownMac;

  // ── Pointer move / end handling ──
  useEffect(() => {
    if (!isWindows) {
      const handlePointerMove = (event: PointerEvent) => {
        const pointer = dragPointerRef.current;
        if (!pointer) return;
        const delta = event.clientX - pointer.lastClientX;
        pointer.lastClientX = event.clientX;
        if (Math.abs(delta) < pointerMoveJitterThreshold) return;
        dragDistanceRef.current += Math.abs(delta);
        setMotionState({ kind: "dragging", direction: delta > 0 ? "right" : "left" });
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", finishDrag);
      window.addEventListener("pointercancel", finishDrag);
      window.addEventListener("blur", finishDrag);
      return () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", finishDrag);
        window.removeEventListener("pointercancel", finishDrag);
        window.removeEventListener("blur", finishDrag);
      };
    }

    const handleWinPointerMove = (event: PointerEvent) => {
      const pending = winPendingDragRef.current;
      if (!pending) return;
      if ((event.buttons & 1) === 0) {
        if (pending.active) {
          finishDrag();
        } else {
          winPendingDragRef.current = null;
        }
        return;
      }
      if (pending.active) return;
      const dx = event.screenX - pending.startX;
      const dy = event.screenY - pending.startY;
      if (Math.hypot(dx, dy) >= WIN_DRAG_START_THRESHOLD_PX) {
        pending.active = true;
        setMotionState({
          kind: "dragging",
          direction: dx >= 0 ? "right" : "left",
        });
        void getCurrentWebviewWindow().startDragging().finally(() => {
          clearWinSettleTimer();
          winSettleTimerRef.current = window.setTimeout(() => {
            if (winPendingDragRef.current?.active) {
              finishDrag();
            }
          }, WIN_DRAG_SETTLE_MS);
        });
      }
    };

    const handleWinPointerUp = () => {
      if (winPendingDragRef.current) {
        finishDrag();
      }
    };

    window.addEventListener("pointermove", handleWinPointerMove);
    window.addEventListener("pointerup", handleWinPointerUp);
    window.addEventListener("pointercancel", handleWinPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleWinPointerMove);
      window.removeEventListener("pointerup", handleWinPointerUp);
      window.removeEventListener("pointercancel", handleWinPointerUp);
    };
  }, [clearWinSettleTimer, finishDrag, setMotionState]);

  // ── Native OS move events (macOS & Windows) for smooth direction animation ──
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void getCurrentWebviewWindow()
      .listen<{ x: number; y: number }>("tauri://move", (event) => {
        const isDragging = isWindows
          ? Boolean(winPendingDragRef.current?.active)
          : Boolean(dragPointerRef.current);
        if (!isDragging) {
          nativeDragRef.current = { lastX: null, flipAccumX: 0 };
          return;
        }
        const currentX = event.payload.x;
        const previousX = nativeDragRef.current.lastX;
        nativeDragRef.current.lastX = currentX;
        if (isWindows) {
          clearWinSettleTimer();
          winSettleTimerRef.current = window.setTimeout(() => {
            if (winPendingDragRef.current?.active) {
              finishDrag();
            }
          }, WIN_DRAG_SETTLE_MS);
        }
        if (previousX === null) return;
        const delta = currentX - previousX;
        const threshold = isWindows
          ? WIN_NATIVE_MOVE_THRESHOLD_PX
          : nativeMoveJitterThreshold;
        if (Math.abs(delta) < threshold) return;
        dragDistanceRef.current += Math.abs(delta);
        const desiredDirection = delta > 0 ? "right" : "left";
        const currentState = stateRef.current;
        if (
          isWindows &&
          currentState.kind === "dragging" &&
          currentState.direction !== desiredDirection
        ) {
          nativeDragRef.current.flipAccumX += Math.abs(delta);
          if (nativeDragRef.current.flipAccumX < WIN_DIRECTION_FLIP_THRESHOLD_PX) {
            return;
          }
        }
        nativeDragRef.current.flipAccumX = 0;
        setMotionState({ kind: "dragging", direction: desiredDirection });
      })
      .then((cleanup) => {
        if (cancelled) cleanup();
        else unlisten = cleanup;
      });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [clearWinSettleTimer, finishDrag, setMotionState]);

  useEffect(() => clearWinSettleTimer, [clearWinSettleTimer]);

  return {
    state,
    handlers: { onPointerDown },
    notifyActivity,
    lastActivityAtMs,
  };
}
