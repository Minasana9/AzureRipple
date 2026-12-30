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
 * Scene 5 (420 frames @ 60fps)
 * Dual Practical Superpowers:
 *   Left: Drag-and-Drop File Shelf (clean 1-line copy + animated file arc)
 *   Right: Dynamic animated Bilibili 4K / Game screen with scrolling danmaku,
 *          and the pet genuinely peeking & ducking into the right bezel edge!
 */
export const Scene5Productivity: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const leftCardSpring = spring({ frame: frame - 12, fps, config: SPRING_SMOOTH });
  const rightCardSpring = spring({ frame: frame - 22, fps, config: SPRING_SMOOTH });

  // Left: File drop animation (frames 42..145) -> Shelf open (frames 152..624)
  const dropProgress = interpolate(frame, [42, 145], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shelfSpring = spring({
    frame: frame - 152,
    fps,
    config: SPRING_BOUNCY,
  });

  // Right: Fullscreen window expansion (frames 110..440) -> pet ducks behind right edge, then hops back (440..624)
  const fsEnter = spring({
    frame: frame - 110,
    fps,
    config: SPRING_SMOOTH,
  });
  const fsExit = spring({
    frame: frame - 440,
    fps,
    config: SPRING_SMOOTH,
  });
  const isFullscreen = Math.max(0, fsEnter - fsExit);

  // Pet peeks slightly first, then smoothly slides right behind the screen edge!
  const petHideOffsetX = interpolate(
    isFullscreen,
    [0, 0.35, 1],
    [0, 42, 168],
  );
  const petHideRotate = interpolate(isFullscreen, [0, 0.5, 1], [0, -14, -22]);

  // Dynamic video timeline progress bar inside simulated screen
  const videoBarPct = interpolate(frame, [0, 624], [24, 82]);

  const danmakuItems = [
    { text: "画质太顶了！！", top: 44, speed: 3.1, offset: 0, color: "#FFFFFF" },
    { text: "23333333", top: 96, speed: 2.5, offset: 220, color: "#BAE6FD" },
    { text: "高能预警 ✦ 桌宠完全不挡画面", top: 148, speed: 2.8, offset: 90, color: "#FDE68A" },
  ];

  const files = [
    { name: "B站封面_4K.png", size: "仅记路径", color: COLORS.skyBlue },
    { name: "TwicePal字幕.srt", size: "0 磁盘占用", color: COLORS.neonMagenta },
    { name: "剪辑工程素材.zip", size: "一键拖出", color: "#F59E0B" },
  ];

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
          opacity: headerSpring,
          transform: `translateY(${Math.round((1 - headerSpring) * -24)}px)`,
        }}
      >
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
          04 / DESKTOP PRODUCTIVITY
        </div>
        <div
          style={{
            fontSize: 56,
            fontWeight: 900,
            color: COLORS.ink,
            letterSpacing: "-0.02em",
          }}
        >
          不止好看 · 真正提升效率的桌面双绝技
        </div>
      </div>

      {/* Dual Showcase Cards */}
      <div
        style={{
          zIndex: 2,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 36,
          flex: 1,
          marginTop: 28,
        }}
      >
        {/* LEFT CARD: FILE SHELF */}
        <div
          style={{
            borderRadius: 36,
            background: "rgba(255, 255, 255, 0.86)",
            border: `2px solid ${COLORS.skyBlue}66`,
            boxShadow: "0 24px 60px rgba(108, 196, 238, 0.16)",
            padding: 36,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden",
            transform: `translateY(${Math.round((1 - leftCardSpring) * 32)}px)`,
            opacity: leftCardSpring,
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                padding: "6px 16px",
                borderRadius: 999,
                background: COLORS.skySoft,
                color: "#0284C7",
                fontSize: 18,
                fontWeight: 800,
                marginBottom: 12,
              }}
            >
              DRAG & DROP · 临时文件暂存区
            </div>
            <div style={{ fontSize: 38, fontWeight: 900, color: COLORS.ink }}>
              拖给桌宠接住 · 随时再拖出
            </div>
            <div
              style={{
                marginTop: 10,
                fontSize: 22,
                color: COLORS.inkMuted,
                lineHeight: 1.5,
                fontWeight: 600,
              }}
            >
              不占额外硬盘，支持多选一键批量复制，随时拖进微信或剪映。
            </div>
          </div>

          {/* Interactive Drop Stage */}
          <div
            style={{
              flex: 1,
              marginTop: 24,
              borderRadius: 26,
              background:
                "linear-gradient(145deg, rgba(230,245,253,0.65), rgba(255,240,246,0.55))",
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 28px",
            }}
          >
            {dropProgress < 1 && (
              <div
                style={{
                  position: "absolute",
                  left: Math.round(interpolate(dropProgress, [0, 1], [36, 175])),
                  top: Math.round(
                    interpolate(dropProgress, [0, 0.5, 1], [54, 18, 155]),
                  ),
                  padding: "12px 20px",
                  borderRadius: 16,
                  background: "#FFFFFF",
                  border: `2px solid ${COLORS.skyBlue}`,
                  boxShadow: "0 14px 28px rgba(108, 196, 238, 0.28)",
                  fontSize: 20,
                  fontWeight: 800,
                  color: COLORS.ink,
                  transform: `scale(${interpolate(dropProgress, [0, 0.85, 1], [1, 1, 0.6])})`,
                  zIndex: 6,
                }}
              >
                📄 B站封面_4K.png
              </div>
            )}

            <div
              style={{
                transform: `scale(${
                  dropProgress > 0.85 && dropProgress < 1 ? 1.12 : 1
                })`,
              }}
            >
              <SpritePet
                petId="chaevely"
                action={frame > 145 ? "review" : "jumping"}
                scale={1.18}
              />
            </div>

            <div
              style={{
                width: 410,
                padding: 20,
                borderRadius: 24,
                background: "rgba(255, 255, 255, 0.95)",
                border: "1.5px solid rgba(108, 196, 238, 0.45)",
                boxShadow: "0 18px 40px rgba(21, 34, 56, 0.1)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
                transform: `scale(${shelfSpring}) translateX(${Math.round(
                  (1 - shelfSpring) * 28,
                )}px)`,
                opacity: shelfSpring,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 18,
                  fontWeight: 800,
                  color: COLORS.ink,
                }}
              >
                <span>📂 文件暂存区 (3)</span>
                <span style={{ color: COLORS.skyBlue }}>支持多选批量复制</span>
              </div>
              {files.map((f) => (
                <div
                  key={f.name}
                  style={{
                    padding: "11px 14px",
                    borderRadius: 14,
                    background: "#F8FBFF",
                    border: "1px solid #E2EEF9",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: COLORS.ink,
                    }}
                  >
                    {f.name}
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: f.color,
                    }}
                  >
                    {f.size}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT CARD: REAL DYNAMIC SCREEN + PET DUCKING BEHIND EDGE */}
        <div
          style={{
            borderRadius: 36,
            background: "rgba(255, 255, 255, 0.86)",
            border: `2px solid ${COLORS.sakuraPink}88`,
            boxShadow: "0 24px 60px rgba(249, 168, 201, 0.18)",
            padding: 36,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden",
            transform: `translateY(${Math.round((1 - rightCardSpring) * 32)}px)`,
            opacity: rightCardSpring,
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                padding: "6px 16px",
                borderRadius: 999,
                background: COLORS.sakuraSoft,
                color: COLORS.neonMagenta,
                fontSize: 18,
                fontWeight: 800,
                marginBottom: 12,
              }}
            >
              FULLSCREEN GUARD · 全屏自动躲猫猫
            </div>
            <div style={{ fontSize: 38, fontWeight: 900, color: COLORS.ink }}>
              打游戏 / 看剧全屏 · 绝不遮挡画面
            </div>
            <div
              style={{
                marginTop: 10,
                fontSize: 22,
                color: COLORS.inkMuted,
                lineHeight: 1.5,
                fontWeight: 600,
              }}
            >
              进入全屏自动藏到屏幕边上，退出全屏立刻回到你身边。
            </div>
          </div>

          {/* Simulated Desktop Monitor with Dynamic 4K Scene */}
          <div
            style={{
              flex: 1,
              marginTop: 24,
              borderRadius: 26,
              background:
                "linear-gradient(135deg, #DBEAFE 0%, #FCE7F3 100%)",
              position: "relative",
              overflow: "hidden",
              border: "4px solid #334155",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Dynamic Bilibili / Game Window expanding to 100% */}
            <div
              style={{
                width: `${Math.round(interpolate(isFullscreen, [0, 1], [74, 100]))}%`,
                height: `${Math.round(interpolate(isFullscreen, [0, 1], [70, 100]))}%`,
                borderRadius: Math.round(interpolate(isFullscreen, [0, 1], [16, 0])),
                background:
                  "linear-gradient(135deg, #0F172A 0%, #1E1B4B 45%, #3B0764 100%)",
                border:
                  isFullscreen > 0.8
                    ? "none"
                    : "2px solid rgba(255, 255, 255, 0.45)",
                position: "relative",
                overflow: "hidden",
                boxShadow: "0 20px 50px rgba(15, 23, 42, 0.4)",
              }}
            >
              {/* Animated Dynamic Stage Lights & Moving Horizon */}
              <div
                style={{
                  position: "absolute",
                  width: 340,
                  height: 340,
                  borderRadius: "50%",
                  left: Math.round(80 + Math.sin(frame * 0.05) * 90),
                  top: -80,
                  background:
                    "radial-gradient(circle, rgba(236,82,139,0.52) 0%, transparent 70%)",
                  filter: "blur(26px)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  width: 360,
                  height: 360,
                  borderRadius: "50%",
                  right: Math.round(40 + Math.cos(frame * 0.06) * 80),
                  bottom: -90,
                  background:
                    "radial-gradient(circle, rgba(56,189,248,0.48) 0%, transparent 70%)",
                  filter: "blur(26px)",
                }}
              />

              {/* Moving Synthwave Horizon Grid (gives real dynamic game/video motion) */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage:
                    "linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px)",
                  backgroundSize: "48px 48px",
                  backgroundPosition: `${Math.round((-frame * 1.4) % 48)}px ${Math.round((frame * 0.8) % 48)}px`,
                }}
              />

              {/* Top-Right 4K 60FPS Badge */}
              <div
                style={{
                  position: "absolute",
                  top: 16,
                  right: 18,
                  padding: "5px 12px",
                  borderRadius: 8,
                  background: "rgba(15, 23, 42, 0.72)",
                  border: "1px solid rgba(255,255,255,0.22)",
                  color: "#F8FAFC",
                  fontSize: 14,
                  fontWeight: 800,
                  fontFamily: FONT_MONO,
                }}
              >
                {isFullscreen > 0.5 ? "● FULLSCREEN 4K 60FPS" : "❐ 窗口播放"}
              </div>

              {/* Scrolling Bilibili Danmaku */}
              {danmakuItems.map((dm, idx) => {
                const x = 760 - ((frame * dm.speed + dm.offset) % 1050);
                return (
                  <div
                    key={idx}
                    style={{
                      position: "absolute",
                      top: dm.top,
                      left: Math.round(x),
                      color: dm.color,
                      fontSize: 20,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      textShadow: "0 2px 6px rgba(0,0,0,0.7)",
                      opacity: 0.9,
                    }}
                  >
                    {dm.text}
                  </div>
                );
              })}

              {/* Center Play Status Pill */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "52%",
                  transform: "translate(-50%, -50%)",
                  padding: "10px 24px",
                  borderRadius: 999,
                  background:
                    isFullscreen > 0.5
                      ? "rgba(16, 185, 129, 0.22)"
                      : "rgba(15, 23, 42, 0.65)",
                  border:
                    isFullscreen > 0.5
                      ? "1.5px solid #4ADE80"
                      : "1.5px solid rgba(255,255,255,0.28)",
                  color: isFullscreen > 0.5 ? "#86EFAC" : "#E2E8F0",
                  fontSize: 20,
                  fontWeight: 800,
                  whiteSpace: "nowrap",
                }}
              >
                {isFullscreen > 0.5
                  ? "✓ 全屏检测生效 · 桌宠已自动藏好"
                  : "♥ 桌面窗口模式 · 正常陪伴中"}
              </div>

              {/* Simulated Video Player Bottom Controls Bar */}
              <div
                style={{
                  position: "absolute",
                  left: 18,
                  right: 18,
                  bottom: 14,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <span style={{ color: "#FFFFFF", fontSize: 14, fontWeight: 800 }}>
                  ▶
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.24)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${videoBarPct}%`,
                      height: "100%",
                      borderRadius: 999,
                      background: `linear-gradient(90deg, ${COLORS.skyBlue}, ${COLORS.neonMagenta})`,
                    }}
                  />
                </div>
                <span
                  style={{
                    color: "#CBD5E1",
                    fontSize: 13,
                    fontFamily: FONT_MONO,
                  }}
                >
                  01:42 / 03:20
                </span>
              </div>
            </div>

            {/* Pet genuinely tucking & sliding behind the right screen edge */}
            <div
              style={{
                position: "absolute",
                right: 12,
                bottom: 18,
                transform: `translateX(${Math.round(petHideOffsetX)}px) rotate(${petHideRotate}deg)`,
                transformOrigin: "bottom right",
                filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.45))",
                zIndex: 10,
              }}
            >
              <SpritePet
                petId="davely"
                action={isFullscreen > 0.1 && isFullscreen < 0.9 ? "running-right" : "waving"}
                scale={0.86}
              />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
