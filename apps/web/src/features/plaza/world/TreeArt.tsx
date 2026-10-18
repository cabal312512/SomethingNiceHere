import { useId } from 'react';

const crown =
  'M26 110C10 106 5 86 17 72 9 53 22 34 43 35 50 15 73 12 89 25 108 9 134 18 141 35 164 28 186 44 181 65 200 78 195 105 179 114 179 137 157 151 138 145 124 164 101 165 84 153 60 164 36 152 37 134 21 134 15 121 26 110Z';
const leaves = [
  [39, 70, -24],
  [68, 47, 28],
  [108, 35, -12],
  [151, 56, 32],
  [169, 92, -30],
  [135, 117, 14],
  [84, 133, -28],
  [49, 109, 18],
] as const;

/** A broad, irregular crown shelters the branch joints; the trunk stays gently tapered. */
export function TreeArt() {
  const id = 'tree-' + useId().replaceAll(':', '');
  return (
    <svg
      viewBox="0 0 200 260"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-leaf`} x1=".18" y1="0" x2=".68" y2="1">
          <stop stopColor="#b2e29a" />
          <stop offset=".4" stopColor="#81cd92" />
          <stop offset="1" stopColor="#4fb28b" />
        </linearGradient>
        <linearGradient id={`${id}-wood`} x1="0" y1=".1" x2="1" y2=".2">
          <stop stopColor="#c99d73" />
          <stop offset=".44" stopColor="#e8c696" />
          <stop offset="1" stopColor="#b58d6d" />
        </linearGradient>
        <clipPath id={`${id}-crown`}>
          <path d={crown} />
        </clipPath>
      </defs>
      <path
        d="M84 253q12-25 12-59l-3-69h18l-1 58q0 43 16 70l-22-7Z"
        fill={`url(#${id}-wood)`}
        stroke="#f0d9af"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M102 173q-25-15-37-48m40 29q25-12 36-35"
        stroke="#cba47e"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M101 170q-18-13-29-35m34 18q19-9 29-25"
        stroke="#eed1a2"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d={crown}
        fill={`url(#${id}-leaf)`}
        stroke="#dcf0b9"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <g clipPath={`url(#${id}-crown)`}>
        <path
          d="M8 100q23 21 47 9 15 24 42 12 25 15 44-5 25 3 53-24v82H8Z"
          fill="#359c7d"
          opacity=".15"
        />
        <path
          d="M22 56q25-27 50-13 23-23 44-7 29-5 52 22-28 6-44-4-22 17-40 3-28 17-62-1Z"
          fill="#d3edb1"
          opacity=".25"
        />
        <path
          d="M43 93q13-11 28-6m34 15q17-12 30-8m-52 43q14 8 25 1"
          stroke="#a5dfaa"
          strokeWidth="2"
          strokeLinecap="round"
          opacity=".45"
        />
        {leaves.map(([x, y, a], n) => (
          <g
            key={n}
            transform={`translate(${x} ${y}) rotate(${a})`}
            fill={n % 3 ? '#ceeab0' : '#e4f0bd'}
            opacity={n % 2 ? 0.55 : 0.7}
          >
            <path d="M-4 0q3-5 8-2-1 6-8 2Z" />
            <path d="M3-5q3-4 6-1-1 4-6 1Z" opacity=".65" />
          </g>
        ))}
      </g>
      <path
        d="M25 62q3-13 17-15m17-16q12-6 21 0m67 9q15-1 23 12"
        stroke="#eef3c8"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="M103 174q-4 19-3 35m11-15 2 13m-13 14-3 11"
        stroke="#f2d8ae"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="M99 199q4-5 6 1t-6 0Z"
        stroke="#b38f70"
        strokeWidth="1.2"
        opacity=".6"
      />
      <path
        d="M89 249q12-5 28 1"
        stroke="#f3dab0"
        strokeWidth="1.5"
        opacity=".7"
      />
    </svg>
  );
}
