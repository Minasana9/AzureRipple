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
  COLORS,
  FONT_MONO,
  FONT_SANS,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
} from "../theme";

/**
 * Scene 3 (00:14.2 - 00:25.8 | 720 frames @ 60fps)
 * Living Daily Interactions:
 *   Beat 1 (0..240): Typing rhythm & frosted desk
 *   Beat 2 (240..510): Music vibe + TWICE Aurora Glow Easter Egg
 *   Beat 3 (510..720): Idle sleepy mode with floating Zzz
 */
export const Scene3LivingEngine: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const beat: 1 | 2 | 3 = frame < 240 ? 1 : frame < 510 ? 2 : 3;
  const isTwiceSong = frame >= 310 && frame < 510;

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const stageSpring = spring({ frame: frame - 12, fps, config: SPRING_SMOOTH });

  // Beat 1: Typing physics
  const typingPulse = Math.floor(frame / 7);
  const leftKeyActive = beat === 1 && typingPulse % 2 === 0;
  const rightKeyActive = beat === 1 && typingPulse % 2 === 1;
  const typingBounceY = beat === 1 ? (typingPulse % 2 === 0 ? -9 : -3) : 0;
  const typingTilt = beat === 1 ? (typingPulse % 2 === 0 ? -3.5 : 3.5) : 0;
  const typedText = "今天也要元气满满地写代码 & 听歌~";
  const visibleChars = Math.min(
    typedText.length,
    Math.floor(
      interpolate(frame, [20, 200], [0, typedText.length], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }),
    ),
  );

  // Beat 2: Music & TWICE Aurora physics
  const auroraSpring = spring({
    frame: frame - 310,
    fps,
    config: SPRING_BOUNCY,
  });
  const musicSwayX = beat === 2 ? Math.sin(frame * 0.16) * 14 : 0;
  const musicBounceY =
    beat === 2 ? -Math.abs(Math.sin(frame * 0.16)) * (isTwiceSong ? 22 : 12) : 0;
  const clickCounter = Math.round(
    interpolate(frame, [250, 480], [124, 256], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  // Beat 3: Sleepy physics
  const sleepSpring = spring({
    frame: frame - 515,
    fps,
    config: SPRING_SMOOTH,
  });
  const breathScaleY = beat === 3 ? 1 + Math.sin(frame * 0.08) * 0.035 : 1;

  const beatTabs = [
    {
      id: 1,
      title: "敲键盘，陪你一起打字",
      desc: "自动跟上你的打字节奏，迷你小书桌随时就位",
    },
    {
      id: 2,
      title: "听歌摇摆，TWICE 专属彩蛋",
      desc: "网易云 / QQ音乐 / B站全识别，放 TWICE 歌触发极光应援",
    },
    {
      id: 3,
      title: "久不动，自己打个小盹",
      desc: "挂机自动犯困飘出 z z Z，悬停还能看今日亲密度",
    },
  ] as const;

  const floatingParticles = [
    { glyph: "♪", x: -110, delay: 0, color: COLORS.apricot },
    { glyph: "♥", x: 96, delay: 12, color: COLORS.neonMagenta },
    { glyph: "✦", x: -58, delay: 24, color: COLORS.skyBlue },
    { glyph: "♪", x: 124, delay: 36, color: COLORS.sakuraPink },
    { glyph: "♥", x: -135, delay: 48, color: COLORS.neonMagenta },
  ];

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT_SANS,
        padding: "56px 96px",
        justifyContent: "space-between",
      }}
    >
      <Backdrop variant={isTwiceSong ? "aurora" : "macaron"} />

      {/* Header */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          opacity: headerSpring,
          transform: `translateY(${Math.round((1 - headerSpring) * -24)}px)`,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: COLORS.neonMagenta,
              letterSpacing: "0.14em",
              marginBottom: 8,
              fontFamily: FONT_MONO,
            }}
          >
            02 / LIVING COMPANION
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            会敲字、会听歌应援、也会犯困的「活体」桌宠
          </div>
        </div>
      </div>

      {/* Main Split Stage */}
      <div
        style={{
          zIndex: 2,
          display: "grid",
          gridTemplateColumns: "1.12fr 0.88fr",
          gap: 48,
          alignItems: "center",
          flex: 1,
          marginTop: 28,
          marginBottom: 24,
          opacity: stageSpring,
          transform: `scale(${interpolate(stageSpring, [0, 1], [0.96, 1])})`,
        }}
      >
        {/* LEFT: Interactive Showcase Card */}
        <div
          style={{
            height: 670,
            borderRadius: 36,
            background: isTwiceSong
              ? "linear-gradient(145deg, rgba(255,244,236,0.92), rgba(255,235,245,0.94))"
              : "rgba(255, 255, 255, 0.84)",
            border: isTwiceSong
              ? `2.5px solid ${COLORS.neonMagenta}77`
              : "2px solid rgba(255,255,255,0.95)",
            boxShadow: isTwiceSong
              ? "0 30px 70px rgba(236, 82, 139, 0.25)"
              : "0 24px 60px rgba(108, 196, 238, 0.18)",
            position: "relative",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* TWICE AURORA GLOW */}
          {isTwiceSong && (
            <div
              style={{
                position: "absolute",
                width: 470,
                height: 470,
                borderRadius: "50%",
                background: `conic-gradient(from ${frame * 3}deg, ${COLORS.apricot}, ${COLORS.neonMagenta}, ${COLORS.sakuraPink}, ${COLORS.skyBlue}, ${COLORS.apricot})`,
                filter: "blur(55px)",
                opacity: auroraSpring * 0.58,
                transform: `scale(${0.85 + Math.sin(frame * 0.12) * 0.08})`,
              }}
            />
          )}

          {/* Top Status HUD inside stage */}
          {beat === 1 && (
            <div
              style={{
                position: "absolute",
                top: 32,
                left: 36,
                right: 36,
                padding: "16px 26px",
                borderRadius: 20,
                background: "rgba(15, 23, 42, 0.9)",
                color: "#E2E8F0",
                fontSize: 23,
                fontWeight: 600,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 14px 30px rgba(15, 23, 42, 0.18)",
              }}
            >
              <span>
                <span style={{ color: COLORS.skyBlue, marginRight: 10 }}>⌨</span>
                {typedText.slice(0, visibleChars)}
                <span
                  style={{
                    display: "inline-block",
                    width: 3,
                    height: 24,
                    background: COLORS.sakuraPink,
                    marginLeft: 4,
                    verticalAlign: "middle",
                    opacity: frame % 20 < 10 ? 1 : 0,
                  }}
                />
              </span>
              <span
                style={{
                  color: "#4ADE80",
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                ● 节拍同步中
              </span>
            </div>
          )}

          {beat === 2 && (
            <div
              style={{
                position: "absolute",
                top: 32,
                left: 36,
                right: 36,
                padding: "18px 26px",
                borderRadius: 24,
                background: isTwiceSong
                  ? `linear-gradient(120deg, ${COLORS.apricot}E8, ${COLORS.neonMagenta}E8)`
                  : "rgba(255, 255, 255, 0.94)",
                color: isTwiceSong ? "#FFFFFF" : COLORS.ink,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: isTwiceSong
                  ? "0 18px 40px rgba(236, 82, 139, 0.35)"
                  : "0 12px 28px rgba(108, 196, 238, 0.16)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    background: isTwiceSong
                      ? "rgba(255,255,255,0.24)"
                      : COLORS.skySoft,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 28,
                    fontWeight: 900,
                  }}
                >
                  ♪
                </div>
                <div>
                  <div style={{ fontSize: 26, fontWeight: 900 }}>
                    {isTwiceSong ? "FANCY — TWICE" : "轻音乐 · 专注模式"}
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      opacity: 0.9,
                      fontWeight: 600,
                    }}
                  >
                    {isTwiceSong
                      ? "★ 识别到 TWICE 歌曲 · 专属极光应援已开启！"
                      : "网易云 / QQ音乐 / B站 实时跟随律动"}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 36 }}>
                {[0, 1, 2, 3, 4].map((bar) => {
                  const h =
                    10 +
                    Math.abs(Math.sin(frame * 0.22 + bar * 1.1)) *
                      (isTwiceSong ? 26 : 16);
                  return (
                    <div
                      key={bar}
                      style={{
                        width: 6,
                        height: Math.round(h),
                        borderRadius: 999,
                        background: isTwiceSong ? "#FFFFFF" : COLORS.skyBlue,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {beat === 3 && (
            <div
              style={{
                position: "absolute",
                top: 32,
                padding: "12px 26px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.9)",
                border: `1.5px solid ${COLORS.skyBlue}66`,
                color: COLORS.inkMuted,
                fontSize: 22,
                fontWeight: 700,
                opacity: sleepSpring,
              }}
            >
              ☾ 长时间无操作 · 自动进入打盹陪伴模式
            </div>
          )}

          {/* Hover Stats Bubble (Beat 2) */}
          {beat === 2 && (
            <div
              style={{
                position: "absolute",
                top: 132,
                padding: "10px 22px",
                borderRadius: 999,
                background: "rgba(255, 255, 255, 0.94)",
                border: `1.5px solid ${
                  isTwiceSong ? COLORS.neonMagenta : COLORS.skyBlue
                }`,
                boxShadow: "0 10px 24px rgba(21, 34, 56, 0.08)",
                display: "flex",
                alignItems: "center",
                gap: 18,
                fontSize: 20,
                fontWeight: 800,
                color: COLORS.ink,
                zIndex: 5,
              }}
            >
              <span style={{ color: COLORS.neonMagenta }}>♥ {clickCounter}</span>
              <span style={{ color: COLORS.skyBlue }}>
                ♪ {isTwiceSong ? "TWICE - FANCY" : "轻音乐 · 专注模式"}
              </span>
            </div>
          )}

          {/* Floating Particles */}
          {beat === 2 &&
            floatingParticles.map((p, idx) => {
              const pf = ((frame - 220 + p.delay * 3) % 72) / 72;
              const py = interpolate(pf, [0, 1], [60, -170]);
              const pop = interpolate(pf, [0, 0.2, 0.8, 1], [0, 1, 1, 0]);
              return (
                <div
                  key={idx}
                  style={{
                    position: "absolute",
                    fontSize: isTwiceSong ? 40 : 30,
                    fontWeight: 900,
                    color: p.color,
                    transform: `translate(${p.x}px, ${Math.round(py)}px)`,
                    opacity: pop,
                    zIndex: 4,
                  }}
                >
                  {p.glyph}
                </div>
              );
            })}

          {/* Sleepy Zzz */}
          {beat === 3 && (
            <div
              style={{
                position: "absolute",
                top: 165,
                right: 265,
                display: "flex",
                gap: 10,
                color: COLORS.skyBlue,
                fontWeight: 900,
                opacity: sleepSpring,
              }}
            >
              {["z", "z", "Z"].map((ch, idx) => {
                const floatY = Math.sin(frame * 0.09 + idx * 1.1) * 10;
                return (
                  <span
                    key={idx}
                    style={{
                      fontSize: 28 + idx * 12,
                      transform: `translateY(${Math.round(floatY - idx * 16)}px)`,
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          )}

          {/* PET SPRITE CENTERPIECE */}
          <div
            style={{
              position: "relative",
              zIndex: 3,
              marginTop: beat === 1 ? 30 : 65,
              transform: `translate(${Math.round(musicSwayX)}px, ${Math.round(
                typingBounceY + musicBounceY,
              )}px) rotate(${typingTilt}deg) scaleY(${breathScaleY})`,
              filter: isTwiceSong
                ? "drop-shadow(0 24px 36px rgba(236, 82, 139, 0.42))"
                : "drop-shadow(0 22px 30px rgba(108, 196, 238, 0.28))",
            }}
          >
            <SpritePet
              petId={beat === 1 ? "movely" : beat === 2 ? "savely" : "mively"}
              action={
                beat === 1
                  ? "running"
                  : beat === 2
                    ? isTwiceSong
                      ? "jumping"
                      : "waving"
                    : "waiting"
              }
              scale={1.58}
              speedMultiplier={isTwiceSong ? 1.35 : 1}
            />
          </div>

          {/* FROSTED TYPING DESK (Beat 1) */}
          {beat === 1 && (
            <div
              style={{
                zIndex: 4,
                marginTop: -42,
                transform: `translateY(${typingPulse % 2 === 0 ? 3 : 0}px)`,
              }}
            >
              <svg width="360" height="90" viewBox="0 0 120 30" fill="none">
                <path
                  d="M8 14C8 10.6863 10.6863 8 14 8H106C109.314 8 112 10.6863 112 14V21C112 24.3137 109.314 27 106 27H14C10.6863 27 8 24.3137 8 21V14Z"
                  fill="rgba(255, 255, 255, 0.88)"
                  stroke="rgba(108, 196, 238, 0.72)"
                  strokeWidth="1.4"
                />
                <rect
                  x="26"
                  y="12"
                  width="68"
                  height="11"
                  rx="3.5"
                  fill="rgba(232, 241, 250, 0.95)"
                  stroke="rgba(130, 165, 198, 0.45)"
                  strokeWidth="0.9"
                />
                <rect
                  x="31"
                  y="14.5"
                  width="11"
                  height="2.6"
                  rx="1"
                  fill={leftKeyActive ? COLORS.skyBlue : "#B8CFE5"}
                />
                <rect
                  x="44"
                  y="14.5"
                  width="11"
                  height="2.6"
                  rx="1"
                  fill={leftKeyActive ? COLORS.skyBlue : "#B8CFE5"}
                />
                <rect
                  x="65"
                  y="14.5"
                  width="11"
                  height="2.6"
                  rx="1"
                  fill={rightKeyActive ? COLORS.neonMagenta : "#B8CFE5"}
                />
                <rect
                  x="78"
                  y="14.5"
                  width="11"
                  height="2.6"
                  rx="1"
                  fill={rightKeyActive ? COLORS.neonMagenta : "#B8CFE5"}
                />
                <rect
                  x="43"
                  y="18.8"
                  width="34"
                  height="2.4"
                  rx="1.2"
                  fill="rgba(156, 178, 202, 0.65)"
                />
              </svg>
            </div>
          )}
        </div>

        {/* RIGHT: 3 Breathable Human-Readable Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {beatTabs.map((tab) => {
            const active = beat === tab.id;
            return (
              <div
                key={tab.id}
                style={{
                  padding: "32px 36px",
                  borderRadius: 30,
                  background: active
                    ? "rgba(255, 255, 255, 0.96)"
                    : "rgba(255, 255, 255, 0.56)",
                  border: active
                    ? `2.5px solid ${
                        tab.id === 2 && isTwiceSong
                          ? COLORS.neonMagenta
                          : COLORS.skyBlue
                      }`
                    : "1.5px solid rgba(255, 255, 255, 0.82)",
                  boxShadow: active
                    ? "0 20px 44px rgba(108, 196, 238, 0.18)"
                    : "none",
                  transform: `scale(${active ? 1.02 : 0.98})`,
                  opacity: active ? 1 : 0.58,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    marginBottom: 14,
                  }}
                >
                  <span
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 13,
                      background: active
                        ? `linear-gradient(135deg, ${COLORS.apricot}, ${COLORS.neonMagenta})`
                        : "#CBD5E1",
                      color: "#FFFFFF",
                      fontSize: 21,
                      fontWeight: 900,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: FONT_MONO,
                    }}
                  >
                    0{tab.id}
                  </span>
                  <span
                    style={{
                      fontSize: 32,
                      fontWeight: 900,
                      color: COLORS.ink,
                    }}
                  >
                    {tab.title}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: 24,
                    color: COLORS.inkMuted,
                    lineHeight: 1.5,
                    fontWeight: 600,
                  }}
                >
                  {tab.desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
