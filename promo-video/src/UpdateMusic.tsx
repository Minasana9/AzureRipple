import { useId } from "react";


// Rear view. The bench, keys and sheet music belong to the panorama.
export function HousePianist() {
  const cream = useId();
  return (
    <svg
      className="house-pianist"
      aria-hidden="true"
      viewBox="0 0 192 208"
      stroke="#856048"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={`url(#${cream})`}
    >
      <defs>
        <linearGradient id={cream} x2="0" y2="1">
          <stop stopColor="#fffaf0" />
          <stop offset=".68" stopColor="#ffefdb" />
          <stop offset="1" stopColor="#ebc8ac" />
        </linearGradient>
      </defs>
      <ellipse
        cx="96"
        cy="191"
        rx="43"
        ry="7"
        fill="#834337"
        opacity=".25"
        stroke="none"
      />
      <path d="M68 171 C41 175 51 198 79 188 M124 171 C151 175 141 198 113 188" />
      <path
        className="piano-left"
        d="M68 145 C63 120 40 117 40 134 C40 146 51 153 65 155Z"
      />
      <path
        className="piano-right"
        d="M124 148 C129 123 152 120 152 137 C152 149 141 156 127 158Z"
      />
      <path d="M70 125 C57 147 54 166 65 181 C77 197 115 197 127 181 C138 166 135 147 122 125Z" />
      <ellipse
        cx="96"
        cy="175"
        rx="21"
        ry="13"
        fill="#fffefa"
        stroke="#deb99e"
        strokeWidth="2"
      />
      <g className="piano-head">
        <path d="M42 77 C4 71 6 24 36 34 C48 3 87 14 79 52 Q96 49 113 52 C105 14 144 3 156 34 C186 24 188 71 150 77 C174 158 18 158 42 77Z" />
        <path
          d="M24 50 Q24 42 32 42 M51 31 Q56 24 63 26 M129 26 Q136 24 141 31 M160 42 Q168 42 168 50"
          stroke="white"
          strokeWidth="5"
          fill="none"
        />
        {[43, 149].map((x) => (
          <g key={x} transform={`translate(${x} 65)`}>
            <path
              fill="#fffdfa"
              d="M-7 -10 C-4 -21 6 -19 8 -10 C20 -11 20 1 13 5 C16 16 5 19 0 12 C-7 20 -17 14 -13 5 C-22 0 -17 -12 -7 -10Z"
            />
            <circle r="5" fill="#ffb335" stroke="none" />
          </g>
        ))}
      </g>
      <g stroke="#fff8ea" strokeWidth="2.5" paintOrder="stroke">
        <path
          className="piano-note"
          fill="#e36d98"
          d="M20 120v-19l13 4v5l-9-3v13c0 8-15 10-15 3 0-4 6-6 11-3Z"
        />
        <path
          className="piano-note"
          fill="#759fd7"
          d="M167 123v-18l18-4v18c0 7-12 9-12 3 0-3 4-5 8-4v-11l-10 2v14c0 7-12 9-12 3 0-3 4-5 8-3Z"
        />
      </g>
    </svg>
  );
}

