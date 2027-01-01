import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Cherry, Cloud, Clover, Flower2, Heart, Moon, Snowflake, Star, Sun } from "lucide-react";
import { beds, members } from "../lib/lovelyHouse";
import type { Member } from "../lib/lovelyHouse";
import "../houseBed.css";

const linens = {
  navely: ["#78c8fa", Moon], jeongvely: ["#b2d876", Clover],
  movely: ["#ff9cc3", Heart], savely: ["#c2a0ed", Cloud],
  jively: ["#ffc058", Sun], mively: ["#76d7bd", Snowflake],
  davely: ["#ffecd3", Flower2], chaevely: ["#ff7d77", Cherry],
  tzuvely: ["#899cf1", Star],
} as const;

const sequence = [
  [1050, "rub", "正在揉眼睛", "Rubbing eyes"],
  [1950, "lift", "正在掀被子", "Lifting the quilt"],
  [2750, "hop", "正在下床", "Getting out of bed"],
  [4350, "tidy", "正在整理床铺", "Making the bed"],
] as const;

export const wakeSteps = sequence.map(step => step[0]);
export const wakeDuration = wakeSteps[wakeSteps.length - 1];

function Quilt({ slug }: {slug: Member}) {
  const id = useId();
  const [, Badge] = linens[slug];
  const outline = "M7 13 Q60 -1 113 13 C118 27 122 60 118 75 Q117 93 98 90 Q83 94 73 91 Q56 95 43 91 Q30 94 20 90 Q2 92 2 76 Q-1 42 7 13Z";
  return <svg className="bed-quilt" viewBox="0 0 120 94" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="white" stopOpacity=".58" />
        <stop offset=".28" stopColor="white" stopOpacity=".12" />
        <stop offset=".72" stopColor="#69264f" stopOpacity=".04" />
        <stop offset="1" stopColor="#491c49" stopOpacity=".46" />
      </linearGradient>
      <radialGradient id={id+"puff"} cx=".48" cy=".35" r=".64">
        <stop stopColor="white" stopOpacity=".2" />
        <stop offset=".6" stopColor="white" stopOpacity=".05" />
        <stop offset="1" stopColor="#431d43" stopOpacity=".24" />
      </radialGradient>
      <pattern id={id+"seams"} width="30" height="30" patternUnits="userSpaceOnUse">
        <rect width="30" height="30" fill={"url(#"+id+"puff)"} opacity=".4" />
        <path d="M0 15L15 0 30 15 15 30Z" fill="none" stroke="#682556" strokeOpacity=".19"/>
        <path d="M0 17L15 2 30 17 15 32Z" fill="none" stroke="white" strokeOpacity=".38"/>
      </pattern>
    </defs>
    <g stroke="#5a2648" strokeOpacity=".52" strokeWidth="1.7">
      <path d={outline} fill="currentColor" />
      <path d={outline} fill={"url(#"+id+"seams)"} />
      <path d={outline} fill={"url(#"+id+")"} />
    </g>
    <Badge x="45" y="35" width="30" height="30" stroke={slug === "davely" ? "#ad7962" : "#fff9ef"} strokeWidth="2" fill="#ffffff38" />
    <g className="quilt-cuff">
      <path d="M4 12Q5 0 22 4Q60 10 98 4Q114 0 116 12L113 23Q65 30 7 23Z" fill="currentColor" stroke="#71234b70" strokeWidth="2"/>
      <path d="M5 9Q60 18 115 9L113 22Q60 29 7 22Z" fill="#fff9e8ab"/>
      <path d="M7 17Q60 24 113 17" fill="none" stroke="#9b506e91" strokeDasharray="3 3"/>
    </g>
  </svg>;
}

interface BedProps {
  slug: Member;
  zh: boolean;
  selected: boolean;
  disabled: boolean;
  age?: number;
  covers?: "rumpled" | "smoothing";
  onClick: () => void;
  children: ReactNode;
}

// Each mattress owns its covers. Only the occupant changes depth as it climbs out.
export function HouseBed({slug, zh, selected, disabled, age, covers, onClick, children}: BedProps) {
  const index = members.indexOf(slug);
  const bed = beds[slug];
  const step = age === undefined || age < 0 ? undefined : sequence.find(([end]) => age < end);
  const phase = age === undefined ? "empty" : age < 0 ? "sleep" : step?.[1] ?? "up";
  const row = Math.floor(index / 3);
  const description = phase === "sleep" ? (zh ? "打瞌睡中，点击叫醒" : "Sleeping, click to wake")
    : step?.[zh ? 2 : 3];
  return <div className="house-bed" data-owner={slug} data-covers={phase === "empty" ? covers : undefined} data-phase={phase} data-front={bed.y > 60} style={{
    left: bed.x + "%", top: bed.y - 2 + "%", color: linens[slug][0],
    "--dream-x": [5.6, 50, 94][index % 3] + "%",
    "--dream-y": [6, 49, 92][row] + "%",
    "--pose-x": [5, 48, 91][index % 3] + "%",
    "--pose-y": [3, 48, 93][row] + "%",
    "--delay": -index * .73 + "s",
  } as CSSProperties}>
    <div className="bed-sheet" />
    <Quilt slug={slug} />
    {covers && <svg className="quilt-fold" viewBox="0 0 100 55" preserveAspectRatio="none" aria-hidden="true">
      <path d="M4 44 Q1 26 17 23 Q25 1 49 15 Q70 -3 86 19 Q104 26 95 46 Q69 36 55 48 Q34 37 4 44Z" fill="currentColor" stroke="#83395666" strokeWidth="2"/>
      <path d="M9 34 Q21 17 39 27 T72 20 Q83 17 93 30" fill="none" stroke="#fff2dd" strokeWidth="7"/>
      <path d="M18 43 Q30 29 45 42 M65 39 Q68 29 81 35" fill="none" stroke="#70335f40" strokeWidth="3"/>
    </svg>}
    {phase !== "empty" && <button type="button" className="bed-pet" data-member={slug}
      aria-label={slug.toUpperCase()} aria-description={description} aria-pressed={selected}
      onClick={onClick} disabled={disabled}>
      <span key={phase} className="bed-pose" aria-hidden="true">
        {phase === "sleep" && <><i className="bed-enter" /><i className="bed-dream" /></>}
        {phase === "rub" && <i className="bed-rub" />}
        {phase === "lift" && <i className="bed-lift" />}
        {phase === "tidy" && <i className="bed-back" />}
        {(phase === "hop" || phase === "up") && children}
      </span>
    </button>}
  </div>;
}
