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
 * Scene 4 (00:25.8 - 00:37.8 | 744 frames @ 60fps)
 * New v2.1.5 Signature Feature Showcase:
 *   Beat 1 (0..248):   Ctrl+C Copy -> NAVELY (#5AC4F0) squash-dip + Q-rebound + floating envelope & GET!
 *   Beat 2 (248..496): Ctrl+V Paste -> MOVELY (#F687A8) forward lean + micro-shake + flying paper & PASTE!
 *   Beat 3 (496..744): System Mute -> SAVELY (#A680E8) smooth dim/desaturate + slow breath + floating 🔇 静音中
 */
export const Scene4ShortcutsAndMute: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const beat: 1 | 2 | 3 = frame < 248 ? 1 : frame < 496 ? 2 : 3;
  const navely = BUILT_IN_PETS.find((p) => p.id === "navely")!;
  const movely = BUILT_IN_PETS.find((p) => p.id === "movely")!;
  const savely = BUILT_IN_PETS.find((p) => p.id === "savely")!;

  const activePet = beat === 1 ? navely : beat === 2 ? movely : savely;

  const headerSpring = spring({ frame: frame - 4, fps, config: SPRING_SMOOTH });
  const stageSpring = spring({ frame: frame - 10, fps, config: SPRING_SMOOTH });

  // --- Beat 1: Ctrl+C (triggers twice: frame 56 and frame 152 for crisp loop feel) ---
  const b1Local = frame;
  const copyTrigger = b1Local < 146 ? b1Local - 56 : b1Local - 152;
  const copyKeyDown =
    (b1Local >= 48 && b1Local <= 68) || (b1Local >= 144 && b1Local <= 164);

  // Q-elastic dip then spring rebound (0..72 frames = 1.2s)
  let copyTranslateY = 0;
  let copyScaleX = 1;
  let copyScaleY = 1;
  let copyRotate = 0;
  let copyBubbleOpacity = 0;
  let copyBubbleY = 20;
  let copyBubbleScale = 0.76;

  if (beat === 1 && copyTrigger >= 0 && copyTrigger <= 76) {
    copyTranslateY = interpolate(
      copyTrigger,
      [0, 10, 24, 38, 52, 72],
      [0, 16, -24, 6, -5, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyScaleX = interpolate(
      copyTrigger,
      [0, 10, 24, 38, 52, 72],
      [1, 1.12, 0.93, 1.04, 0.99, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyScaleY = interpolate(
      copyTrigger,
      [0, 10, 24, 38, 52, 72],
      [1, 0.86, 1.09, 0.96, 1.01, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyRotate = interpolate(
      copyTrigger,
      [0, 10, 24, 40, 72],
      [0, -1, -3, 1.5, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyBubbleOpacity = interpolate(
      copyTrigger,
      [0, 10, 52, 74],
      [0, 1, 0.96, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyBubbleY = interpolate(
      copyTrigger,
      [0, 14, 52, 74],
      [26, -18, -42, -68],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    copyBubbleScale = interpolate(
      copyTrigger,
      [0, 12, 24, 74],
      [0.72, 1.08, 1, 0.92],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
  }

  // --- Beat 2: Ctrl+V (triggers twice: frame 302 and frame 398) ---
  const b2Local = frame - 248;
  const pasteTrigger = b2Local < 146 ? b2Local - 54 : b2Local - 150;
  const pasteKeyDown =
    (b2Local >= 46 && b2Local <= 66) || (b2Local >= 142 && b2Local <= 162);

  let pasteTranslateX = 0;
  let pasteTranslateY = 0;
  let pasteRotate = 0;
  let pasteScaleX = 1;
  let pasteScaleY = 1;
  let pasteBubbleOpacity = 0;
  let pasteBubbleX = 0;
  let pasteBubbleY = 0;
  let pasteBubbleRotate = 0;
  let pasteBubbleScale = 0.76;

  if (beat === 2 && pasteTrigger >= 0 && pasteTrigger <= 74) {
    pasteTranslateX = interpolate(
      pasteTrigger,
      [0, 12, 22, 30, 42, 58, 72],
      [0, 12, 15, 18, 9, -3, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteTranslateY = interpolate(
      pasteTrigger,
      [0, 12, 30, 56, 72],
      [0, 6, 5, -2, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteRotate = interpolate(
      pasteTrigger,
      [0, 12, 20, 28, 38, 56, 72],
      [0, 6.5, 4.2, 8, 4.5, -1.2, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteScaleX = interpolate(
      pasteTrigger,
      [0, 12, 30, 72],
      [1, 1.05, 1.04, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteScaleY = interpolate(
      pasteTrigger,
      [0, 12, 30, 72],
      [1, 0.95, 0.96, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteBubbleOpacity = interpolate(
      pasteTrigger,
      [0, 12, 48, 72],
      [0, 1, 0.94, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteBubbleX = interpolate(
      pasteTrigger,
      [0, 16, 48, 72],
      [20, 92, 168, 225],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteBubbleY = interpolate(
      pasteTrigger,
      [0, 16, 48, 72],
      [24, -14, -56, -86],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteBubbleRotate = interpolate(
      pasteTrigger,
      [0, 16, 48, 72],
      [-10, 4, 10, 16],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    pasteBubbleScale = interpolate(
      pasteTrigger,
      [0, 14, 48, 72],
      [0.74, 1.08, 0.98, 0.86],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
  }

  // --- Beat 3: System Mute (496..744) ---
  // Smoothly mutes at b3Local=44, holds calmly, then smoothly unmutes at b3Local=196!
  const b3Local = frame - 496;
  const muteEnter = spring({
    frame: b3Local - 44,
    fps,
    config: SPRING_SMOOTH,
  });
  const muteExit = spring({
    frame: b3Local - 196,
    fps,
    config: SPRING_SMOOTH,
  });
  const muteAmount = beat === 3 ? Math.max(0, muteEnter - muteExit) : 0;
  const muteBreathY =
    beat === 3 ? Math.sin(b3Local * 0.055) * (5.5 * muteAmount) : 0;
  const muteBreathScale =
    beat === 3 ? 1 + Math.sin(b3Local * 0.055) * (0.016 * muteAmount) : 1;
  const muteBrightness = 1 - 0.1 * muteAmount;
  const muteSaturate = 1 - 0.28 * muteAmount;

  // Beat transition entrance spring
  const beatStartFrame = beat === 1 ? 0 : beat === 2 ? 248 : 496;
  const petEntrySpring = spring({
    frame: frame - beatStartFrame - 4,
    fps,
    config: SPRING_BOUNCY,
  });

  const beatCards = [
    {
      id: 1,
      badge: "CTRL + C",
      title: "复制一下，立刻接住",
      desc: "不干扰系统原功能，Q 弹回弹 + 头顶飘出应援色小信封",
      pet: navely,
    },
    {
      id: 2,
      badge: "CTRL + V",
      title: "粘贴送出，纸片飞出",
      desc: "轻微前倾微抖动，身侧弹出专属应援色 PASTE! 气泡",
      pet: movely,
    },
    {
      id: 3,
      badge: "SYSTEM MUTE",
      title: "系统一静音，乖乖安静",
      desc: "自动柔和降饱和、放慢呼吸，取消静音立刻恢复活力",
      pet: savely,
    },
  ] as const;

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT_SANS,
        padding: "56px 96px",
        justifyContent: "space-between",
      }}
    >
      <Backdrop variant="macaron" accentTint={activePet.accent} />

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
              color: activePet.accentText,
              letterSpacing: "0.14em",
              marginBottom: 8,
              fontFamily: FONT_MONO,
            }}
          >
            03 / SHORTCUTS & SYSTEM SYNC · NEW IN V2.1.5
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            复制、粘贴、静音 · 懂你每一次操作
          </div>
        </div>

        <div
          style={{
            padding: "12px 26px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.9)",
            border: `2px solid ${activePet.accent}`,
            color: activePet.accentText,
            fontSize: 22,
            fontWeight: 800,
            boxShadow: `0 12px 28px ${activePet.accentSoft}`,
          }}
        >
          ✦ 全程复用原精灵图 · 画风 100% 统一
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
        {/* LEFT: Interactive Frosted Showcase Stage */}
        <div
          style={{
            height: 670,
            borderRadius: 36,
            background:
              "linear-gradient(145deg, rgba(255,255,255,0.92), rgba(255,255,255,0.82))",
            border: `2.5px solid ${activePet.accent}88`,
            boxShadow: `0 28px 66px ${activePet.accentSoft}, 0 12px 32px rgba(21, 34, 56, 0.08)`,
            position: "relative",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Ambient member-colored glow behind pet */}
          <div
            style={{
              position: "absolute",
              width: 440,
              height: 440,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${activePet.accent}38 0%, transparent 72%)`,
              filter: "blur(32px)",
              opacity: beat === 3 ? 1 - muteAmount * 0.45 : 0.9,
            }}
          />

          {/* Top Interactive Trigger HUD */}
          <div
            style={{
              position: "absolute",
              top: 34,
              display: "flex",
              alignItems: "center",
              gap: 16,
              zIndex: 6,
            }}
          >
            {beat === 1 && (
              <>
                <Keycap label="Ctrl" pressed={copyKeyDown} accent={navely.accent} />
                <span style={{ fontSize: 28, fontWeight: 900, color: COLORS.inkMuted }}>
                  +
                </span>
                <Keycap label="C" pressed={copyKeyDown} accent={navely.accent} />
                <div
                  style={{
                    marginLeft: 14,
                    padding: "10px 22px",
                    borderRadius: 999,
                    background: copyKeyDown ? navely.accent : "rgba(255,255,255,0.9)",
                    border: `1.5px solid ${navely.accent}`,
                    color: copyKeyDown ? "#FFFFFF" : navely.accentText,
                    fontSize: 20,
                    fontWeight: 800,
                  }}
                >
                  {copyKeyDown ? "已复制！触发联动" : "任意窗口按下 Ctrl+C"}
                </div>
              </>
            )}

            {beat === 2 && (
              <>
                <Keycap label="Ctrl" pressed={pasteKeyDown} accent={movely.accent} />
                <span style={{ fontSize: 28, fontWeight: 900, color: COLORS.inkMuted }}>
                  +
                </span>
                <Keycap label="V" pressed={pasteKeyDown} accent={movely.accent} />
                <div
                  style={{
                    marginLeft: 14,
                    padding: "10px 22px",
                    borderRadius: 999,
                    background: pasteKeyDown ? movely.accent : "rgba(255,255,255,0.9)",
                    border: `1.5px solid ${movely.accent}`,
                    color: pasteKeyDown ? "#FFFFFF" : movely.accentText,
                    fontSize: 20,
                    fontWeight: 800,
                  }}
                >
                  {pasteKeyDown ? "已粘贴！纸片飞出" : "任意窗口按下 Ctrl+V"}
                </div>
              </>
            )}

            {beat === 3 && (
              <div
                style={{
                  padding: "14px 28px",
                  borderRadius: 24,
                  background: "rgba(255,255,255,0.94)",
                  border: `2px solid ${muteAmount > 0.5 ? savely.accent : "#CBD5E1"}`,
                  boxShadow: "0 14px 32px rgba(21, 34, 56, 0.1)",
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    background: muteAmount > 0.5 ? savely.accent : COLORS.skySoft,
                    color: muteAmount > 0.5 ? "#FFFFFF" : COLORS.ink,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                  }}
                >
                  {muteAmount > 0.5 ? "🔇" : "🔊"}
                </div>
                <div style={{ width: 220 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 17,
                      fontWeight: 800,
                      color: COLORS.ink,
                      marginBottom: 8,
                    }}
                  >
                    <span>Windows 系统音量</span>
                    <span style={{ color: muteAmount > 0.5 ? savely.accentText : "#10B981" }}>
                      {muteAmount > 0.5 ? "已静音" : "68%"}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 999,
                      background: "#E2E8F0",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round(interpolate(muteAmount, [0, 1], [68, 0]))}%`,
                        height: "100%",
                        borderRadius: 999,
                        background: savely.accent,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* PET STAGE + MEMBER-COLORED OVERLAYS */}
          <div
            style={{
              position: "relative",
              marginTop: 72,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* BEAT 1 OVERLAY: Floating Envelope + GET! */}
            {beat === 1 && copyBubbleOpacity > 0.01 && (
              <div
                style={{
                  position: "absolute",
                  top: -42,
                  left: "50%",
                  transform: `translate(-50%, ${Math.round(copyBubbleY)}px) scale(${copyBubbleScale})`,
                  opacity: copyBubbleOpacity,
                  zIndex: 8,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 22px 10px 16px",
                  borderRadius: 999,
                  border: `2.5px solid ${navely.accent}`,
                  background: "rgba(255,255,255,0.96)",
                  color: navely.accentText,
                  boxShadow: `0 14px 32px ${navely.accentSoft}`,
                  whiteSpace: "nowrap",
                }}
              >
                <svg width="28" height="28" viewBox="0 0 20 20" fill="none">
                  <rect
                    x="2.5"
                    y="4.5"
                    width="15"
                    height="11"
                    rx="2.4"
                    fill="#FFFFFF"
                    stroke={navely.accent}
                    strokeWidth="1.6"
                  />
                  <path
                    d="M3.5 6.2L10 10.8L16.5 6.2"
                    stroke={navely.accent}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span style={{ fontSize: 26, fontWeight: 900, letterSpacing: "0.04em" }}>
                  GET!
                </span>
              </div>
            )}

            {/* BEAT 2 OVERLAY: Flying Paper + PASTE! launching from chest/side */}
            {beat === 2 && pasteBubbleOpacity > 0.01 && (
              <div
                style={{
                  position: "absolute",
                  top: 66,
                  left: "54%",
                  transform: `translate(${Math.round(pasteBubbleX)}px, ${Math.round(
                    pasteBubbleY,
                  )}px) rotate(${pasteBubbleRotate}deg) scale(${pasteBubbleScale})`,
                  opacity: pasteBubbleOpacity,
                  zIndex: 8,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 22px 10px 16px",
                  borderRadius: 999,
                  border: `2.5px solid ${movely.accent}`,
                  background: "rgba(255,255,255,0.96)",
                  color: movely.accentText,
                  boxShadow: `0 14px 32px ${movely.accentSoft}`,
                  whiteSpace: "nowrap",
                }}
              >
                <svg width="28" height="28" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M4.2 3.2C4.2 2.65 4.65 2.2 5.2 2.2H12.2L15.8 5.8V16.8C15.8 17.35 15.35 17.8 14.8 17.8H5.2C4.65 17.8 4.2 17.35 4.2 16.8V3.2Z"
                    fill="#FFFFFF"
                    stroke={movely.accent}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M7 9.5H13M7 12.5H11"
                    stroke={movely.accent}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                <span style={{ fontSize: 26, fontWeight: 900, letterSpacing: "0.04em" }}>
                  PASTE!
                </span>
              </div>
            )}

            {/* BEAT 3 OVERLAY: Floating 🔇 静音中 Sticker beside ear */}
            {beat === 3 && muteAmount > 0.02 && (
              <div
                style={{
                  position: "absolute",
                  top: -22,
                  right: -46,
                  transform: `translateY(${Math.round(
                    (1 - muteAmount) * 14 + muteBreathY,
                  )}px) scale(${0.88 + muteAmount * 0.12})`,
                  opacity: muteAmount,
                  zIndex: 8,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 20px 10px 16px",
                  borderRadius: 999,
                  border: `2.5px solid ${savely.accent}`,
                  background: "rgba(255,255,255,0.94)",
                  color: savely.accentText,
                  boxShadow: `0 12px 28px ${savely.accentSoft}`,
                  whiteSpace: "nowrap",
                }}
              >
                <svg width="24" height="24" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M9.5 4.8L5.8 7.8H3.4C2.85 7.8 2.4 8.25 2.4 8.8V11.2C2.4 11.75 2.85 12.2 3.4 12.2H5.8L9.5 15.2C10.05 15.65 10.9 15.25 10.9 14.55V5.45C10.9 4.75 10.05 4.35 9.5 4.8Z"
                    fill={savely.accent}
                  />
                  <path
                    d="M13.6 7.8L17.4 11.6M17.4 7.8L13.6 11.6"
                    stroke={savely.accent}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
                <span style={{ fontSize: 22, fontWeight: 800 }}>静音中</span>
              </div>
            )}

            {/* PET BODY */}
            <div
              style={{
                transform:
                  beat === 1
                    ? `scale(${petEntrySpring * copyScaleX}, ${petEntrySpring * copyScaleY}) translateY(${Math.round(
                        copyTranslateY,
                      )}px) rotate(${copyRotate}deg)`
                    : beat === 2
                      ? `scale(${petEntrySpring * pasteScaleX}, ${petEntrySpring * pasteScaleY}) translate(${Math.round(
                          pasteTranslateX,
                        )}px, ${Math.round(pasteTranslateY)}px) rotate(${pasteRotate}deg)`
                      : `scale(${petEntrySpring * muteBreathScale}) translateY(${Math.round(
                          muteBreathY,
                        )}px)`,
                transformOrigin: "center bottom",
                filter:
                  beat === 3
                    ? `brightness(${muteBrightness}) saturate(${muteSaturate}) drop-shadow(0 22px 30px ${savely.accent}44)`
                    : `drop-shadow(0 24px 36px ${activePet.accent}52)`,
              }}
            >
              <SpritePet
                petId={activePet.id}
                action="idle"
                scale={1.68}
                speedMultiplier={beat === 3 ? 1 - muteAmount * 0.45 : 1}
              />
            </div>
          </div>

          {/* Bottom Member Color Tag */}
          <div
            style={{
              position: "absolute",
              bottom: 28,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 20px",
              borderRadius: 999,
              background: activePet.accentSoft,
              border: `1.5px solid ${activePet.accent}77`,
              color: activePet.accentText,
              fontSize: 19,
              fontWeight: 800,
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                background: activePet.accent,
              }}
            />
            <span>
              {activePet.name} 专属应援色 · {activePet.memberZh}
            </span>
          </div>
        </div>

        {/* RIGHT: 3 Clean Breathable Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {beatCards.map((card) => {
            const active = beat === card.id;
            return (
              <div
                key={card.id}
                style={{
                  padding: "30px 36px",
                  borderRadius: 30,
                  background: active
                    ? "rgba(255, 255, 255, 0.96)"
                    : "rgba(255, 255, 255, 0.56)",
                  border: active
                    ? `2.5px solid ${card.pet.accent}`
                    : "1.5px solid rgba(255, 255, 255, 0.85)",
                  boxShadow: active
                    ? `0 20px 44px ${card.pet.accentSoft}`
                    : "none",
                  transform: `scale(${active ? 1.02 : 0.98})`,
                  opacity: active ? 1 : 0.55,
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    padding: "5px 14px",
                    borderRadius: 999,
                    background: active ? card.pet.accentSoft : "#E2E8F0",
                    color: active ? card.pet.accentText : COLORS.inkMuted,
                    fontSize: 15,
                    fontWeight: 800,
                    fontFamily: FONT_MONO,
                    marginBottom: 12,
                  }}
                >
                  {card.badge}
                </div>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 900,
                    color: COLORS.ink,
                    marginBottom: 10,
                  }}
                >
                  {card.title}
                </div>
                <div
                  style={{
                    fontSize: 23,
                    color: COLORS.inkMuted,
                    lineHeight: 1.5,
                    fontWeight: 600,
                  }}
                >
                  {card.desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Keycap: React.FC<{
  label: string;
  pressed: boolean;
  accent: string;
}> = ({ label, pressed, accent }) => {
  return (
    <div
      style={{
        minWidth: label.length > 1 ? 104 : 74,
        height: 68,
        padding: "0 20px",
        borderRadius: 18,
        background: pressed
          ? `linear-gradient(145deg, ${accent}, ${accent}DD)`
          : "linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)",
        border: `2px solid ${pressed ? accent : "#CBD5E1"}`,
        boxShadow: pressed
          ? `0 2px 0 ${accent}, 0 8px 20px ${accent}55`
          : "0 6px 0 #CBD5E1, 0 12px 24px rgba(15, 23, 42, 0.1)",
        transform: `translateY(${pressed ? 4 : 0}px)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: pressed ? "#FFFFFF" : COLORS.ink,
        fontSize: 28,
        fontWeight: 900,
        fontFamily: FONT_MONO,
      }}
    >
      {label}
    </div>
  );
};
