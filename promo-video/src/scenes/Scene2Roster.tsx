import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop } from "../components/Backdrop";
import { SpritePet } from "../components/SpritePet";
import {
  BUILT_IN_PETS,
  COLORS,
  FONT_MONO,
  FONT_SANS,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
} from "../theme";

/**
 * Scene 2 (00:04.6 - 00:14.2 | 600 frames @ 60fps)
 * All 9 built-in TWICE Lovelys + Individual Member Support Color Themes
 */
export const Scene2Roster: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const footerSpring = spring({ frame: frame - 78, fps, config: SPRING_SMOOTH });

  // Spotlight smoothly visits all 9 members (~55 frames each after intro settle)
  const spotlightIdx =
    frame < 75
      ? -1
      : Math.floor(((frame - 75) / 56) % BUILT_IN_PETS.length);
  const activePet =
    spotlightIdx >= 0 ? BUILT_IN_PETS[spotlightIdx] : undefined;

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT_SANS,
        padding: "56px 96px",
        justifyContent: "space-between",
      }}
    >
      <Backdrop variant="macaron" accentTint={activePet?.accent} />

      {/* Header */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          transform: `translateY(${Math.round((1 - headerSpring) * -24)}px)`,
          opacity: headerSpring,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: activePet ? activePet.accentText : COLORS.neonMagenta,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              marginBottom: 8,
              fontFamily: FONT_MONO,
            }}
          >
            01 / ALL 9 LOVELYS · MEMBER COLORS
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            9 只全员集结 · 每位成员专属应援色
          </div>
        </div>

        <div
          style={{
            padding: "13px 28px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.88)",
            border: `2px solid ${activePet ? activePet.accent : COLORS.skyBlue}`,
            color: COLORS.ink,
            fontSize: 23,
            fontWeight: 700,
            boxShadow: activePet
              ? `0 12px 28px ${activePet.accent}33`
              : "0 12px 28px rgba(108, 196, 238, 0.16)",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: activePet ? activePet.accent : COLORS.neonMagenta,
            }}
          />
          <span>
            {activePet
              ? `当前应援色：${activePet.name} (${activePet.memberZh.split(" · ")[0]})`
              : "右键随心切换 · 支持自动接力轮换"}
          </span>
        </div>
      </div>

      {/* 3x3 Frosted Glass Live Animated Pet Grid */}
      <div
        style={{
          zIndex: 2,
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 24,
          marginTop: 18,
          marginBottom: 18,
        }}
      >
        {BUILT_IN_PETS.map((pet, idx) => {
          const cardSpring = spring({
            frame: frame - 12 - idx * 6,
            fps,
            config: SPRING_BOUNCY,
          });
          const isSpotlight = idx === spotlightIdx;
          const liftY = isSpotlight ? -7 : 0;

          return (
            <div
              key={pet.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 22,
                padding: "16px 26px",
                borderRadius: 30,
                background: isSpotlight
                  ? "rgba(255, 255, 255, 0.96)"
                  : "rgba(255, 255, 255, 0.78)",
                border: isSpotlight
                  ? `2.5px solid ${pet.accent}`
                  : "1.5px solid rgba(255, 255, 255, 0.94)",
                boxShadow: isSpotlight
                  ? `0 24px 48px ${pet.accent}44`
                  : "0 12px 28px rgba(108, 196, 238, 0.11)",
                transform: `scale(${interpolate(
                  cardSpring,
                  [0, 1],
                  [0.9, 1],
                ) * (isSpotlight ? 1.025 : 1)}) translateY(${Math.round(
                  (1 - cardSpring) * 24 + liftY,
                )}px)`,
                opacity: cardSpring,
              }}
            >
              {/* Pet Sprite Badge */}
              <div
                style={{
                  width: 158,
                  height: 158,
                  borderRadius: 24,
                  background: `radial-gradient(circle at 50% 62%, ${pet.accent}34 0%, rgba(255,255,255,0.65) 78%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "visible",
                  flexShrink: 0,
                }}
              >
                <SpritePet
                  petId={pet.id}
                  action={isSpotlight ? "jumping" : pet.defaultAction}
                  scale={0.74}
                  frameOffset={idx * 17}
                />
              </div>

              {/* Member Info */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: "50%",
                      background: pet.accent,
                      boxShadow: `0 0 12px ${pet.accent}`,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 30,
                      fontWeight: 900,
                      color: COLORS.ink,
                      letterSpacing: "0.01em",
                    }}
                  >
                    {pet.name}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 600,
                    color: COLORS.inkMuted,
                  }}
                >
                  {pet.memberZh}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    display: "inline-flex",
                    alignSelf: "flex-start",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 14px",
                    borderRadius: 999,
                    background: pet.accentSoft,
                    border: `1px solid ${pet.accent}66`,
                    color: pet.accentText,
                    fontSize: 16,
                    fontWeight: 800,
                  }}
                >
                  <span>专属应援色主题</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Clean Bottom Summary Strip */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "center",
          gap: 48,
          opacity: footerSpring,
          transform: `translateY(${Math.round((1 - footerSpring) * 18)}px)`,
          color: COLORS.inkMuted,
          fontSize: 23,
          fontWeight: 700,
        }}
      >
        <span>✦ 9 只内置角色一键切换</span>
        <span>✦ 每只自带专属应援色气泡与挂件</span>
        <span>✦ 10 分钟定时接力轮流陪你</span>
      </div>
    </AbsoluteFill>
  );
};
