import { useId } from 'react';
import type { SeaProp } from './sea-life';

export function SeaLifeArt({
  kind,
  color,
  variant = 0,
}: {
  kind: SeaProp;
  color: string;
  variant?: number;
}) {
  const id = 'sea-life-' + useId().replaceAll(':', '');
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={id} x2="1" y2=".5">
          <stop stopColor="#c1ead0" />
          <stop offset=".45" stopColor={color} />
          <stop offset="1" stopColor="#65aaa2" />
        </linearGradient>
      </defs>
      {kind === 'sea-fish' ? (
        <g className="sea-fish-body">
          <path
            className="sea-fish-tail"
            d="M35 49 7 23q7 24 0 48l28-18Z"
            fill={color}
            stroke="#effbf0"
            strokeWidth="1.4"
          />
          <ellipse
            cx="59"
            cy="49"
            rx="32"
            ry="29"
            fill={color}
            stroke="#effbf0"
            strokeWidth="1.3"
          />
          <path
            d="M46 28q11-22 22-15l-1 12m-20 46 15 14 8-15"
            fill={color}
            opacity=".7"
          />
          <path
            d="M44 37q16-15 33-2M49 49l-7 10 14 1m13-22q-8 10-1 22"
            stroke="#f6ffef"
            strokeWidth="2"
            opacity=".7"
          />
          <circle cx="79" cy="44" r="3.5" fill="#4c7b8d" />
          <circle cx="80" cy="42.5" r="1.2" fill="#fff" />
        </g>
      ) : kind === 'sea-rock' ? (
        <>
          <path
            d="M8 85Q2 44 27 31 40 0 66 17 94 23 95 85Z"
            fill={color}
            stroke="#deefe3"
            strokeWidth="2.5"
          />
          <path
            d="m27 48 16-20 17 11 11-11M49 44l28 24M20 80l16-9"
            stroke="#92b5b3"
            strokeWidth="1.8"
            opacity=".65"
          />
          <path d="M21 49Q45 17 69 33" stroke="#ebf4e6" strokeWidth="3" />
        </>
      ) : kind === 'sea-shell' ? (
        <>
          <path
            d="M8 86Q4 16 49 13T92 86Z"
            fill={color}
            stroke="#fff1d9"
            strokeWidth="3"
          />
          <path
            d="M50 18v67M26 26l12 58M73 27 62 84M13 46l19 38M86 46 68 84"
            stroke="#baae9c"
            strokeWidth="1.8"
            opacity=".7"
          />
        </>
      ) : kind === 'sea-star' ? (
        <>
          <path
            d="m50 8 12 29 31-2-22 22 9 31-30-15-30 15 9-31L7 35l31 2Z"
            fill={color}
            stroke="#f7e8cd"
            strokeWidth="2.5"
          />
          {[0, 1, 2, 3, 4].map((k) => (
            <circle
              key={k}
              cx={50 + Math.sin(k * Math.PI * 0.4) * 19}
              cy={49 - Math.cos(k * Math.PI * 0.4) * 19}
              r="2"
              fill="#b99f8a"
            />
          ))}
        </>
      ) : kind === 'sea-coral' ? (
        <>
          <path
            d="M50 95Q60 60 50 27m5 36Q23 60 19 34m37 6q23-7 27-32M53 78Q12 76 8 56m49 0q28 6 38-17"
            stroke={color}
            strokeWidth="9"
          />
          <path
            d="M50 91q8-31 0-60m5 31Q25 57 23 37m34 5Q77 35 80 16"
            stroke="#f8e5e8"
            strokeWidth="2.3"
          />
        </>
      ) : variant % 3 === 1 ? (
        <>
          <path d="M50 96Q75 58 50 4" stroke="#65aaa2" strokeWidth="3.4" />
          {[0, 1, 2, 3, 4].map((k) => {
            const y = 82 - k * 15,
              span = 29 - k * 4;
            return (
              <g key={k}>
                <path
                  d={`M53 ${y}q-${span}-1-${span + 9}-16 ${span - 1}-4 ${span + 9} 14Z`}
                  fill="#9cd6bb"
                  stroke="#d2edcc"
                />
                <path
                  d={`M55 ${y - 4}q${span}-1 ${span + 9}-16-${span}-4-${span + 9} 14Z`}
                  fill="#78bea7"
                  stroke="#b8e5bf"
                />
              </g>
            );
          })}
        </>
      ) : variant % 3 === 2 ? (
        <>
          {[0, 1, 2].map((k) => (
            <g key={k}>
              <path
                d={`M${30 + k * 19} 96C${5 + k * 16} 65 ${75 + k * 5} 30 ${26 + k * 17} 3q31 25 11 47t4 46Z`}
                fill={`url(#${id})`}
                stroke="#b6e7c7"
                strokeWidth="1.4"
              />
              <path
                d={`M${29 + k * 19} 88C${18 + k * 16} 63 ${64 + k * 5} 34 ${29 + k * 17} 10`}
                stroke="#daf0c9"
                strokeWidth="1"
                opacity=".7"
              />
            </g>
          ))}
        </>
      ) : (
        <>
          {[0, 1, 2].map((k) => {
            const x = 26 + k * 23,
              dx = (variant % 2 ? 1 : -1) * (15 + k * 4);
            return (
              <g key={k}>
                <path
                  d={`M${x} 96Q${x - 24} 43 ${x + dx} ${4 + (k % 2) * 17}Q${x + 29} 50 ${x} 96Z`}
                  fill={`url(#${id})`}
                  stroke="#b7ecd1"
                  strokeWidth="1.4"
                />
                <path
                  d={`M${x} 88Q${x + 10} 49 ${x + dx} ${10 + (k % 2) * 17}`}
                  stroke="#d4f7d1"
                  strokeWidth="1"
                />
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}
