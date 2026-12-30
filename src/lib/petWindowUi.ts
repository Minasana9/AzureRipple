import { invoke } from "@tauri-apps/api/core";
import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { currentMonitor, monitorFromPoint } from "@tauri-apps/api/window";
import type { PetWindowSize } from "./appTypes";

export const defaultPetWindowSize = 40;
export const minPetWindowSize = 1;
export const maxPetWindowSize = 100;
const minPetScale = 0.25;
const maxPetScale = 1;
const minPetWindowWidth = 104;
const maxPetWindowWidth = 270;
const maxPetWindowHeight = 310;
export const petWindowPadding = 16;
const petWindowResetMarginLogicalPx = 200;
export const petWindowSizeSliderDragEvent = "pet-window-size-slider-drag";
export const petWindowSizeSliderResizeDelayMs = 180;
export const petWindowSizeSliderDragStartDistancePx = 4;
export const refreshListMinimumLoadingMs = 450;
export const pointerMoveJitterThreshold = 8;
export const nativeMoveJitterThreshold = 8;

export type PetWindowSizeSliderDragPayload = {
  phase: "begin" | "start" | "preview" | "end";
  size?: PetWindowSize;
};

export type PetPackageSource = "installed" | "codex";

export function petWindowScaleFromSize(size: PetWindowSize | null | undefined) {
  const normalized = Math.min(
    maxPetWindowSize,
    Math.max(minPetWindowSize, size ?? defaultPetWindowSize),
  );
  const progress = (normalized - minPetWindowSize) / (maxPetWindowSize - minPetWindowSize);
  return minPetScale + (maxPetScale - minPetScale) * progress;
}

export function maxPetWindowLogicalDimensions(pet?: {
  frameWidth: number;
  frameHeight: number;
} | null) {
  return {
    width: Math.max(
      maxPetWindowWidth,
      pet ? Math.ceil(pet.frameWidth * maxPetScale + petWindowPadding) : 0,
    ),
    height: Math.max(
      maxPetWindowHeight,
      pet ? Math.ceil(pet.frameHeight * maxPetScale + petWindowPadding) : 0,
    ),
  };
}

export function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function petWindowStackContentSize(stack: HTMLElement) {
  const rect = stack.getBoundingClientRect();
  // Use scrollWidth/Height so children that overflow the stack (e.g. a quip
  // bubble or context-menu row wider than the pet sprite) grow the window
  // instead of getting clipped. The stack itself has max-width: 100%, which
  // caps its bounding rect at the current window width.
  const contentWidth = Math.max(rect.width, stack.scrollWidth);
  const contentHeight = Math.max(rect.height, stack.scrollHeight);
  return {
    width: Math.max(minPetWindowWidth, Math.ceil(contentWidth + petWindowPadding)),
    height: Math.ceil(contentHeight + petWindowPadding),
  };
}

export async function resizeCurrentPetWindowFromCenter(
  nextSize: { width: number; height: number },
  shouldCancel?: () => boolean,
  anchor: "center" | "bottom" = "center",
) {
  if (shouldCancel?.()) return;
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    await invoke("resize_pet_window_centered", {
      width: nextSize.width,
      height: nextSize.height,
      anchor,
    });
    return;
  }
  const currentWindow = getCurrentWebviewWindow();
  const [oldPosition, oldOuterSize, oldInnerSize] = await Promise.all([
    currentWindow.outerPosition(),
    currentWindow.outerSize(),
    currentWindow.innerSize(),
  ]);
  if (shouldCancel?.()) return;
  const centerX = oldPosition.x + oldOuterSize.width / 2;
  const centerY = oldPosition.y + oldOuterSize.height / 2;
  const monitor = (await monitorFromPoint(centerX, centerY)) ?? (await currentMonitor());
  if (shouldCancel?.()) return;
  const scaleFactor = monitor?.scaleFactor ?? (await currentWindow.scaleFactor());
  if (shouldCancel?.()) return;
  const logicalSize = new LogicalSize(nextSize.width, nextSize.height);
  const physicalInnerSize = logicalSize.toPhysical(scaleFactor);
  if (
    Math.abs(oldInnerSize.width - physicalInnerSize.width) <= 1 &&
    Math.abs(oldInnerSize.height - physicalInnerSize.height) <= 1
  ) {
    return;
  }
  const physicalOuterSize = {
    height: physicalInnerSize.height + Math.max(0, oldOuterSize.height - oldInnerSize.height),
    width: physicalInnerSize.width + Math.max(0, oldOuterSize.width - oldInnerSize.width),
  };
  const monitorPosition = monitor?.position ?? new PhysicalPosition(0, 0);
  const nextY =
    anchor === "bottom"
      ? oldPosition.y + oldOuterSize.height - physicalOuterSize.height
      : Math.round(centerY - physicalOuterSize.height / 2);
  const nextPosition = new PhysicalPosition(
    Math.round(centerX - physicalOuterSize.width / 2),
    nextY,
  );

  if (shouldCancel?.()) return;
  await currentWindow.setPosition(
    new PhysicalPosition(
      Math.max(monitorPosition.x - physicalOuterSize.width, nextPosition.x),
      nextPosition.y,
    ),
  );
  if (shouldCancel?.()) return;
  await currentWindow.setSize(logicalSize);
}

export async function resizeCurrentPetWindowToResetPosition(nextSize: {
  width: number;
  height: number;
}) {
  const currentWindow = getCurrentWebviewWindow();
  const [oldPosition, oldOuterSize, oldInnerSize] = await Promise.all([
    currentWindow.outerPosition(),
    currentWindow.outerSize(),
    currentWindow.innerSize(),
  ]);
  const centerX = oldPosition.x + oldOuterSize.width / 2;
  const centerY = oldPosition.y + oldOuterSize.height / 2;
  const monitor = (await monitorFromPoint(centerX, centerY)) ?? (await currentMonitor());
  const scaleFactor = monitor?.scaleFactor ?? (await currentWindow.scaleFactor());
  const logicalSize = new LogicalSize(nextSize.width, nextSize.height);
  const physicalInnerSize = logicalSize.toPhysical(scaleFactor);
  const physicalOuterSize = {
    height: physicalInnerSize.height + Math.max(0, oldOuterSize.height - oldInnerSize.height),
    width: physicalInnerSize.width + Math.max(0, oldOuterSize.width - oldInnerSize.width),
  };
  if (!monitor) {
    await currentWindow.setSize(logicalSize);
    return;
  }

  const monitorPosition = monitor.position;
  const monitorSize = monitor.size;
  const margin = Math.round(petWindowResetMarginLogicalPx * scaleFactor);

  await currentWindow.setPosition(
    new PhysicalPosition(
      Math.max(
        monitorPosition.x,
        monitorPosition.x + monitorSize.width - physicalOuterSize.width - margin,
      ),
      Math.max(
        monitorPosition.y,
        monitorPosition.y + monitorSize.height - physicalOuterSize.height - margin,
      ),
    ),
  );
  await currentWindow.setSize(logicalSize);
}
