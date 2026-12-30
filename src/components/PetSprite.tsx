import { convertFileSrc } from "@tauri-apps/api/core";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useState } from "react";

import type {
  CustomActionAnimation,
  PetStateId,
  PetSummary,
} from "../lib/appTypes";
import { resolvePetActionFrameSrc } from "../lib/petActionAssets";
import { getPetActionConfig } from "../lib/petActionConfigs";
import type { ComposedView } from "../lib/petAnimation";
import { petStates } from "../lib/petStates";
import type { InteractionHandlers } from "../hooks/useInteractionState";
import type { MotionHandlers } from "../hooks/useMotionState";
import type { FileShelfPhase } from "../hooks/usePetFileShelf";

export type LivingFrameOverride =
  | "leftTap"
  | "rightTap"
  | "sleep"
  | "copy"
  | "paste"
  | "mute"
  | null;

export type PetSpriteProps = {
  pet: PetSummary;
  composed: ComposedView;
  scale?: number;
  animated?: boolean;
  customAnimation?: CustomActionAnimation | null;
  catchState?: FileShelfPhase;
  leftTapSrc?: string;
  rightTapSrc?: string;
  sleepSrc?: string;
  livingFrameOverride?: LivingFrameOverride;
  durationOverrideMs?: number | null;
  inputHandlers?: InteractionHandlers;
  motionHandlers?: MotionHandlers;
};

function resolveSpriteAssetUrl(src: string): string {
  if (/^(https?:|data:|blob:|asset:|\/)/i.test(src)) {
    return src;
  }
  return convertFileSrc(src);
}

export function PetSprite({
  pet,
  composed,
  scale = 1,
  animated = true,
  customAnimation = null,
  catchState = "none",
  leftTapSrc,
  rightTapSrc,
  sleepSrc,
  livingFrameOverride = null,
  durationOverrideMs = null,
  inputHandlers,
  motionHandlers,
}: PetSpriteProps) {
  const baseAnimation =
    petStates.find((item) => item.id === composed.bodySpriteRow) ?? petStates[0];
  const animation = customAnimation
    ? {
        id: baseAnimation.id,
        row: customAnimation.row,
        frames: customAnimation.frames,
        durationMs: customAnimation.durationMs,
      }
    : baseAnimation;

  const resolvedLeftTapSrc = leftTapSrc ?? pet.livingFrames?.leftTapSrc;
  const resolvedRightTapSrc = rightTapSrc ?? pet.livingFrames?.rightTapSrc;
  const resolvedSleepSrc = sleepSrc ?? pet.livingFrames?.sleepSrc;
  const resolvedCopySrc = resolvePetActionFrameSrc(pet, "copy");
  const resolvedPasteSrc = resolvePetActionFrameSrc(pet, "paste");
  const resolvedMuteSrc = resolvePetActionFrameSrc(pet, "mute");

  const candidateOverrideSrc =
    livingFrameOverride === "leftTap"
      ? resolvedLeftTapSrc
      : livingFrameOverride === "rightTap"
        ? resolvedRightTapSrc
        : livingFrameOverride === "sleep"
          ? resolvedSleepSrc
          : livingFrameOverride === "copy"
            ? resolvedCopySrc
            : livingFrameOverride === "paste"
              ? resolvedPasteSrc
              : livingFrameOverride === "mute"
                ? resolvedMuteSrc
                : undefined;

  const [failedOverrideSrc, setFailedOverrideSrc] = useState<string | null>(null);
  useEffect(() => {
    setFailedOverrideSrc(null);
  }, [candidateOverrideSrc, pet.id]);

  const activeOverrideSrc =
    candidateOverrideSrc && candidateOverrideSrc !== failedOverrideSrc
      ? candidateOverrideSrc
      : undefined;

  const jumpCompensationScale =
    !activeOverrideSrc && animation.id === "jumping"
      ? getPetActionConfig(pet.slug).jumpingScale
      : 1;

  const handlePointerEnter = inputHandlers?.onPointerEnter;
  const handlePointerMove = inputHandlers?.onPointerMove;
  const handlePointerLeave = inputHandlers?.onPointerLeave;
  const handleClick = inputHandlers?.onClick;
  const handleDoubleClick = inputHandlers?.onDoubleClick;

  // Run input first so the long-press position ref is set before motion's
  // OS-level startDragging() consumes the pointer.
  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    inputHandlers?.onPointerDownHold?.(event);
    motionHandlers?.onPointerDown?.(event);
  };

  return (
    // .pet-sprite-frame keeps overflow:hidden (load-bearing for fit-pet clamp).
    // The emotion overlay lives in this outer wrap so it can extend past the
    // frame edges without being clipped by that overflow:hidden.
    <div
      className="pet-sprite-wrap"
      data-catch-state={catchState !== "none" ? catchState : undefined}
      style={
        {
          "--pet-scale": scale,
          "--frame-width": `${pet.frameWidth}px`,
          "--frame-height": `${pet.frameHeight}px`,
          "--scaled-frame-width": `${pet.frameWidth * scale}px`,
          "--scaled-frame-height": `${pet.frameHeight * scale}px`,
          "--sheet-width": `${pet.frameWidth * pet.gridColumns}px`,
          "--sheet-height": `${pet.frameHeight * pet.gridRows}px`,
          "--sprite-row-y": `-${animation.row * pet.frameHeight}px`,
          "--sprite-end-x": `-${animation.frames * pet.frameWidth}px`,
        } as CSSProperties
      }
    >
      <div
        className="pet-sprite-frame"
        role="img"
        aria-label={pet.displayName}
        data-dragging={composed.dragging ? "true" : "false"}
        data-emotion={composed.emotionOverlay ?? ""}
        style={
          jumpCompensationScale !== 1
            ? ({
                transform: `scale(${jumpCompensationScale})`,
                transformOrigin: "center bottom",
              } as CSSProperties)
            : undefined
        }
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerDown={handlePointerDown}
      >
        {activeOverrideSrc ? (
          <img
            key={`${pet.id}:${livingFrameOverride}:${activeOverrideSrc}`}
            className="pet-sprite-override-frame"
            data-override-kind={livingFrameOverride ?? ""}
            src={resolveSpriteAssetUrl(activeOverrideSrc)}
            alt=""
            draggable={false}
            onError={() => setFailedOverrideSrc(activeOverrideSrc)}
          />
        ) : (
          <div
            key={`${pet.id}:${animation.id}:${animation.row}:${animation.frames}`}
            className="pet-sprite"
            data-animated={animated}
            data-pet-state={animation.id as PetStateId}
            style={
              {
                "--sprite-url": `url("${convertFileSrc(pet.spritePath)}")`,
                "--sprite-row": animation.row,
                "--sprite-frames": animation.frames,
                "--sprite-duration": `${durationOverrideMs ?? animation.durationMs}ms`,
              } as CSSProperties
            }
          />
        )}
      </div>
      {composed.emotionOverlay ? (
        <div
          className={`pet-emotion-overlay pet-emotion-${composed.emotionOverlay}`}
          data-testid="pet-emotion-overlay"
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}
