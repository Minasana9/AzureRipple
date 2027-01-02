import { useId } from "react";
import type { Member } from "../lib/lovelyHouse";

// Rear view. The bench, keys and sheet music belong to the panorama.
export function HousePianist() {
  const cream = useId();
  return <svg className="house-pianist" aria-hidden="true" viewBox="0 0 192 208"
    stroke="#856048" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"
    fill={`url(#${cream})`}>
    <defs>
      <linearGradient id={cream} x2="0" y2="1">
        <stop stopColor="#fffaf0" />
        <stop offset=".68" stopColor="#ffefdb" />
        <stop offset="1" stopColor="#f1cfb4" />
      </linearGradient>
    </defs>
    <ellipse cx="97" cy="190" rx="48" ry="6" fill="#834337" opacity=".24" stroke="none" />
    <g className="piano-head" style={{ transformOrigin: "96px 187px", animationDuration: "3.2s" }}>
      <path className="piano-left" d="M71 118 Q51 104 41 112 C27 124 46 135 66 134Z" />
      <path d="M73 101 C58 118 54 138 59 154
        C49 170 56 190 76 190 C91 190 99 181 111 184
        C128 192 149 184 141 170 Q137 163 126 162
        C137 149 130 123 117 110Z" />
      <path d="M102 178 Q112 161 126 162" fill="none" stroke="#b58a6b" strokeWidth="2" />
      <path className="piano-right" d="M112 128 C132 125 140 109 151 110
        C163 112 158 127 147 133 Q136 140 121 141" />
      <path d="M61 66 C32 64 24 36 44 32 C49 9 78 17 77 43
        Q97 37 116 44 C116 19 141 14 146 34 C169 35 161 62 142 65
        C162 96 133 120 99 120 C61 120 40 96 61 66Z" />
      <path d="M40 42 Q44 38 49 39 M55 30 Q60 26 65 30 M128 30 Q134 26 138 32"
        stroke="white" strokeWidth="4" fill="none" />
      {[59, 137].map(x => <g key={x} transform={`translate(${x} 55) scale(.72)`}>
        <path fill="#fffdfa" d="M-7 -10 C-4 -21 6 -19 8 -10 C20 -11 20 1 13 5 C16 16 5 19 0 12 C-7 20 -17 14 -13 5 C-22 0 -17 -12 -7 -10Z" />
        <circle r="5" fill="#ffb335" stroke="none" />
      </g>)}
    </g>
    <g stroke="#fff8ea" strokeWidth="2.5" paintOrder="stroke">
      <path className="piano-note" fill="#e36d98" d="M20 120v-19l13 4v5l-9-3v13c0 8-15 10-15 3 0-4 6-6 11-3Z" />
      <path className="piano-note" fill="#759fd7" d="M167 123v-18l18-4v18c0 7-12 9-12 3 0-3 4-5 8-4v-11l-10 2v14c0 7-12 9-12 3 0-3 4-5 8-3Z" />
    </g>
  </svg>;
}

// Head centres and ear spacing in the original 192 × 208 sprite cells.
const fits: Partial<Record<Member | "rear", [number, number, number, number]>> = {
  davely: [96, 100, 57, 55],
  chaevely: [92, 99, 56, 54],
  jively: [96, 95, 55, 61],
  rear: [97, 90, 53, 48],
};

export function HouseHeadphones({ member, rear }: { member: Member; rear: boolean }) {
  const bow = useId();
  const fit = fits[rear ? "rear" : member];
  if (!fit) return null;
  const [x, y, radius, rise] = fit;
  const band = `M${-radius} 0 A${radius} ${rise} 0 0 1 ${radius} 0`;
  return <svg className="house-headphones" viewBox="0 0 192 208" aria-hidden="true">
    {member === "chaevely" && <defs>
      <mask id={bow}>
        <rect width="192" height="208" fill="white" />
        <path d="M90 56 C90 28 112 24 125 48 Q138 48 142 56 C164 51 168 74 150 86 Q134 93 121 73 Q89 77 90 56Z" />
      </mask>
    </defs>}
    <g mask={member === "chaevely" ? `url(#${bow})` : undefined}>
      <g transform={`translate(${x} ${y})`} stroke="#495574" strokeWidth="3" fill="none">
        <path d={band} strokeWidth="13" />
        <path d={band} strokeWidth="8" stroke="#91bce8" />
        <path d={band} strokeWidth="2.5" transform="translate(0 -2)" stroke="#e9fcff" />
        {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1) translate(${radius} 0) rotate(9)`}>
          <rect x="-11" y="-18" width="25" height="40" rx="11" fill="#ffe5be" />
          <rect x="0" y="-17" width="22" height="38" rx="11" fill="#89b6ee" />
          <path d="M5 -4 Q6 -13 13 -11" stroke="#e1f8ff" strokeLinecap="round" />
          <circle cx="12" cy="5" r="4" fill="#d5edff" stroke="none" />
        </g>)}
      </g>
    </g>
  </svg>;
}
