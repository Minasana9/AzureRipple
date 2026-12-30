import React from "react";
import { Composition } from "remotion";
import { TwicePalPromo, TOTAL_DURATION_FRAMES, FPS } from "./TwicePalPromo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="TwicePalPromo"
      component={TwicePalPromo}
      durationInFrames={TOTAL_DURATION_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};
