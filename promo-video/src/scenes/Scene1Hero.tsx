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
  BUILT_IN_PETS,
  COLORS,
  FONT_MONO,
  FONT_SANS,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
} from "../theme";

/**
 * Scene 1 (00:00 - 00:05.0 | 300 frames @ 60fps)
 * 0..168 (2.8s): Pain-point hook with surging red memory bar (48 -> 171 -> 318 MB)
 * 168..300 (2.2s): Silky flash reveal -> TwicePal V2.1.5 Logo + all 9 Lovelys collective entrance
 */
export const Scene1Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const REVEAL_FRAME = 168;
  const isReveal = frame >= REVEAL_FRAME;

  // --- Phase 1: Pain-point Hook (2.8s generous reading time) ---
  const hookTitleSpring = spring({
    frame: frame - 4,
    fps,
    config: SPRING_SMOOTH,
  });

  // Dramatic surging memory bar: 48 MB -> 171 MB -> 318 MB
  const memProgress = interpolate(
    frame,
    [12, 74, 106, 144],
    [48, 171, 212, 318],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const isCritical = frame >= 106;
  const alertPulse = isCritical ? 0.55 + 0.45 * Math.sin(frame * 0.42) : 0;
  const shakeX =
    frame > 110 && frame < 152 ? Math.sin(frame * 1.9) * 4.5 : 0;
  const hookExitOpacity = interpolate(frame, [150, 166], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // --- Silky flash transition at frame 168 ---
  const flashOpacity = interpolate(
    frame,
    [162, 168, 184],
    [0, 0.9, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // --- Phase 2: Brand Reveal + All 9 Lovelys Parade (168..300) ---
  const rf = frame - REVEAL_FRAME;
  const iconSpring = spring({
    frame: rf - 3,
    fps,
    config: SPRING_BOUNCY,
  });
  const titleSpring = spring({
    frame: rf - 14,
    fps,
    config: SPRING_SMOOTH,
  });
  const subSpring = spring({
    frame: rf - 26,
    fps,
    config: SPRING_SMOOTH,
  });

  const sheenX = interpolate(rf, [20, 82], [-160, 340], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONT_SANS }}>
      {!isReveal ? (
        <Backdrop variant="dark" />
      ) : (
        <Backdrop variant="aurora" />
      )}

      {/* PHASE 1: PAIN POINT HOOK (2.8s) */}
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
              gap: 38,
              transform: `translateY(${Math.round((1 - hookTitleSpring) * 32)}px) scale(${interpolate(
                hookTitleSpring,
                [0, 1],
                [0.96, 1],
              )})`,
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
              {isCritical ? "⚠ 内存占用正在飙升" : "传统桌宠的日常痛点"}
            </div>

            <div
              style={{
                fontSize: 78,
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

            {/* Surging Red Memory Bar */}
            <div
              style={{
                width: 820,
                padding: "28px 36px",
                borderRadius: 28,
                background: "rgba(30, 41, 59, 0.86)",
                border: isCritical
                  ? `1.5px solid rgba(248, 113, 113, ${0.42 + alertPulse * 0.45})`
                  : "1.5px solid rgba(148, 163, 184, 0.25)",
                boxShadow: isCritical
                  ? `0 24px 64px rgba(239, 68, 68, ${0.2 + alertPulse * 0.18})`
                  : "0 24px 60px rgba(0,0,0,0.42)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginBottom: 18,
                }}
              >
                <span
                  style={{
                    color: "#CBD5E1",
                    fontSize: 24,
                    fontFamily: FONT_MONO,
                    fontWeight: 600,
                  }}
                >
                  legacy-desktop-pet.exe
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
                      fontSize: 40,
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
                  height: 20,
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
                      "linear-gradient(90deg, #F59E0B 0%, #EF4444 62%, #E11D48 100%)",
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 18,
                  display: "flex",
                  justifyContent: "space-between",
                  color: "#94A3B8",
                  fontSize: 21,
                  fontWeight: 600,
                }}
              >
                <span>× 挡住全屏游戏和视频</span>
                <span>× 打字听歌毫无反应</span>
                <span>× 占满内存还卡顿</span>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE 2: LOGO + ALL 9 LOVELYS COLLECTIVE DEBUT */}
      {isReveal && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-start",
            alignItems: "center",
            paddingTop: 108,
          }}
        >
          {/* Center Hero Stack */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 20,
              zIndex: 2,
            }}
          >
            {/* TWICE Brand App Icon with glossy sheen */}
            <div
              style={{
                position: "relative",
                width: 210,
                height: 210,
                borderRadius: 50,
                transform: `scale(${iconSpring}) rotate(${interpolate(
                  iconSpring,
                  [0, 1],
                  [-8, 0],
                )}deg)`,
                boxShadow:
                  "0 30px 70px rgba(236, 82, 139, 0.32), 0 10px 24px rgba(255, 175, 123, 0.28)",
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
                  width: 88,
                  height: 300,
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,0.52), transparent)",
                  transform: "rotate(22deg)",
                }}
              />
            </div>

            {/* Product Name + Version Pill */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                transform: `translateY(${Math.round((1 - titleSpring) * 28)}px) scale(${interpolate(
                  titleSpring,
                  [0, 1],
                  [0.95, 1],
                )})`,
                opacity: titleSpring,
              }}
            >
              <span
                style={{
                  fontSize: 106,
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
                  padding: "8px 22px",
                  borderRadius: 999,
                  background: "rgba(255, 255, 255, 0.88)",
                  border: `2px solid ${COLORS.sakuraPink}`,
                  color: COLORS.neonMagenta,
                  fontSize: 28,
                  fontWeight: 800,
                  fontFamily: FONT_MONO,
                  boxShadow: "0 10px 24px rgba(249, 168, 201, 0.25)",
                }}
              >
                V2.1.5
              </span>
            </div>

            {/* Clean 1-line human tagline */}
            <div
              style={{
                fontSize: 38,
                fontWeight: 700,
                color: COLORS.ink,
                transform: `translateY(${Math.round((1 - subSpring) * 22)}px)`,
                opacity: subSpring,
                letterSpacing: "0.02em",
              }}
            >
              轻盈灵动的 TWICE 桌面伙伴 · 9 只 Lovely 全员集结
            </div>
          </div>

          {/* All 9 Lovelys Collective Parade across bottom */}
          <div
            style={{
              position: "absolute",
              bottom: 88,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-end",
              gap: 14,
              zIndex: 3,
            }}
          >
            {BUILT_IN_PETS.map((pet, idx) => {
              const centerDist = Math.abs(idx - 4);
              const pop = spring({
                frame: rf - 18 - centerDist * 5,
                fps,
                config: SPRING_BOUNCY,
              });
              const bobY = Math.sin(rf * 0.11 + idx * 0.7) * 7;
              const archY = centerDist * centerDist * 2.2;

              return (
                <div
                  key={pet.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    transform: `translateY(${Math.round(
                      (1 - pop) * 70 + bobY + archY,
                    )}px) scale(${pop})`,
                    opacity: pop,
                    filter: `drop-shadow(0 16px 24px ${pet.accent}55)`,
                  }}
                >
                  <SpritePet
                    petId={pet.id}
                    action={idx % 2 === 0 ? "waving" : "running"}
                    scale={0.92}
                    frameOffset={idx * 13}
                  />
                  <div
                    style={{
                      marginTop: -6,
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: pet.accent,
                      boxShadow: `0 0 10px ${pet.accent}`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}

      {/* Silky White Flash Overlay */}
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
