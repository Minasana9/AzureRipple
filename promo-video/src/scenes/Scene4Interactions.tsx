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
  PET_ACTIONS,
  SPRING_BOUNCY,
  SPRING_SMOOTH,
  type PetActionId,
} from "../theme";

/**
 * Scene 4 (0:24.5 - 0:31.5 | 420 frames @ 60fps)
 * Click speech bubbles + 9-row action preview + Sky Blue / Sakura Pink Frosted Context Menu
 */
export const Scene4Interactions: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });

  // Cycle click bubbles: 0..120 waving, 120..240 jumping, 240..420 right-click frosted menu + review
  const step: 0 | 1 | 2 = frame < 125 ? 0 : frame < 245 ? 1 : 2;
  const activeAction: PetActionId =
    step === 0 ? "waving" : step === 1 ? "jumping" : "review";
  const bubbleText =
    step === 0
      ? "嗨呀~ 今天也在认真工作吗？"
      : step === 1
        ? "好耶！贴贴~ ♥"
        : "抱牌围观中…让我看看！";

  const bubbleSpring = spring({
    frame: step === 0 ? frame - 18 : step === 1 ? frame - 130 : frame - 252,
    fps,
    config: SPRING_BOUNCY,
  });

  // Frosted menu pops in at frame 245
  const menuSpring = spring({
    frame: frame - 245,
    fps,
    config: SPRING_BOUNCY,
  });

  // Smooth simulated cursor gliding to pet, clicking, then right-clicking
  const cursorX = interpolate(
    frame,
    [0, 35, 115, 130, 230, 248, 340],
    [1380, 560, 560, 585, 585, 620, 1280],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const cursorY = interpolate(
    frame,
    [0, 35, 115, 130, 230, 248, 340],
    [880, 590, 590, 565, 565, 580, 625],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const clickRippleFrame =
    frame >= 245 ? frame - 245 : frame >= 128 ? frame - 128 : frame - 35;
  const showRipple = clickRippleFrame >= 0 && clickRippleFrame < 26;

  const actionGrid: readonly { id: PetActionId; num: number; label: string }[] = [
    { id: "idle", num: 1, label: "待机" },
    { id: "running-right", num: 2, label: "向右跑" },
    { id: "running-left", num: 3, label: "向左跑" },
    { id: "waving", num: 4, label: "挥手" },
    { id: "jumping", num: 5, label: "跳跃" },
    { id: "failed", num: 6, label: "哭哭" },
    { id: "waiting", num: 7, label: "歪头" },
    { id: "running", num: 8, label: "干活" },
    { id: "review", num: 9, label: "抱牌" },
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
              color: COLORS.skyBlue,
              letterSpacing: "0.14em",
              marginBottom: 8,
              fontFamily: FONT_MONO,
            }}
          >
            03 / 9-ROW ANIMATIONS & FROSTED UI
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            9 行动作全覆盖 · 马卡龙毛玻璃右键菜单
          </div>
        </div>
        <div
          style={{
            padding: "12px 24px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.85)",
            border: `2px solid ${COLORS.sakuraPink}`,
            color: COLORS.ink,
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          ♪ 内置 TwicePal 专属 11 段互动音效包
        </div>
      </div>

      {/* Main Content */}
      <div
        style={{
          zIndex: 2,
          display: "grid",
          gridTemplateColumns: "1fr 1.05fr",
          gap: 56,
          alignItems: "center",
          flex: 1,
        }}
      >
        {/* LEFT: Interactive Pet + Speech Bubble */}
        <div
          style={{
            height: 650,
            borderRadius: 36,
            background: "rgba(255,255,255,0.78)",
            border: "2px solid rgba(255,255,255,0.95)",
            boxShadow: "0 24px 60px rgba(108, 196, 238, 0.16)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          {/* Speech Bubble */}
          <div
            style={{
              marginBottom: 24,
              padding: "18px 34px",
              borderRadius: 28,
              background:
                "linear-gradient(135deg, rgba(255,255,255,0.98), rgba(255,240,246,0.96))",
              border: `2px solid ${COLORS.sakuraPink}`,
              boxShadow: "0 16px 36px rgba(249, 168, 201, 0.3)",
              fontSize: 30,
              fontWeight: 800,
              color: COLORS.ink,
              transform: `scale(${bubbleSpring}) translateY(${Math.round(
                (1 - bubbleSpring) * 18,
              )}px)`,
              opacity: bubbleSpring,
            }}
          >
            {bubbleText}
          </div>

          <div
            style={{
              filter: "drop-shadow(0 26px 34px rgba(108, 196, 238, 0.3))",
            }}
          >
            <SpritePet petId="jively" action={activeAction} scale={1.75} />
          </div>

          <div
            style={{
              marginTop: 22,
              padding: "8px 22px",
              borderRadius: 999,
              background: COLORS.skySoft,
              color: COLORS.ink,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            当前动作：{PET_ACTIONS[activeAction].labelZh}（第{" "}
            {PET_ACTIONS[activeAction].row + 1} 行）
          </div>
        </div>

        {/* RIGHT: Authentic Sky Blue + Sakura Pink Frosted Context Menu */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: 560,
              padding: "28px 30px",
              borderRadius: 32,
              background:
                "linear-gradient(150deg, rgba(235, 248, 255, 0.94) 0%, rgba(255, 255, 255, 0.95) 50%, rgba(255, 240, 247, 0.94) 100%)",
              border: "2px solid rgba(255, 255, 255, 0.98)",
              boxShadow:
                "0 28px 65px rgba(108, 196, 238, 0.24), 0 8px 24px rgba(249, 168, 201, 0.22)",
              transform: `scale(${
                frame < 245 ? 0.94 : interpolate(menuSpring, [0, 1], [0.88, 1])
              })`,
              opacity: frame < 245 ? 0.78 : 1,
            }}
          >
            {/* Menu Brand Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: 18,
                borderBottom: "1.5px solid rgba(108, 196, 238, 0.2)",
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <Img
                  src={staticFile("logo.png")}
                  style={{ width: 42, height: 42, borderRadius: 11 }}
                />
                <div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 900,
                      color: COLORS.ink,
                    }}
                  >
                    TwicePal 快捷浮窗菜单
                  </div>
                  <div style={{ fontSize: 16, color: COLORS.inkMuted }}>
                    告别丑陋 Win32 白框 · 桌宠 & 托盘风格统一
                  </div>
                </div>
              </div>
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  background: `${COLORS.skyBlue}22`,
                  color: "#0284C7",
                  fontSize: 16,
                  fontWeight: 800,
                }}
              >
                置顶避让
              </span>
            </div>

            {/* 3x3 Action Preview Grid */}
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: COLORS.inkMuted,
                marginBottom: 12,
              }}
            >
              九宫格动作预览（拖拽时依然保持当前动作）
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 12,
              }}
            >
              {actionGrid.map((item) => {
                const isSelected = item.id === activeAction;
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: "14px 12px",
                      borderRadius: 16,
                      background: isSelected
                        ? `linear-gradient(135deg, ${COLORS.skyBlue}, ${COLORS.sakuraPink})`
                        : "rgba(255, 255, 255, 0.85)",
                      color: isSelected ? "#FFFFFF" : COLORS.ink,
                      border: isSelected
                        ? "1.5px solid transparent"
                        : "1.5px solid rgba(108, 196, 238, 0.25)",
                      fontSize: 19,
                      fontWeight: 800,
                      textAlign: "center",
                      boxShadow: isSelected
                        ? "0 10px 22px rgba(108, 196, 238, 0.35)"
                        : "none",
                    }}
                  >
                    {item.num}. {item.label}
                  </div>
                );
              })}
            </div>

            {/* Menu Footer Actions */}
            <div
              style={{
                marginTop: 20,
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <div
                style={{
                  padding: "13px 16px",
                  borderRadius: 16,
                  background: "rgba(108, 196, 238, 0.14)",
                  color: COLORS.ink,
                  fontSize: 19,
                  fontWeight: 700,
                  textAlign: "center",
                }}
              >
                ⇄ 一键切换宠物
              </div>
              <div
                style={{
                  padding: "13px 16px",
                  borderRadius: 16,
                  background: "rgba(249, 168, 201, 0.18)",
                  color: COLORS.ink,
                  fontSize: 19,
                  fontWeight: 700,
                  textAlign: "center",
                }}
              >
                📂 打开文件暂存区
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Simulated Smooth Spring Cursor + Click Ripple */}
      <div
        style={{
          position: "absolute",
          left: Math.round(cursorX),
          top: Math.round(cursorY),
          zIndex: 20,
          pointerEvents: "none",
        }}
      >
        {showRipple && (
          <div
            style={{
              position: "absolute",
              left: -26,
              top: -26,
              width: 56,
              height: 56,
              borderRadius: "50%",
              border: `3.5px solid ${COLORS.neonMagenta}`,
              transform: `scale(${interpolate(clickRippleFrame, [0, 26], [0.4, 1.9])})`,
              opacity: interpolate(clickRippleFrame, [0, 26], [0.9, 0]),
            }}
          />
        )}
        <svg width="36" height="42" viewBox="0 0 28 34" fill="none">
          <path
            d="M3 2L24 18.5L14.5 20.5L19 30.5L14.5 32.5L10 22.5L3 28V2Z"
            fill="#152238"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </AbsoluteFill>
  );
};
