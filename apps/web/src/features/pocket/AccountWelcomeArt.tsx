import { useId } from 'react';

export function AccountWelcomeArt() {
  const id = 'welcome-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      className="account-welcome-art"
      viewBox="0 0 96 80"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={id}
          x1="17"
          y1="14"
          x2="79"
          y2="67"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="white" stopOpacity=".8" />
          <stop offset="1" stopColor="#d4fff1" stopOpacity=".25" />
        </linearGradient>
        <linearGradient
          id={id + '-key'}
          x1="21"
          y1="30"
          x2="70"
          y2="50"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#b4f3d8" stopOpacity=".95" />
          <stop offset="1" stopColor="#75bbbf" stopOpacity=".7" />
        </linearGradient>
      </defs>
      <rect
        className="welcome-back"
        x="19"
        y="11"
        width="63"
        height="55"
        rx="15"
        stroke="white"
        strokeOpacity=".55"
        fill="#e5fff4"
        fillOpacity=".13"
      />
      <rect
        x="10"
        y="17"
        width="69"
        height="53"
        rx="16"
        stroke="white"
        strokeOpacity=".86"
        fill={`url(#${id})`}
      />
      <path
        d="M17 29v-2q0-3 3-3h14m28 39h7"
        stroke="white"
        strokeOpacity=".9"
        strokeLinecap="round"
      />
      <g className="welcome-key">
        <path
          d="M31 30a11 11 0 1 0 10 15h13v6h6v-6h9v-8H41a11 11 0 0 0-10-7Z"
          fill={`url(#${id}-key)`}
          stroke="#f1fff9"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle
          cx="30"
          cy="41"
          r="4"
          fill="#eafff5"
          fillOpacity=".83"
          stroke="#61a3aa"
          strokeOpacity=".8"
        />
        <path
          d="M44 39h21"
          stroke="white"
          strokeOpacity=".7"
          strokeLinecap="round"
        />
      </g>
      <path
        className="welcome-glint"
        d="M83 30c.5 4 1.5 5 5.5 5.5-4 .5-5 1.5-5.5 5.5-.5-4-1.5-5-5.5-5.5 4-.5 5-1.5 5.5-5.5Z"
        fill="white"
      />
    </svg>
  );
}
