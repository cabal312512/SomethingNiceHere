import { useId } from 'react';
import { pondDockLayout } from './pond-layout';

export function PondDockArt({ height }: { height: number }) {
  const id = 'pond-dock-' + useId().replaceAll(':', '');
  const { posts } = pondDockLayout(height);
  const left = posts[0]!,
    right = posts[1]!;
  const braceBottom = left.bottom - 11;
  return (
    <svg
      viewBox="0 0 240 140"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-plank`} x2=".1" y2="1">
          <stop stopColor="#f4ddb1" />
          <stop offset=".55" stopColor="#e6c18f" />
          <stop offset="1" stopColor="#d2aa7b" />
        </linearGradient>
        <linearGradient id={`${id}-post`} x2="1" y2=".1">
          <stop stopColor="#c6a079" />
          <stop offset=".4" stopColor="#e3c093" />
          <stop offset="1" stopColor="#b78e6b" />
        </linearGradient>
      </defs>
      <path
        d={`M${left.x - 5} 62h${right.x - left.x + 10}v9H${left.x - 5}Z`}
        fill="#c5a078"
        stroke="#e5c497"
        strokeWidth="1.3"
      />
      <path
        d={`M${left.x} ${braceBottom}L${right.x} 58`}
        stroke="#c5a078"
        strokeWidth="7"
      />
      <path
        d={`M${left.x + 2} ${braceBottom - 2}L${right.x - 2} 57`}
        stroke="#e5c69d"
        strokeWidth="1.3"
      />

      {posts.map(({ x, bottom }) => (
        <g key={x}>
          <path
            d={`M${x - 7} 40h14l-1 ${bottom - 40}h-12Z`}
            fill={`url(#${id}-post)`}
            stroke="#eed5ae"
            strokeWidth="1.5"
          />
          <path
            d={`M${x - 3} 53v${Math.max(0, bottom - 60)}m5-${Math.max(0, (bottom - 60) * 0.6)}v${Math.max(0, (bottom - 60) * 0.45)}`}
            stroke="#f2d6ab"
            strokeWidth="1"
            opacity=".7"
            strokeLinecap="round"
          />
          <path
            d={`M${x - 3} ${bottom - 12}q4-4 5 1t-5 1Z`}
            stroke="#a88465"
            strokeWidth=".8"
            opacity=".5"
          />
        </g>
      ))}
      <path
        d="M7 25h226l-2 22H10Z"
        fill="#c9a47d"
        stroke="#f1d8b1"
        strokeWidth="1.6"
      />
      {Array.from({ length: 8 }, (_, n) => {
        const x = 9 + n * 28;
        return (
          <g key={n}>
            <path
              d={`M${x} 25h26l2 13h-26Z`}
              fill={`url(#${id}-plank)`}
              stroke="#f6e3c2"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d={`M${x + 4} 29h16`}
              stroke="#fff0d1"
              strokeWidth="1"
              opacity=".8"
              strokeLinecap="round"
            />
            {n % 3 === 1 && (
              <path
                d={`M${x + 8} 33q9-2 13 0`}
                stroke="#c5a078"
                strokeOpacity=".45"
                strokeWidth=".8"
                strokeLinecap="round"
              />
            )}
            <circle cx={x + 6} cy="35" r=".8" fill="#aa9279" />
            <circle cx={x + 21} cy="35" r=".8" fill="#aa9279" />
          </g>
        );
      })}
      <path
        d="M10 39h222v8H10Z"
        fill="#e5c18e"
        stroke="#f4ddb8"
        strokeWidth="1.4"
      />
      <path d="M14 41h213" stroke="#fff1d0" strokeWidth="1.1" opacity=".85" />
      {posts.map(({ x }) => (
        <g key={x}>
          <ellipse
            cx={x}
            cy="40"
            rx="9"
            ry="4"
            fill="#e6c293"
            stroke="#fae2ba"
            strokeWidth="1.4"
          />
          <ellipse
            cx={x}
            cy="40"
            rx="4.5"
            ry="1.7"
            stroke="#c5a27a"
            strokeWidth=".7"
          />
        </g>
      ))}
    </svg>
  );
}

export function PondBucketArt() {
  const id = 'pond-pail-' + useId().replaceAll(':', '');
  return (
    <svg viewBox="0 0 100 110" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".9" y2=".1">
          <stop stopColor="#cfa87e" />
          <stop offset=".4" stopColor="#f0d1a0" />
          <stop offset="1" stopColor="#bb9474" />
        </linearGradient>
      </defs>
      <path d="M24 45Q16 10 50 9q34 1 26 36" stroke="#c5aa84" strokeWidth="4" />
      <path
        d="M25 31q4-17 21-17"
        stroke="#fff0c7"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M17 43h66L75 97Q50 106 25 97Z"
        fill={`url(#${id})`}
        stroke="#f4dfb7"
        strokeWidth="1.5"
      />
      <path
        d="m35 48 4 50m14-48v51m16-52-5 49"
        stroke="#b69776"
        strokeWidth="1"
        opacity=".6"
      />
      <path
        d="m21 62 59 0-1 6H22Zm3 26h52l-1 6H25Z"
        fill="#a9c7ce"
        stroke="#e1efde"
        strokeWidth="1.2"
      />
      <ellipse
        cx="50"
        cy="43"
        rx="33"
        ry="9"
        fill="#bca080"
        stroke="#f8e4bd"
        strokeWidth="2.2"
      />
      <ellipse cx="50" cy="43" rx="28" ry="5.8" fill="#8bcfd8" />
      <path
        d="M29 42q12-4 29-1m2 2h8"
        stroke="#ddffff"
        strokeWidth="1.2"
        opacity=".85"
        strokeLinecap="round"
      />
      <path
        d="M29 75v7m15-26v4"
        stroke="#fff0c9"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity=".65"
      />
      <circle cx="23" cy="45" r="2" fill="#8faaaa" />
      <circle cx="77" cy="45" r="2" fill="#8faaaa" />
    </svg>
  );
}
