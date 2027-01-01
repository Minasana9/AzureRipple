import { useId } from "react";
import type { Member } from "../lib/lovelyHouse";

// Rear view. The bench, keys and sheet music belong to the panorama.
export function HousePianist() {
  const cream = useId();
  return <svg className="house-pianist" aria-hidden="true" viewBox="0 0 192 208"
    stroke="#856048" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round"
    fill={`url(#${cream})`}>
    <defs>
      <linearGradient id={cream} x2="0" y2="1">
        <stop stopColor="#fffaf0" />
        <stop offset=".68" stopColor="#ffefdb" />
        <stop offset="1" stopColor="#ebc8ac" />
      </linearGradient>
    </defs>
    <ellipse cx="96" cy="191" rx="43" ry="7" fill="#834337" opacity=".25" stroke="none" />
    <path d="M68 171 C41 175 51 198 79 188 M124 171 C151 175 141 198 113 188" />
    <path className="piano-left" d="M68 145 C63 120 40 117 40 134 C40 146 51 153 65 155Z" />
    <path className="piano-right" d="M124 148 C129 123 152 120 152 137 C152 149 141 156 127 158Z" />
    <path d="M70 125 C57 147 54 166 65 181 C77 197 115 197 127 181 C138 166 135 147 122 125Z" />
    <ellipse cx="96" cy="175" rx="21" ry="13" fill="#fffefa" stroke="#deb99e" strokeWidth="2" />
    <g className="piano-head">
      <path d="M42 77 C4 71 6 24 36 34 C48 3 87 14 79 52 Q96 49 113 52 C105 14 144 3 156 34 C186 24 188 71 150 77 C174 158 18 158 42 77Z" />
      <path d="M24 50 Q24 42 32 42 M51 31 Q56 24 63 26 M129 26 Q136 24 141 31 M160 42 Q168 42 168 50"
        stroke="white" strokeWidth="5" fill="none" />
      {[43, 149].map(x => <g key={x} transform={`translate(${x} 65)`}>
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
