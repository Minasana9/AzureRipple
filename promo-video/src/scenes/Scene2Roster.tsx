import React from "react";
import {
  AbsoluteFill,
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
 * Scene 2 (0:06.5 - 0:13.5 | 420 frames @ 60fps)
 * All 9 built-in TWICE Lovelys live-animated in a sleek 3x3 showcase + Relay / Custom Import bar
 */
export const Scene2Roster: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const footerSpring = spring({ frame: frame - 90, fps, config: SPRING_SMOOTH });

  // Active highlight spotlight cycles gently across the 9 pets
  const spotlightIdx = Math.floor((frame / 36) % BUILT_IN_PETS.length);

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT_SANS,
        padding: "56px 96px",
        justifyContent: "space-between",
      }}
    >
      <Backdrop variant="macaron" />

      {/* Header */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          transform: `translateY(${Math.round((1 - headerSpring) * -28)}px)`,
          opacity: headerSpring,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: COLORS.neonMagenta,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              marginBottom: 8,
              fontFamily: FONT_MONO,
            }}
          >
            01 / ALL 9 BUILT-IN LOVELYS
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            9 只 TWICE 成员专属桌宠 · 开箱即用
          </div>
        </div>

        <div
          style={{
            padding: "12px 26px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.84)",
            border: `2px solid ${COLORS.skyBlue}`,
            color: COLORS.ink,
            fontSize: 23,
            fontWeight: 700,
            boxShadow: "0 12px 28px rgba(108, 196, 238, 0.16)",
          }}
        >
          ✦ 10 分钟接力自动轮换 · 兼容 Codex 自定义宠物包
        </div>
      </div>

      {/* 3x3 Live Animated Pet Grid */}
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
            frame: frame - 14 - idx * 6,
            fps,
            config: SPRING_BOUNCY,
          });
          const isSpotlight = idx === spotlightIdx && frame > 80;
          const liftY = isSpotlight ? -6 : 0;

          return (
            <div
              key={pet.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "16px 26px",
                borderRadius: 28,
                background: isSpotlight
                  ? "rgba(255, 255, 255, 0.96)"
                  : "rgba(255, 255, 255, 0.78)",
                border: isSpotlight
                  ? `2.5px solid ${pet.accent}`
                  : "1.5px solid rgba(255, 255, 255, 0.92)",
                boxShadow: isSpotlight
                  ? `0 22px 44px ${pet.accent}42`
                  : "0 12px 28px rgba(108, 196, 238, 0.12)",
                transform: `scale(${cardSpring}) translateY(${liftY}px)`,
                opacity: cardSpring,
              }}
            >
              {/* Pet Sprite Badge */}
              <div
                style={{
                  width: 156,
                  height: 156,
                  borderRadius: 24,
                  background: `radial-gradient(circle at 50% 60%, ${pet.accent}30 0%, rgba(255,255,255,0.6) 76%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <SpritePet
                  petId={pet.id}
                  action={isSpotlight ? "jumping" : pet.defaultAction}
                  scale={0.76}
                  frameOffset={idx * 17}
                />
              </div>

              {/* Member Info */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      width: 14,
                      height: 14,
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
                    padding: "4px 12px",
                    borderRadius: 999,
                    background: `${pet.accent}22`,
                    color: COLORS.ink,
                    fontSize: 16,
                    fontWeight: 700,
                  }}
                >
                  完整 9 行动作
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Caption Strip */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "center",
          gap: 36,
          opacity: footerSpring,
          transform: `translateY(${Math.round((1 - footerSpring) * 20)}px)`,
          color: COLORS.inkMuted,
          fontSize: 22,
          fontWeight: 600,
        }}
      >
        <span>▸ 一键切换 9 只内置角色</span>
        <span>▸ 支持从本地文件夹 / ~/.codex/pets 导入自定义精灵包</span>
        <span>▸ 附带 AI 精灵图 & 音效包创作 Skills</span>
      </div>
    </AbsoluteFill>
  );
};
