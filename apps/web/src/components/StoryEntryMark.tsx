import { useId } from 'react';

export function StoryEntryMark() {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient
          id={id}
          x1="8"
          y1="6"
          x2="31"
          y2="35"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#efffff" />
          <stop offset="1" stopColor="#8ce8dd" />
        </linearGradient>
      </defs>
      <path
        d="M7 9c6 0 10 2 14 7M9 5c7 1 13 5 17 11M5 15c7-1 10 1 15 5"
        stroke={`url(#${id})`}
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="m26 12 2.8 7.5L36 23l-7.2 3.2L26 34l-3.2-7.8L15 23l7.8-3.5L26 12Z"
        fill={`url(#${id})`}
        fillOpacity=".65"
        stroke="#efffff"
        strokeWidth="1.1"
      />
      <path
        d="m26 18 1.4 3.6L31 23l-3.6 1.4L26 28l-1.5-3.6L21 23l3.5-1.4L26 18Z"
        fill="#f4ffec"
      />
      <circle cx="11" cy="28" r="1.2" fill="#eafff3" />
      <circle cx="33" cy="9" r=".8" fill="#eafff3" />
    </svg>
  );
}
