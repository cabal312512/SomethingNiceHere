import { useId } from 'react';

export function RelayEmblem() {
  const id = useId().replaceAll(':', '');
  return (
    <svg
      className="relay-emblem"
      viewBox="4 4 40 40"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${id}-paper`}
          x1="10"
          y1="8"
          x2="36"
          y2="39"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fffce9" stopOpacity=".94" />
          <stop offset=".52" stopColor="#eeffef" stopOpacity=".86" />
          <stop offset="1" stopColor="#c8eee5" stopOpacity=".8" />
        </linearGradient>
        <linearGradient
          id={`${id}-corner`}
          x1="31"
          y1="9"
          x2="39"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#f5e7b4" />
          <stop offset="1" stopColor="#fff9db" />
        </linearGradient>
      </defs>
      <ellipse
        cx="24"
        cy="41.5"
        rx="13"
        ry="1.6"
        fill="#357b90"
        opacity=".12"
      />
      <g className="relay-emblem-note">
        <path
          d="M11 7.5h21l7 8v21a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3v-26a3 3 0 0 1 3-3Z"
          fill={`url(#${id}-paper)`}
          stroke="#f6fff7"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M11 10h18"
          stroke="#fff"
          strokeOpacity=".8"
          strokeLinecap="round"
        />
        <path
          className="relay-note-corner"
          d="M32 7.5v6a2 2 0 0 0 2 2h5l-7-8Z"
          fill={`url(#${id}-corner)`}
          stroke="#fff9df"
          strokeWidth=".8"
          strokeLinejoin="round"
        />
        <path
          d="M32 9v7h6"
          stroke="#87b3a3"
          strokeOpacity=".18"
          strokeWidth=".7"
        />
        <path
          d="M14 22h17m-17 5h13"
          stroke="#6c9e99"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity=".7"
        />
        <path
          d="M14 32h8"
          stroke="#6c9e99"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity=".45"
        />
        <circle
          cx="31"
          cy="32"
          r="2"
          fill="#a0d5bd"
          stroke="#ddf7d9"
          strokeWidth=".6"
        />
        <path
          d="M13 7h12"
          stroke="#eadfaf"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity=".6"
        />
      </g>
    </svg>
  );
}
