import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { Scene1Hero } from "./scenes/Scene1Hero";
import { Scene2Roster } from "./scenes/Scene2Roster";
import { Scene3LivingEngine } from "./scenes/Scene3LivingEngine";
import { Scene4Interactions } from "./scenes/Scene4Interactions";
import { Scene5Productivity } from "./scenes/Scene5Productivity";
import { Scene6Outro } from "./scenes/Scene6Outro";

export const FPS = 60;

// Smooth 18-frame (0.3s) transitions
const T = 18;

// Individual scene durations (in frames @ 60fps)
const S1 = 420; // 7.0s (2.75s pain-point hook + 4.25s Hero reveal)
const S2 = 420; // 7.0s
const S3 = 660; // 11.0s
const S4 = 420; // 7.0s
const S5 = 420; // 7.0s
const S6 = 480; // 8.0s

// Total = 2820 - 90 = 2730 frames (45.5s @ 60fps)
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
          <Scene4Interactions />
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

      {/* Warm Lo-fi City Pop BGM bed (soft groove starts right at Logo reveal) */}
      <Audio src={staticFile("sounds/bgm-lofi.wav")} volume={0.42} />

      {/* Restrained, well-spaced SFX:
          - Character voices lowered to 28-32% and kept ONLY on 3 key hero beats
          - Gentle UI pop/tick sounds for subtle interactions */}
      <Sequence from={166} durationInFrames={70}>
        <Audio src={staticFile("sounds/yay.mp3")} volume={0.32} />
      </Sequence>

      <Sequence from={s2Start + 16} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.28} />
      </Sequence>

      <Sequence from={s3Start + 30} durationInFrames={12}>
        <Audio src={staticFile("sounds/ui-tick.wav")} volume={0.24} />
      </Sequence>
      <Sequence from={s3Start + 52} durationInFrames={12}>
        <Audio src={staticFile("sounds/ui-tick.wav")} volume={0.2} />
      </Sequence>

      {/* Big milestone: TWICE Aurora Glow Easter Egg */}
      <Sequence from={s3Start + 286} durationInFrames={75}>
        <Audio src={staticFile("sounds/wheee.mp3")} volume={0.3} />
      </Sequence>

      <Sequence from={s4Start + 36} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.26} />
      </Sequence>
      <Sequence from={s4Start + 246} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.28} />
      </Sequence>

      <Sequence from={s5Start + 132} durationInFrames={20}>
        <Audio src={staticFile("sounds/ui-pop.wav")} volume={0.26} />
      </Sequence>

      {/* Big milestone: Outro CTA reveal */}
      <Sequence from={s6Start + 60} durationInFrames={75}>
        <Audio src={staticFile("sounds/yay.mp3")} volume={0.3} />
      </Sequence>
    </AbsoluteFill>
  );
};
