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
 * Scene 6 (480 frames @ 60fps)
 * Tech Comparison + Memorable Emotional Hook ("让电脑桌面，从此有九份温柔陪伴")
 * + Hero GitHub CTA + Cute Pet Invitation Bubble + Bilibili 三连
 */
export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const topSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const barSpring = spring({ frame: frame - 18, fps, config: SPRING_SMOOTH });
  const ctaSpring = spring({ frame: frame - 55, fps, config: SPRING_BOUNCY });
  const hookSpring = spring({ frame: frame - 78, fps, config: SPRING_BOUNCY });

  const sanlian = [
    { icon: "👍", label: "点赞支持", color: "#00AEEC", delay: 105 },
    { icon: "🪙", label: "投币鼓励", color: "#FB7299", delay: 122 },
    { icon: "⭐", label: "收藏 + Star", color: "#F59E0B", delay: 139 },
  ];

  const techBadges = [
    "Tauri 2 + Rust 原生轻量",
    "单实例秒开 · 无闪烁启动",
    "应用内一键自动更新",
    "MIT 开源 · 纯本地零广告",
  ];

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT_SANS,
        padding: "52px 96px",
        justifyContent: "space-between",
      }}
    >
      <Backdrop variant="aurora" />

      {/* TOP: Performance & Architecture Comparison */}
      <div
        style={{
          zIndex: 2,
          display: "grid",
          gridTemplateColumns: "1.05fr 0.95fr",
          gap: 36,
          alignItems: "center",
          opacity: topSpring,
          transform: `translateY(${Math.round((1 - topSpring) * -22)}px)`,
        }}
      >
        <div
          style={{
            padding: "26px 34px",
            borderRadius: 30,
            background: "rgba(255, 255, 255, 0.88)",
            border: "2px solid rgba(255,255,255,0.96)",
            boxShadow: "0 20px 50px rgba(108, 196, 238, 0.16)",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div style={{ fontSize: 28, fontWeight: 900, color: COLORS.ink }}>
            原生轻量架构 · 彻底告别 Electron 臃肿
          </div>

          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 19,
                fontWeight: 700,
                color: COLORS.inkMuted,
                marginBottom: 8,
              }}
            >
              <span>传统 Electron 桌宠</span>
              <span style={{ color: "#EF4444", fontFamily: FONT_MONO }}>
                ~300 MB RAM
              </span>
            </div>
            <div
              style={{
                height: 15,
                borderRadius: 999,
                background: "#E2E8F0",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.round(barSpring * 92)}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #FCA5A5, #EF4444)",
                }}
              />
            </div>
          </div>

          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 19,
                fontWeight: 800,
                color: COLORS.ink,
                marginBottom: 8,
              }}
            >
              <span>TwicePal (Tauri 2 + Rust 原生)</span>
              <span style={{ color: "#10B981", fontFamily: FONT_MONO }}>
                极轻常驻 · 丝滑低占用
              </span>
            </div>
            <div
              style={{
                height: 15,
                borderRadius: 999,
                background: "#E2E8F0",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.round(barSpring * 18)}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${COLORS.skyBlue}, #10B981)`,
                }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
          }}
        >
          {techBadges.map((b, idx) => (
            <div
              key={b}
              style={{
                padding: "22px 20px",
                borderRadius: 24,
                background: "rgba(255, 255, 255, 0.86)",
                border: `2px solid ${
                  idx % 2 === 0 ? COLORS.skyBlue : COLORS.sakuraPink
                }66`,
                fontSize: 22,
                fontWeight: 800,
                color: COLORS.ink,
                textAlign: "center",
                boxShadow: "0 14px 32px rgba(21, 34, 56, 0.06)",
              }}
            >
              ✦ {b}
            </div>
          ))}
        </div>
      </div>

      {/* MEMORABLE SIGNATURE LINE + 9-MEMBER COLOR RIBBON */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
          opacity: hookSpring,
          transform: `translateY(${Math.round((1 - hookSpring) * 18)}px)`,
        }}
      >
        <div
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: COLORS.ink,
            letterSpacing: "0.03em",
          }}
        >
          「 让电脑桌面，从此有
          <span
            style={{
              background: `linear-gradient(120deg, ${COLORS.apricot}, ${COLORS.neonMagenta})`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {" "}
            九份温柔陪伴{" "}
          </span>
          」
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {BUILT_IN_PETS.map((p, idx) => {
            const dotY = Math.sin(frame * 0.14 + idx * 0.65) * 4;
            return (
              <span
                key={p.id}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  background: p.accent,
                  boxShadow: `0 0 12px ${p.accent}`,
                  transform: `translateY(${Math.round(dotY)}px)`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* CENTER HERO CTA */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "32px 52px",
          borderRadius: 40,
          background: "rgba(255, 255, 255, 0.94)",
          border: `2.5px solid ${COLORS.neonMagenta}55`,
          boxShadow: "0 28px 70px rgba(236, 82, 139, 0.22)",
          transform: `scale(${ctaSpring})`,
          opacity: ctaSpring,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <Img
            src={staticFile("logo.png")}
            style={{
              width: 132,
              height: 132,
              borderRadius: 32,
              boxShadow: "0 16px 36px rgba(236, 82, 139, 0.34)",
            }}
          />
          <div>
            <div
              style={{
                fontSize: 60,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                background: `linear-gradient(120deg, ${COLORS.apricot}, ${COLORS.neonMagenta})`,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                lineHeight: 1.1,
              }}
            >
              TwicePal V2.1.3
            </div>
            <div
              style={{
                marginTop: 8,
                fontSize: 28,
                fontWeight: 800,
                color: COLORS.ink,
                fontFamily: FONT_MONO,
              }}
            >
              github.com/Minasana9/TwicePal
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 21,
                color: COLORS.inkMuted,
                fontWeight: 600,
              }}
            >
              开源免费 · 解压即用 · 源码与安装包见评论区置顶！
            </div>
          </div>
        </div>

        {/* Cheering Pets Pair + Cute Speech Bubble Memory Hook */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              marginBottom: -8,
              padding: "8px 20px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #FFF5F8, #FFFFFF)",
              border: `1.5px solid ${COLORS.sakuraPink}`,
              color: COLORS.neonMagenta,
              fontSize: 19,
              fontWeight: 800,
              boxShadow: "0 8px 20px rgba(249, 168, 201, 0.28)",
              transform: `scale(${hookSpring})`,
              opacity: hookSpring,
            }}
          >
            评论区置顶，接我回家哦~ ♥
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <SpritePet petId="navely" action="waving" scale={0.92} />
            <SpritePet petId="savely" action="jumping" scale={0.92} frameOffset={15} />
          </div>
        </div>
      </div>

      {/* BOTTOM: Bilibili 三连 CTA */}
      <div
        style={{
          zIndex: 2,
          display: "flex",
          justifyContent: "center",
          gap: 32,
        }}
      >
        {sanlian.map((item) => {
          const s = spring({
            frame: frame - item.delay,
            fps,
            config: SPRING_BOUNCY,
          });
          const pulse =
            frame > item.delay + 25
              ? 1 + Math.sin((frame - item.delay) * 0.12) * 0.04
              : 1;
          return (
            <div
              key={item.label}
              style={{
                padding: "16px 40px",
                borderRadius: 999,
                background: "#FFFFFF",
                border: `2.5px solid ${item.color}`,
                boxShadow: `0 14px 32px ${item.color}33`,
                display: "flex",
                alignItems: "center",
                gap: 14,
                fontSize: 28,
                fontWeight: 900,
                color: COLORS.ink,
                transform: `scale(${s * pulse}) translateY(${Math.round(
                  interpolate(s, [0, 1], [30, 0]),
                )}px)`,
                opacity: s,
              }}
            >
              <span style={{ fontSize: 32 }}>{item.icon}</span>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
