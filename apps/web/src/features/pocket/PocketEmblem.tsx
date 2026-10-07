import { useId } from 'react';

export function PocketEmblem() {
  const id = 'pocket-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      className="pocket-emblem"
      viewBox="0 0 112 112"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={id + '-glass'}
          x1="24"
          y1="37"
          x2="91"
          y2="100"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" stopOpacity=".85" />
          <stop offset=".45" stopColor="#dcffff" stopOpacity=".32" />
          <stop offset="1" stopColor="#a0e8d5" stopOpacity=".47" />
        </linearGradient>
        <linearGradient
          id={id + '-paper'}
          x1="42"
          y1="19"
          x2="76"
          y2="68"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" stopOpacity=".94" />
          <stop offset="1" stopColor="#cbf6e6" stopOpacity=".56" />
        </linearGradient>
        <linearGradient
          id={id + '-edge'}
          x1="29"
          y1="34"
          x2="85"
          y2="85"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" />
          <stop offset=".6" stopColor="#fff" stopOpacity=".4" />
          <stop offset="1" stopColor="#f2fffd" stopOpacity=".93" />
        </linearGradient>
      </defs>
      <ellipse cx="58" cy="94" rx="27" ry="5" fill="#358692" opacity=".1" />
      <g className="emblem-back">
        <path
          d="M29 35Q29 28 36 28H76Q83 28 83 35V76Q83 83 76 83H36Q29 83 29 76Z"
          fill="#ccfaf3"
          fillOpacity=".22"
          stroke="white"
          strokeOpacity=".78"
        />
        <path
          d="M35 33h42"
          stroke="white"
          strokeOpacity=".6"
          strokeLinecap="round"
        />
      </g>
      <g className="emblem-note">
        <rect
          x="37"
          y="23"
          width="39"
          height="52"
          rx="10"
          fill={`url(#${id}-paper)`}
          stroke="white"
          strokeOpacity=".9"
        />
        <path
          d="m48 58 17-2m-15 7 12-2"
          stroke="#64a2a0"
          strokeOpacity=".35"
          strokeLinecap="round"
        />
        <g className="emblem-leaf">
          <path
            d="M49 49C42 39 52 32 68 33c-1 15-9 23-19 16Z"
            fill="#81d8b6"
            fillOpacity=".28"
            stroke="#459591"
            strokeWidth="1.6"
          />
          <path
            d="m49 49 12-10"
            stroke="#459591"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className="emblem-body">
        <path
          d="M24 47Q23 39 32 39H81Q89 39 89 47L85 74Q84 83 76 88L62 96Q57 99 51 95L37 87Q29 83 28 74Z"
          fill={`url(#${id}-glass)`}
          stroke={`url(#${id}-edge)`}
          strokeWidth="1.6"
        />
        <path
          d="m28 47 25 17q4 3 8 0l24-17"
          stroke="#59a6ae"
          strokeOpacity=".53"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M32 66v7q1 7 8 10l14 8"
          stroke="white"
          strokeOpacity=".55"
          strokeLinecap="round"
        />
        <path
          d="m76 58-12 8q-7 4-13 0L38 57"
          stroke="white"
          strokeOpacity=".55"
          strokeLinecap="round"
        />
        <path
          d="m35 44 16-.1"
          stroke="white"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle
          cx="57"
          cy="73"
          r="2.3"
          fill="#dbfff0"
          fillOpacity=".9"
          stroke="#81bcb6"
          strokeOpacity=".5"
        />
      </g>
      <g className="emblem-spark">
        <path
          d="M20 27c.6 5 2 6.4 7 7-5 .6-6.4 2-7 7-.6-5-2-6.4-7-7 5-.6 6.4-2 7-7Z"
          fill="white"
          fillOpacity=".8"
        />
        <path
          d="M85 12c.4 3.5 1.4 4.6 5 5-3.6 .4-4.6 1.5-5 5-.4-3.5-1.4-4.6-5-5 3.6-.4 4.6-1.5 5-5Z"
          fill="#c8ffe0"
        />
      </g>
    </svg>
  );
}
