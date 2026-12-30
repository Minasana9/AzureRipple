import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Scene1Hero } from "./scenes/Scene1Hero";
import { Scene2Roster } from "./scenes/Scene2Roster";
import { Scene3LivingEngine } from "./scenes/Scene3LivingEngine";
import { Scene4ShortcutsAndMute } from "./scenes/Scene4ShortcutsAndMute";
import { Scene5Productivity } from "./scenes/Scene5Productivity";
import { Scene6Outro } from "./scenes/Scene6Outro";

export const FPS = 60;

// Silky 24-frame (0.4s) transition overlap between scenes
const T = 24;

// Individual scene durations (in frames @ 60fps)
const S1 = 300; // 5.0s  (00:00.0 - 00:04.6: 2.8s pain-point hook + Logo & 9 Lovelys debut)
const S2 = 600; // 10.0s (00:04.6 - 00:14.2: 9 Lovelys + member support color themes)
const S3 = 720; // 12.0s (00:14.2 - 00:25.8: Typing rhythm + TWICE music aurora + sleepy mode)
const S4 = 744; // 12.4s (00:25.8 - 00:37.8: Ctrl+C / Ctrl+V / System Mute v2.1.5 showcase)
const S5 = 624; // 10.4s (00:37.8 - 00:47.8: Drag-and-drop file shelf + dynamic fullscreen dodge)
const S6 = 642; // 10.7s (00:47.8 - 00:58.5: V2.1.5 CTA, GitHub, and Bilibili 三连)

// Total = 3630 - 120 = 3510 frames (58.5s @ 60fps)
export const TOTAL_DURATION_FRAMES = S1 + S2 + S3 + S4 + S5 + S6 - 5 * T;

export const TwicePalPromo: React.FC = () => {
  const s2Start = S1 - T;
  const s3Start = s2Start + S2 - T;
  const s4Start = s3Start + S3 - T;
  const s5Start = s4Start + S4 - T;
  const s6Start = s5Start + S5 - T;

  return (
    <AbsoluteFill style={{ backgroundColor: "#F5FAFE" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={S1}>
          <Scene1Hero />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: T })}
        />

        <TransitionSeries.Sequence durationInFrames={S2}>
          <Scene2Roster />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: T })}
        />

        <TransitionSeries.Sequence durationInFrames={S3}>
          <Scene3LivingEngine />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: T })}
        />

        <TransitionSeries.Sequence durationInFrames={S4}>
          <Scene4ShortcutsAndMute />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: T })}
        />

        <TransitionSeries.Sequence durationInFrames={S5}>
          <Scene5Productivity />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: T })}
        />

        <TransitionSeries.Sequence durationInFrames={S6}>
          <Scene6Outro />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {/* Low-volume warm Lo-fi City Pop BGM bed (60s) */}
      <Audio src={staticFile("sounds/bgm-lofi.wav")} volume={0.38} />

      {/* Restrained, tasteful SFX:
          - Character voices kept at 30-32% ONLY on 4 major hero beats
          - Soft bubble/click UI SFX on intermediate interactions */}

      {/* 1. Logo & 9 Lovelys debut */}
      <Sequence from={168} durationInFrames={70}>
        <Audio src={staticFile("sounds/yay.mp3")} volume={0.32} />
      </Sequence>

      {/* 2. Scene 2 roster spotlight soft pop */}
      <Sequence from={s2Start + 76} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.24} />
      </Sequence>

      {/* 3. Scene 3 typing soft key ticks + TWICE Aurora hero milestone */}
      <Sequence from={s3Start + 36} durationInFrames={12}>
        <Audio src={staticFile("sounds/ui-tick.wav")} volume={0.22} />
      </Sequence>
      <Sequence from={s3Start + 62} durationInFrames={12}>
        <Audio src={staticFile("sounds/ui-tick.wav")} volume={0.2} />
      </Sequence>
      <Sequence from={s3Start + 310} durationInFrames={75}>
        <Audio src={staticFile("sounds/wheee.mp3")} volume={0.3} />
      </Sequence>

      {/* 4. Scene 4: Ctrl+C hero chirp + Ctrl+V soft pop + Mute soft click */}
      <Sequence from={s4Start + 56} durationInFrames={65}>
        <Audio src={staticFile("sounds/peek.mp3")} volume={0.32} />
      </Sequence>
      <Sequence from={s4Start + 152} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.24} />
      </Sequence>
      <Sequence from={s4Start + 302} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.26} />
      </Sequence>
      <Sequence from={s4Start + 398} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.22} />
      </Sequence>
      <Sequence from={s4Start + 540} durationInFrames={12}>
        <Audio src={staticFile("sounds/ui-tick.wav")} volume={0.24} />
      </Sequence>

      {/* 5. Scene 5: File catch soft pop */}
      <Sequence from={s5Start + 150} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.26} />
      </Sequence>

      {/* 6. Scene 6: Outro CTA hero chirp + 三连 soft pops */}
      <Sequence from={s6Start + 64} durationInFrames={75}>
        <Audio src={staticFile("sounds/yay.mp3")} volume={0.3} />
      </Sequence>
      <Sequence from={s6Start + 112} durationInFrames={16}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.22} />
      </Sequence>
      <Sequence from={s6Start + 130} durationInFrames={16}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.22} />
      </Sequence>
      <Sequence from={s6Start + 148} durationInFrames={16}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.22} />
      </Sequence>
    </AbsoluteFill>
  );
};
