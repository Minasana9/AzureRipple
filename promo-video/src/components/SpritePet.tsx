import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BUILT_IN_PETS, PET_ACTIONS, type PetActionId } from "../theme";

const FRAME_W = 192;
const FRAME_H = 208;
const GRID_COLS = 8;

export interface SpritePetProps {
  petId: string;
  action?: PetActionId;
  scale?: number;
  speedMultiplier?: number;
  frameOffset?: number;
  style?: React.CSSProperties;
}

/**
 * Deterministic 60fps spritesheet animator for Remotion.
 * Driven purely by useCurrentFrame() so every exported frame is crisp and glitch-free.
 */
export const SpritePet: React.FC<SpritePetProps> = ({
  petId,
  action = "idle",
  scale = 1,
  speedMultiplier = 1,
  frameOffset = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const petMeta =
    BUILT_IN_PETS.find((p) => p.id === petId) ?? BUILT_IN_PETS[0];
  const anim = PET_ACTIONS[action] ?? PET_ACTIONS.idle;

  const elapsedMs = ((frame + frameOffset) / fps) * 1000 * speedMultiplier;
  const cycleProgress =
    ((elapsedMs % anim.durationMs) + anim.durationMs) % anim.durationMs;
  const colIndex = Math.min(
    anim.frames - 1,
    Math.floor((cycleProgress / anim.durationMs) * anim.frames),
  );

  const displayW = Math.round(FRAME_W * scale);
  const displayH = Math.round(FRAME_H * scale);
  const sheetW = FRAME_W * GRID_COLS;
  const sheetH = FRAME_H * petMeta.gridRows;
  const jumpScale = action === "jumping" ? petMeta.jumpingScale : 1;

  return (
    <div
      style={{
        width: displayW,
        height: displayH,
        overflow: "visible",
        position: "relative",
        flexShrink: 0,
        ...style,
      }}
    >
      <div
        style={{
          width: displayW,
          height: displayH,
          overflow: "hidden",
          transform: jumpScale !== 1 ? `scale(${jumpScale})` : undefined,
          transformOrigin: "center bottom",
        }}
      >
        <div
          style={{
            width: FRAME_W,
            height: FRAME_H,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <Img
            src={staticFile(`pets/${petMeta.id}.webp`)}
            style={{
              position: "absolute",
              left: -colIndex * FRAME_W,
              top: -anim.row * FRAME_H,
              width: sheetW,
              height: sheetH,
              maxWidth: "none",
              imageRendering: "auto",
            }}
          />
        </div>
      </div>
    </div>
  );
};
