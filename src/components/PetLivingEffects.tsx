import type { CSSProperties } from "react";

import type { LivingParticle, LivingPetState } from "../hooks/useLivingPetSense";
import { getPetActionConfig } from "../lib/petActionConfigs";
import { TwiceCheerCanvas } from "./TwiceCheerCanvas";

export type PetLivingEffectsProps = {
  state: LivingPetState;
  particles: LivingParticle[];
  petSlug?: string | null;
  isZh?: boolean;
  copySeq?: number;
  pasteSeq?: number;
  jumpDurationMs?: number;
};

const PARTICLE_GLYPHS: Record<LivingParticle["kind"], string> = {
  heart: "♥",
  sparkle: "✦",
  note: "♪",
};

export function PetLivingEffects({
  state,
  particles,
  petSlug,
  isZh = true,
  copySeq = 0,
  pasteSeq = 0,
  jumpDurationMs = 700,
}: PetLivingEffectsProps) {
  const actionConfig = getPetActionConfig(petSlug);
  const memberStyle = {
    "--pet-accent": actionConfig.accentColor,
    "--pet-accent-soft": actionConfig.accentSoft,
    "--pet-accent-text": actionConfig.accentText,
  } as CSSProperties;

  return (
    <>
      {state === "copy" && copySeq > 0 ? (
        <div
          key={`copy-${copySeq}`}
          className="pet-action-float pet-action-float-copy"
          data-testid="pet-action-float-copy"
          aria-hidden="true"
          style={
            {
              ...memberStyle,
              "--action-offset-x": `${actionConfig.offsets.copy.offsetX}px`,
              "--action-offset-y": `${actionConfig.offsets.copy.offsetY}px`,
            } as CSSProperties
          }
        >
          <svg
            className="pet-action-paper-icon"
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="2.5"
              y="4.5"
              width="15"
              height="11"
              rx="2.4"
              fill="rgba(255,255,255,0.96)"
              stroke="var(--pet-accent)"
              strokeWidth="1.5"
            />
            <path
              d="M3.5 6.2L10 10.8L16.5 6.2"
              stroke="var(--pet-accent)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="pet-action-badge-text">{actionConfig.copyText}</span>
        </div>
      ) : null}

      {state === "paste" && pasteSeq > 0 ? (
        <div
          key={`paste-${pasteSeq}`}
          className="pet-action-float pet-action-float-paste"
          data-testid="pet-action-float-paste"
          aria-hidden="true"
          style={
            {
              ...memberStyle,
              "--action-offset-x": `${actionConfig.offsets.paste.offsetX}px`,
              "--action-offset-y": `${actionConfig.offsets.paste.offsetY}px`,
            } as CSSProperties
          }
        >
          <svg
            className="pet-action-paper-icon"
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4.2 3.2C4.2 2.65 4.65 2.2 5.2 2.2H12.2L15.8 5.8V16.8C15.8 17.35 15.35 17.8 14.8 17.8H5.2C4.65 17.8 4.2 17.35 4.2 16.8V3.2Z"
              fill="rgba(255,255,255,0.96)"
              stroke="var(--pet-accent)"
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d="M7 9.5H13M7 12.5H11"
              stroke="var(--pet-accent)"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
          <span className="pet-action-badge-text">{actionConfig.pasteText}</span>
        </div>
      ) : null}

      <div
        className="pet-mute-indicator"
        data-visible={state === "mute" ? "true" : "false"}
        data-testid="pet-mute-indicator"
        aria-hidden="true"
        style={
          {
            ...memberStyle,
            "--action-offset-x": `${actionConfig.offsets.mute.offsetX}px`,
            "--action-offset-y": `${actionConfig.offsets.mute.offsetY}px`,
          } as CSSProperties
        }
      >
        <svg
          className="pet-mute-icon"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M9.5 4.8L5.8 7.8H3.4C2.85 7.8 2.4 8.25 2.4 8.8V11.2C2.4 11.75 2.85 12.2 3.4 12.2H5.8L9.5 15.2C10.05 15.65 10.9 15.25 10.9 14.55V5.45C10.9 4.75 10.05 4.35 9.5 4.8Z"
            fill="currentColor"
          />
          <path
            d="M13.6 7.8L17.4 11.6M17.4 7.8L13.6 11.6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <span className="pet-mute-label">
          {isZh ? actionConfig.muteTextZh : actionConfig.muteTextEn}
        </span>
      </div>
      {state === "music_twice" ? (
        <TwiceCheerCanvas jumpDurationMs={jumpDurationMs} />
      ) : null}

      {state === "sleepy" ? (
        <div
          className="pet-sleepy-zzz"
          data-testid="pet-sleepy-zzz"
          aria-hidden="true"
        >
          <span className="pet-zzz-char pet-zzz-1">z</span>
          <span className="pet-zzz-char pet-zzz-2">z</span>
          <span className="pet-zzz-char pet-zzz-3">Z</span>
        </div>
      ) : null}

      {particles.length > 0 ? (
        <div className="pet-living-particles" aria-hidden="true">
          {particles.map((particle) => (
            <span
              key={particle.id}
              className={`pet-living-particle pet-living-particle-${particle.kind}`}
              style={
                {
                  "--particle-offset-x": `${particle.offsetX}px`,
                  "--particle-delay": `${particle.delayMs}ms`,
                } as CSSProperties
              }
            >
              {PARTICLE_GLYPHS[particle.kind]}
            </span>
          ))}
        </div>
      ) : null}
    </>
  );
}
