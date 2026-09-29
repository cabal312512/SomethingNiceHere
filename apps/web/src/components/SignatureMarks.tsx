import { useId } from 'react';

// Small original vector marks: a seed held in a drop, and three soft glass pieces.
export function BrandMark() {
  const id = useId();
  return (
    <svg
      className="signature-mark"
      viewBox="0 0 52 56"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={id}
          x1="9"
          y1="6"
          x2="42"
          y2="51"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" stopOpacity=".95" />
          <stop offset=".48" stopColor="#baf9ed" stopOpacity=".5" />
          <stop offset="1" stopColor="#67d3d8" stopOpacity=".9" />
        </linearGradient>
      </defs>
      <path
        d="M26 3C22 10 6 20 6 33a20 20 0 0 0 40 0C46 20 30 10 26 3Z"
        fill={`url(#${id})`}
        stroke="#edffff"
        strokeWidth="1.5"
      />
      <path
        d="M13 32c0-8 7-14 11-19"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14 34c9-2 18 8 26 1"
        stroke="#267e93"
        strokeOpacity=".55"
        strokeLinecap="round"
      />
      <path d="M26 40c-10-1-13-7-12-14 9 0 14 6 12 14Z" fill="#459e96" />
      <path
        d="M26 40c-2-10 3-17 12-18 1 9-3 16-12 18Z"
        fill="#f0fff1"
        stroke="#5bacaa"
        strokeWidth="1.2"
      />
      <path
        d="m26 44 7-14"
        stroke="#267e82"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="36" cy="15" r="2.2" fill="white" />
      <path d="M16 47c6 3 14 3 20 0" stroke="#d9ffff" strokeLinecap="round" />
    </svg>
  );
}

export function PlayMark() {
  return (
    <svg
      className="play-mark"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 18c-1 0-3 7-2 10 1 4 10 4 12 1s0-11-3-12Z"
        fill="#a7ede3"
        stroke="#278294"
        strokeWidth="1.25"
      />
      <path
        d="M22 16c3-2 10 3 10 7s-5 8-9 7-7-9-1-14Z"
        fill="#ddfff4"
        stroke="#278294"
        strokeWidth="1.25"
      />
      <path
        d="M15 4c4-1 8 2 8 6s-4 7-8 6-6-10 0-12Z"
        fill="#eaffff"
        stroke="#278294"
        strokeWidth="1.25"
      />
      <path
        d="m8 21 3-1m13 0 3 2M15 7l3-1"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="m29 5 .7 2.3L32 8l-2.3.7L29 11l-.7-2.3L26 8l2.3-.7Z"
        fill="#eaffff"
      />
    </svg>
  );
}

export function LanguageMark() {
  return (
    <svg
      className="language-mark"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="18"
        cy="18"
        r="10.5"
        fill="#d8fff438"
        stroke="#efffff"
        strokeWidth="1.2"
      />
      <g
        className="language-meridian"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinecap="round"
      >
        <ellipse cx="18" cy="18" rx="4.7" ry="10.5" />
        <path d="M8 18h20M10 12c5 3 11 3 16 0M10 24c5-3 11-3 16 0" />
      </g>
      <g className="language-orbit">
        <ellipse
          cx="18"
          cy="18"
          rx="15"
          ry="6.5"
          stroke="#eaffff"
          strokeWidth=".8"
        />
        <circle cx="33" cy="18" r="1.7" fill="#f1fff8" />
      </g>
      <path
        d="M11 10.5l3-2"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PocketMark() {
  return (
    <svg
      className="pocket-mark"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <g className="pocket-keepsake">
        <path
          d="M17 19C10 15 11 8 14 6c7 2 9 8 3 13Z"
          fill="#a4e9d1"
          stroke="#effff9"
          strokeWidth=".9"
        />
        <path
          d="M18 18C16 10 23 6 27 8c0 7-4 11-9 10Z"
          fill="#e6fff1"
          stroke="#7fbab4"
          strokeWidth=".8"
        />
      </g>
      <path
        d="M7 14Q18 18 29 14l-1 10c-.8 5-7 8-10 8S8.8 29 8 24Z"
        fill="#d8fff573"
        stroke="#efffff"
        strokeWidth="1.3"
      />
      <path
        d="M11 19v4c.5 3 4 6 7 6s6.5-3 7-6v-4"
        stroke="#368894"
        strokeOpacity=".6"
        strokeDasharray="1.5 2"
        strokeLinecap="round"
      />
      <path d="M7 14q11 4 22 0" stroke="white" strokeWidth="1.8" />
      <circle cx="18" cy="21" r="1.6" fill="#efffff" />
    </svg>
  );
}
