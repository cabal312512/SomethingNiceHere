import { useId } from 'react';
import type { CompanionExpression } from './companion-expressions';
import {
  calculatorWeaponRadius,
  calculatorWeaponScale,
} from './calculator-weapon';

/** Xiao Dian's screen is its face: no mouth, cheek marks or decorative text. */
export function CalculatorArt({
  expression,
  className = '',
  flying = true,
}: {
  expression: CompanionExpression;
  className?: string;
  flying?: boolean;
}) {
  const id = 'calculator-' + useId().replaceAll(':', '');
  const crying = expression === 'crying' || expression === 'scared';
  const surprised = expression === 'surprised';
  const flat = expression === 'unimpressed' || expression === 'sleepy';
  return (
    <svg
      className={`companion-art companion-calculator ${className}`}
      data-companion-kind="calculator"
      data-expression={expression}
      data-flying={flying && !crying}
      viewBox="0 0 100 110"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-weapon`} x2="0" y2="1">
          <stop stopColor="#f4fdff" />
          <stop offset=".45" stopColor="#c7dff2" />
          <stop offset="1" stopColor="#6b99be" />
        </linearGradient>
        <radialGradient id={`${id}-led`}>
          <stop stopColor="#fff1e9" />
          <stop offset=".2" stopColor="#ff5b6c" />
          <stop offset="1" stopColor="#ff345b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-body`} x1=".15" y1="0" x2=".85" y2="1">
          <stop stopColor="#f5fbff" />
          <stop offset=".48" stopColor="#c5d9f2" />
          <stop offset="1" stopColor="#93accf" />
        </linearGradient>
        <linearGradient id={`${id}-screen`} x2=".6" y2="1">
          <stop stopColor="#294960" />
          <stop offset="1" stopColor="#476e85" />
        </linearGradient>
        <linearGradient id={`${id}-key`} x2=".25" y2="1">
          <stop stopColor="#fcffff" />
          <stop offset="1" stopColor="#c0d5eb" />
        </linearGradient>
        <linearGradient id={`${id}-jet`} x2="0" y2="1">
          <stop stopColor="#efffff" stopOpacity=".9" />
          <stop offset=".32" stopColor="#66c7ff" stopOpacity=".75" />
          <stop offset="1" stopColor="#7299ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-aura`}>
          <stop stopColor="#7cd7ff" stopOpacity=".5" />
          <stop offset="1" stopColor="#74baff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g
        className="calculator-weapon"
        data-active="false"
        transform="translate(50 55) rotate(180)"
      >
        <g
          transform={`translate(${calculatorWeaponRadius * 110} 0) scale(${calculatorWeaponScale})`}
        >
          <path
            d="M-17-4l3-3h8l4 3v8l-3 3h-9l-3-3Z"
            fill="#7da9c9"
            stroke="#7098b7"
            strokeWidth=".8"
          />
          <rect
            x="-16"
            y="-6"
            width="14"
            height="11"
            rx="3"
            fill={`url(#${id}-weapon)`}
            stroke="#8bb0cc"
            strokeWidth=".8"
          />
          <path
            d="M-13-4h5m-7 2v4"
            stroke="white"
            strokeWidth=".8"
            opacity=".9"
            strokeLinecap="round"
          />
          <path
            d="M-12 1h2m-2 2h2"
            stroke="#7b9fbb"
            strokeWidth=".65"
            strokeLinecap="round"
          />
          <path
            d="M-8-4h7v8h-7Z"
            fill="#547c9e"
            stroke="#b2d9ef"
            strokeWidth=".55"
          />
          <path
            d="M-9-5h7m-7 10h7"
            stroke="#f0fbff"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path d="M-5-5h3v10h-3Z" stroke="#ceefff" strokeWidth="1.3" />
          <ellipse
            className="calculator-muzzle"
            rx="2"
            ry="4.3"
            fill="#f56680"
            stroke="#fff0ed"
            strokeWidth="1"
          />
          <ellipse rx="3.8" ry="5.5" fill={`url(#${id}-led)`} />
          <ellipse cx=".3" cy="-.6" rx=".75" ry="2.2" fill="#ffe6db" />
          <rect
            x="-14"
            y="-10"
            width="7"
            height="4.5"
            rx="1.5"
            fill="#a1bed4"
            stroke="#729bb9"
            strokeWidth=".6"
          />
          <path d="M-12-8h2" stroke="#e8f8ff" strokeWidth=".6" />
          <circle
            cx="-8.8"
            cy="-7.7"
            r="1.05"
            fill="#81e3ef"
            stroke="#e5ffff"
            strokeWidth=".35"
          />
        </g>
      </g>
      {flying && !crying && (
        <g className="calculator-flight" transform="translate(0 10)">
          <ellipse cx="50" cy="96" rx="33" ry="21" fill={`url(#${id}-aura)`} />
          <path
            className="calculator-jet"
            d="M31 85q19-6 38 0l-12 31H43Z"
            fill={`url(#${id}-jet)`}
          />
          <path
            className="calculator-thrust-rings"
            d="M32 88q18 8 36 0M36 97q14 6 28 0M42 106q8 4 16 0"
            stroke="#bef3ff"
            strokeWidth="1.3"
            opacity=".8"
          />
          <path
            className="calculator-hot-core"
            d="M43 85q7-2 14 0l-7 22Z"
            fill={`url(#${id}-jet)`}
          />
          <g className="calculator-hover-ring">
            <ellipse
              cx="50"
              cy="101"
              rx="27"
              ry="6.5"
              stroke="#8cd8ff"
              strokeWidth="1.2"
              opacity=".7"
            />
            <ellipse
              className="calculator-ring-orbit"
              cx="50"
              cy="101"
              rx="27"
              ry="6.5"
              stroke="#e2faff"
              strokeWidth="1.7"
              strokeDasharray="12 8 3 14"
              strokeLinecap="round"
            />
            <ellipse
              cx="50"
              cy="101"
              rx="22.5"
              ry="4.5"
              stroke="#6abbf4"
              strokeWidth=".65"
              opacity=".5"
            />
          </g>
          <ellipse
            cx="50"
            cy="86"
            rx="17"
            ry="3.4"
            fill="#95e9ff"
            stroke="#e7fcff"
            strokeWidth="1"
          />
          {[
            [-22, 98],
            [-15, 105],
            [-7, 114],
            [10, 110],
            [20, 101],
            [27, 95],
          ].map(([dx, y], n) => (
            <g
              key={n}
              className="calculator-spark"
              style={{ animationDelay: `${-n * 0.27}s` }}
            >
              <path
                d={`M${50 + dx!} ${y}v${n % 2 ? 3 : 2}`}
                stroke={n % 2 ? '#bbecff' : '#75bdff'}
                strokeWidth={n % 2 ? 1.1 : 1.5}
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      )}
      <rect
        x="21"
        data-companion-solid
        y="11"
        width="60"
        height="77"
        rx="10"
        fill="#8da8cb"
        stroke="#eaf6ff"
        strokeWidth="1.5"
      />
      <rect
        x="18"
        data-companion-solid
        y="8"
        width="60"
        height="77"
        rx="10"
        fill={`url(#${id}-body)`}
        stroke="#f4fcff"
        strokeWidth="1.8"
      />
      <path
        d="M23 29V19q0-6 7-6h35"
        stroke="white"
        strokeWidth="1.5"
        opacity=".8"
        strokeLinecap="round"
      />
      <rect
        x="25"
        y="18"
        width="46"
        height="29"
        rx="5"
        fill="#94afc5"
        stroke="#f1f9ff"
        strokeWidth="1.3"
      />
      <rect
        x="27"
        y="20"
        width="42"
        height="25"
        rx="3.5"
        fill={`url(#${id}-screen)`}
      />
      <path d="M29 23h27l-8 6H29Z" fill="#d1f8ff" opacity=".1" />
      <g
        className="companion-eyes"
        stroke="#bdedff"
        strokeWidth="3"
        strokeLinecap="round"
      >
        {flat ? (
          <path d="M33 34h9m13 0h9" />
        ) : crying ? (
          <>
            <path
              d="m33 30 9-3m13 0 9 3M34 34q4-4 8 0m14 0q4-4 8 0"
              strokeWidth="2"
            />
            <path d="M35 37v5m27-5v5" stroke="#8ad8ff" strokeWidth="2.5" />
          </>
        ) : surprised ? (
          <>
            <ellipse
              cx="38"
              cy="33"
              rx="2.5"
              ry="5"
              fill="#d9f7ff"
              stroke="none"
            />
            <ellipse
              cx="60"
              cy="33"
              rx="2.5"
              ry="5"
              fill="#d9f7ff"
              stroke="none"
            />
          </>
        ) : (
          <>
            <path d="m33 29 9 2m13 0 9-2" strokeWidth="1.4" />
            <path d="M35 35h6m16 0h6" />
          </>
        )}
      </g>
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3].map((col) => (
          <g key={`${row}-${col}`}>
            <rect
              x={26 + col * 11}
              y={53 + row * 9}
              width="8"
              height="6.5"
              rx="1.9"
              fill={
                col === 3
                  ? row === 2
                    ? '#eca887'
                    : '#97afdb'
                  : `url(#${id}-key)`
              }
              stroke={col === 3 ? '#f1e2de' : '#e9f6ff'}
              strokeWidth=".6"
            />
            <path
              d={`M${28 + col * 11} ${54 + row * 9}h4`}
              stroke="#fff"
              opacity=".65"
              strokeWidth=".65"
            />
          </g>
        )),
      )}
      <path
        d="M39 81h18"
        stroke="#6f8fae"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
