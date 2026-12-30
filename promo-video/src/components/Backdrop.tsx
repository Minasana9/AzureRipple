import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLORS } from "../theme";

export interface BackdropProps {
  variant?: "macaron" | "aurora" | "dark";
  accentTint?: string;
}

export const Backdrop: React.FC<BackdropProps> = ({
  variant = "macaron",
  accentTint,
}) => {
  const frame = useCurrentFrame();
  const driftX = Math.sin(frame * 0.015) * 42;
  const driftY = Math.cos(frame * 0.012) * 32;
  const driftX2 = Math.cos(frame * 0.013) * 48;
  const driftY2 = Math.sin(frame * 0.016) * 28;

  if (variant === "dark") {
    return (
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 25% 20%, #1E293B 0%, #0F172A 60%, #090D1A 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(rgba(148, 163, 184, 0.14) 1.5px, transparent 1.5px)",
            backgroundSize: "40px 40px",
          }}
        />
      </AbsoluteFill>
    );
  }

  const isAurora = variant === "aurora";

  return (
    <AbsoluteFill
      style={{
        background: isAurora
          ? "linear-gradient(135deg, #FFF4EC 0%, #FFF0F6 48%, #EAF6FE 100%)"
          : "linear-gradient(135deg, #EDF7FE 0%, #F7FBFF 46%, #FFF2F8 100%)",
        overflow: "hidden",
      }}
    >
      {/* Top-left Sky Blue / Apricot / Member Accent Orb */}
      <div
        style={{
          position: "absolute",
          width: 820,
          height: 820,
          borderRadius: "50%",
          left: -180 + driftX,
          top: -220 + driftY,
          background: accentTint
            ? `radial-gradient(circle, ${accentTint}42 0%, transparent 70%)`
            : isAurora
              ? `radial-gradient(circle, ${COLORS.apricot}55 0%, transparent 70%)`
              : `radial-gradient(circle, ${COLORS.skyBlue}44 0%, transparent 70%)`,
          filter: "blur(44px)",
        }}
      />
      {/* Bottom-right Sakura Pink / Neon Magenta Orb */}
      <div
        style={{
          position: "absolute",
          width: 880,
          height: 880,
          borderRadius: "50%",
          right: -190 + driftX2,
          bottom: -240 + driftY2,
          background: isAurora
            ? `radial-gradient(circle, ${COLORS.neonMagenta}40 0%, transparent 70%)`
            : `radial-gradient(circle, ${COLORS.sakuraPink}50 0%, transparent 70%)`,
          filter: "blur(45px)",
        }}
      />
      {/* Subtle architectural dot matrix */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(rgba(108, 196, 238, 0.22) 1.5px, transparent 1.5px)",
          backgroundSize: "44px 44px",
          opacity: 0.6,
        }}
      />
    </AbsoluteFill>
  );
};
