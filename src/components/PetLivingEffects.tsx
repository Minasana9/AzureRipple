import type { CSSProperties } from "react";

import type { LivingParticle, LivingPetState } from "../hooks/useLivingPetSense";

export type PetLivingEffectsProps = {
  state: LivingPetState;
  particles: LivingParticle[];
};

const PARTICLE_GLYPHS: Record<LivingParticle["kind"], string> = {
  heart: "♥",
  sparkle: "✦",
  note: "♪",
};

export function PetLivingEffects({ state, particles }: PetLivingEffectsProps) {
  return (
    <>
      {state === "music_twice" ? (
        <div
          className="pet-twice-aurora-glow"
          data-testid="pet-twice-aurora-glow"
          aria-hidden="true"
        />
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
