import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop } from "../components/Backdrop";
import { SpritePet } from "../components/SpritePet";
import {
  COLORS,
  FONT_MONO,
  FONT_SANS,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
} from "../theme";

/**
 * Scene 1 (0:00 - 0:07.0 | 420 frames @ 60fps)
 * 0..165 (2.75s): Ample-paced pain point hook with surging red memory bar (48 -> 171 -> 318 MB)
 * 165..420 (4.25s): Flash reveal -> New TWICE Apricot-to-Magenta Icon + TwicePal V2.1.3 Hero
 */
export const Scene1Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const REVEAL_FRAME = 165;
  const isReveal = frame >= REVEAL_FRAME;

  // --- Phase 1: Pain-point Hook (0..165, full 2.75s reading time) ---
  const hookTitleSpring = spring({
    frame: frame - 4,
    fps,
    config: SPRING_SMOOTH,
  });

  // Two-stage dramatic memory surge: 48 MB -> 171 MB -> 318 MB!
  const memProgress = interpolate(
    frame,
    [12, 72, 102, 138],
    [48, 171, 205, 318],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const isCritical = frame >= 102;
  const alertPulse = isCritical ? 0.55 + 0.45 * Math.sin(frame * 0.45) : 0;
  const shakeX =
    frame > 106 && frame < 152 ? Math.sin(frame * 2.1) * 5.5 : 0;
  const hookExitOpacity = interpolate(frame, [148, 163], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Flash transition at frame 165 ---
  const flashOpacity = interpolate(
    frame,
    [159, 166, 182],
    [0, 0.92, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // --- Phase 2: Brand Reveal (165..420) ---
  const rf = frame - REVEAL_FRAME;
  const iconSpring = spring({
    frame: rf - 4,
    fps,
    config: SPRING_BOUNCY,
  });
  const titleSpring = spring({
    frame: rf - 18,
    fps,
    config: SPRING_SMOOTH,
  });
  const subSpring = spring({
    frame: rf - 32,
    fps,
    config: SPRING_SMOOTH,
  });
  const pillsSpring = spring({
    frame: rf - 48,
    fps,
    config: SPRING_SMOOTH,
  });
  const sidePetLeft = spring({
    frame: rf - 36,
    fps,
    config: SPRING_BOUNCY,
  });
  const sidePetRight = spring({
    frame: rf - 44,
    fps,
    config: SPRING_BOUNCY,
  });

  const sheenX = interpolate(rf, [28, 95], [-160, 360], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const heroPills = [
    "Tauri 2 + Rust 极轻原生",
    "内置 9 只 TWICE Lovely",
    "打字 & 听歌零延迟联动",
    "MIT 开源 · 纯本地零广告",
  ];

  return (
    <AbsoluteFill style={{ fontFamily: FONT_SANS }}>
      {!isReveal ? (
        <Backdrop variant="dark" />
      ) : (
        <Backdrop variant="aurora" />
      )}

      {/* PHASE 1: PAIN POINT HOOK (2.75s) */}
      {!isReveal && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: hookExitOpacity,
            transform: `translateX(${Math.round(shakeX)}px)`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 36,
              transform: `translateY(${Math.round((1 - hookTitleSpring) * 34)}px)`,
              opacity: hookTitleSpring,
            }}
          >
            <div
              style={{
                padding: "10px 28px",
                borderRadius: 999,
                background: isCritical
                  ? `rgba(239, 68, 68, ${0.22 + alertPulse * 0.16})`
                  : "rgba(239, 68, 68, 0.16)",
                border: "1.5px solid rgba(248, 113, 113, 0.55)",
                color: "#FCA5A5",
                fontSize: 24,
                fontWeight: 700,
                letterSpacing: "0.06em",
              }}
            >
              {isCritical
                ? "⚠ MEMORY SPIKE · 内存正在飙升"
                : "WARNING · 传统桌面宠物通病"}
            </div>

            <div
              style={{
                fontSize: 76,
                fontWeight: 900,
                color: "#F8FAFC",
                textAlign: "center",
                lineHeight: 1.24,
                letterSpacing: "-0.02em",
              }}
            >
              还在用
              <span style={{ color: "#FB7185" }}> 吃内存</span>
              、只会
              <span style={{ color: "#FBBF24" }}> 原地发呆</span>
              的桌宠？
            </div>

            {/* Surging Memory Bar */}
            <div
              style={{
                width: 800,
                padding: "26px 34px",
                borderRadius: 26,
                background: "rgba(30, 41, 59, 0.88)",
                border: isCritical
                  ? `1.5px solid rgba(248, 113, 113, ${0.4 + alertPulse * 0.45})`
                  : "1.5px solid rgba(148, 163, 184, 0.25)",
                boxShadow: isCritical
                  ? `0 24px 64px rgba(239, 68, 68, ${0.18 + alertPulse * 0.18})`
                  : "0 24px 60px rgba(0,0,0,0.45)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    color: "#94A3B8",
                    fontSize: 23,
                    fontFamily: FONT_MONO,
                  }}
                >
                  legacy-desktop-pet.exe (Electron)
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                  {isCritical && (
                    <span
                      style={{
                        color: "#F87171",
                        fontSize: 20,
                        fontWeight: 700,
                      }}
                    >
                      ▲ 持续飙升
                    </span>
                  )}
                  <span
                    style={{
                      color: isCritical ? "#FB7185" : "#FBBF24",
                      fontSize: 38,
                      fontWeight: 900,
                      fontFamily: FONT_MONO,
                    }}
                  >
                    {Math.round(memProgress)} MB
                  </span>
                </div>
              </div>
              <div
                style={{
                  height: 18,
                  borderRadius: 999,
                  background: "rgba(15, 23, 42, 0.92)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, (memProgress / 330) * 100)}%`,
                    height: "100%",
                    borderRadius: 999,
                    background:
                      "linear-gradient(90deg, #F59E0B 0%, #EF4444 65%, #E11D48 100%)",
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 16,
                  display: "flex",
                  justifyContent: "space-between",
                  color: "#94A3B8",
                  fontSize: 20,
                  fontWeight: 600,
                }}
              >
                <span>× 挡住全屏游戏和视频</span>
                <span>× 打字听歌零互动</span>
                <span>× 丑陋原生右键菜单</span>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE 2: HERO REVEAL */}
      {isReveal && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* Floating Left Lovely (NAVELY) */}
          <div
            style={{
              position: "absolute",
              left: 64,
              bottom: 52,
              transform: `scale(${sidePetLeft}) translateY(${Math.round(
                Math.sin(rf * 0.08) * 10,
              )}px)`,
              opacity: sidePetLeft,
              filter: "drop-shadow(0 24px 36px rgba(108, 196, 238, 0.35))",
            }}
          >
            <SpritePet petId="navely" action="waving" scale={1.32} />
          </div>

          {/* Floating Right Lovely (TZUVELY) */}
          <div
            style={{
              position: "absolute",
              right: 64,
              bottom: 52,
              transform: `scale(${sidePetRight}) translateY(${Math.round(
                Math.cos(rf * 0.08) * 10,
              )}px)`,
              opacity: sidePetRight,
              filter: "drop-shadow(0 24px 36px rgba(236, 82, 139, 0.32))",
            }}
          >
            <SpritePet petId="tzuvely" action="waving" scale={1.32} frameOffset={18} />
          </div>

          {/* Center Hero Stack */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 24,
              zIndex: 2,
            }}
          >
            {/* New TWICE Brand App Icon with glossy sheen */}
            <div
              style={{
                position: "relative",
                width: 224,
                height: 224,
                borderRadius: 52,
                transform: `scale(${iconSpring}) rotate(${interpolate(
                  iconSpring,
                  [0, 1],
                  [-10, 0],
                )}deg)`,
                boxShadow:
                  "0 30px 70px rgba(236, 82, 139, 0.34), 0 10px 24px rgba(255, 175, 123, 0.28)",
                overflow: "hidden",
              }}
            >
              <Img
                src={staticFile("logo.png")}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <div
                style={{
                  position: "absolute",
                  top: -40,
                  left: sheenX,
                  width: 90,
                  height: 320,
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,0.52), transparent)",
                  transform: "rotate(22deg)",
                }}
              />
            </div>

            {/* Product Name + Version Badge */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                transform: `translateY(${Math.round((1 - titleSpring) * 32)}px)`,
                opacity: titleSpring,
              }}
            >
              <span
                style={{
                  fontSize: 108,
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  background: `linear-gradient(120deg, ${COLORS.apricot} 0%, ${COLORS.neonMagenta} 55%, ${COLORS.skyBlue} 100%)`,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  lineHeight: 1.05,
                }}
              >
                TwicePal
              </span>
              <span
                style={{
                  padding: "8px 20px",
                  borderRadius: 999,
                  background: "rgba(255, 255, 255, 0.85)",
                  border: `2px solid ${COLORS.sakuraPink}`,
                  color: COLORS.neonMagenta,
                  fontSize: 28,
                  fontWeight: 800,
                  fontFamily: FONT_MONO,
                  boxShadow: "0 10px 24px rgba(249, 168, 201, 0.25)",
                }}
              >
                V2.1.3
              </span>
            </div>

            {/* Tagline */}
            <div
              style={{
                fontSize: 40,
                fontWeight: 700,
                color: COLORS.ink,
                transform: `translateY(${Math.round((1 - subSpring) * 24)}px)`,
                opacity: subSpring,
                letterSpacing: "0.02em",
              }}
            >
              有生命感的 TWICE 桌面伙伴 · 杏粉应援与马卡龙美学
            </div>

            {/* Feature Pills */}
            <div
              style={{
                display: "flex",
                gap: 16,
                marginTop: 12,
                transform: `translateY(${Math.round((1 - pillsSpring) * 24)}px)`,
                opacity: pillsSpring,
              }}
            >
              {heroPills.map((text, idx) => (
                <div
                  key={text}
                  style={{
                    padding: "12px 24px",
                    borderRadius: 999,
                    background: COLORS.glassBg,
                    border: `1.5px solid ${
                      idx % 2 === 0 ? COLORS.skyBlue : COLORS.sakuraPink
                    }`,
                    color: COLORS.ink,
                    fontSize: 22,
                    fontWeight: 600,
                    boxShadow: "0 12px 28px rgba(108, 196, 238, 0.14)",
                  }}
                >
                  {text}
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Flash Overlay */}
      {flashOpacity > 0 && (
        <AbsoluteFill
          style={{
            background: "#FFFFFF",
            opacity: flashOpacity,
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
