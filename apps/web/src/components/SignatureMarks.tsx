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
