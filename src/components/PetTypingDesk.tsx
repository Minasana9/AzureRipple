import type { TypingHandSide, TypingSpeedTier } from "../hooks/useLivingPetSense";

export type PetTypingDeskProps = {
  visible: boolean;
  side: TypingHandSide;
  tier: TypingSpeedTier;
  pulseSeq: number;
};

export function PetTypingDesk({
  visible,
  side,
  tier,
  pulseSeq,
}: PetTypingDeskProps) {
  return (
    <div
      className="pet-typing-desk"
      data-visible={visible ? "true" : "false"}
      data-desk-beat={pulseSeq % 2}
      data-typing-side={side}
      data-typing-tier={tier}
      aria-hidden="true"
    >
      <svg
        className="pet-typing-desk-svg"
        viewBox="0 0 120 30"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Minimalist frosted desk surface */}
        <path
          d="M8 14C8 10.6863 10.6863 8 14 8H106C109.314 8 112 10.6863 112 14V21C112 24.3137 109.314 27 106 27H14C10.6863 27 8 24.3137 8 21V14Z"
          fill="rgba(255, 255, 255, 0.72)"
          stroke="rgba(130, 165, 198, 0.45)"
          strokeWidth="1.2"
        />
        {/* Subtle top rim highlight */}
        <path
          d="M15 9.2H105"
          stroke="rgba(255, 255, 255, 0.92)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Minimalist keyboard deck */}
        <rect
          x="26"
          y="12"
          width="68"
          height="11"
          rx="3.5"
          fill="rgba(232, 241, 250, 0.86)"
          stroke="rgba(130, 165, 198, 0.4)"
          strokeWidth="0.9"
        />
        {/* Left key cluster */}
        <rect
          className="pet-typing-key pet-typing-key-left"
          x="31"
          y="14.5"
          width="11"
          height="2.5"
          rx="1"
        />
        <rect
          className="pet-typing-key pet-typing-key-left"
          x="44"
          y="14.5"
          width="11"
          height="2.5"
          rx="1"
        />
        {/* Right key cluster */}
        <rect
          className="pet-typing-key pet-typing-key-right"
          x="65"
          y="14.5"
          width="11"
          height="2.5"
          rx="1"
        />
        <rect
          className="pet-typing-key pet-typing-key-right"
          x="78"
          y="14.5"
          width="11"
          height="2.5"
          rx="1"
        />
        {/* Spacebar */}
        <rect
          x="43"
          y="18.8"
          width="34"
          height="2.4"
          rx="1.2"
          fill="rgba(156, 178, 202, 0.58)"
        />
      </svg>
    </div>
  );
}
