import { useId } from 'react';
import { burrowLayout, surfaceHeight } from './burrow-layout';

export function BurrowBackdrop({ height: h }: { height: number }) {
  const id = 'burrow-' + useId().replaceAll(':', '');
  const { ceiling, floor, left, right, entrance } = burrowLayout(h);
  const cavity = `M${entrance.left} ${entrance.top - 12}H${entrance.right}V${ceiling}H${right}V${floor}H${left}V${ceiling}H${entrance.left}Z`;
  const earth = `M0 ${surfaceHeight(h, 0)}${Array.from({ length: 50 }, (_, n) => `L${(n + 1) * 20} ${surfaceHeight(h, (n + 1) * 20)}`).join('')}V${h}H0Z`;
  return (
    <svg
      className="core-backdrop burrow-backdrop"
      viewBox={`0 0 1000 ${h}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-earth`} x2=".15" y2="1">
          <stop stopColor="#bca58c" />
          <stop offset="1" stopColor="#a38b73" />
        </linearGradient>
        <pattern
          id={`${id}-grain`}
          width="78"
          height="51"
          patternUnits="userSpaceOnUse"
        >
          <g fill="#543d2c" opacity=".17">
            <ellipse cx="12" cy="13" rx="2.4" ry="1.3" />
            <ellipse cx="56" cy="36" rx="1.6" ry="1" />
            <circle cx="70" cy="8" r=".8" />
            <circle cx="28" cy="42" r="1" />
          </g>
          <g fill="#f8dfb9" opacity=".32">
            <ellipse cx="43" cy="18" rx="2.7" ry="1.2" />
            <ellipse cx="7" cy="40" rx="1.6" ry="1" />
          </g>
        </pattern>
        <mask id={`${id}-soil`}>
          <path d={earth} fill="white" />
          <path d={cavity} fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${id}-soil)`}>
        <path d={earth} fill={`url(#${id}-earth)`} />
        <path d={earth} fill={`url(#${id}-grain)`} />
      </g>
      <g fill="#d4b58c" stroke="#efdab7" strokeWidth="1.5">
        <path
          d={`M${entrance.left - 11} ${entrance.top - 11}h11V${ceiling + 11}h-11ZM${entrance.right} ${entrance.top - 9}h11V${ceiling + 11}h-11Z`}
        />
        <path
          d={`M${entrance.right - 6} ${entrance.top + 3}h18v7h-18Z`}
          fill="#c9a680"
        />
      </g>
      <path
        d={`M${entrance.left - 8} ${entrance.top - 5}V${ceiling + 5}M${entrance.right + 8} ${entrance.top - 4}V${ceiling + 5}`}
        stroke="#f7e2bf"
        strokeWidth="1.2"
      />
      <circle
        className="burrow-entry-pivot"
        cx={entrance.left}
        cy={entrance.top - 4}
        r="5"
        fill="#b7bec0"
        stroke="#e9ece2"
        strokeWidth="1.5"
      />
      <circle cx={entrance.left} cy={entrance.top - 4} r="1.8" fill="#8e9b9e" />
      <g fill="#d7b994" stroke="#f0dcbc" strokeWidth="1.4">
        <rect
          x={entrance.left + 16}
          y={entrance.top + 8}
          width="5"
          height={ceiling - entrance.top + 48}
          rx="2"
        />
        <rect
          x={entrance.right - 21}
          y={entrance.top + 8}
          width="5"
          height={ceiling - entrance.top + 48}
          rx="2"
        />
        {Array.from(
          { length: Math.floor((ceiling - entrance.top + 27) / 15) },
          (_, n) => (
            <g key={n}>
              <rect
                x={entrance.left + 19}
                y={entrance.top + 20 + n * 15}
                width={entrance.right - entrance.left - 38}
                height="5"
                rx="1.5"
                fill="#ead0a7"
              />
              <path
                d={`M${entrance.left + 23} ${entrance.top + 21 + n * 15}h${entrance.right - entrance.left - 46}`}
                stroke="#fff0d0"
                strokeWidth="1"
              />
            </g>
          ),
        )}
      </g>
      {[
        [0, entrance.left - 5],
        [entrance.right + 5, 1000],
      ].map(([a, b]) => (
        <path
          key={a}
          d={`M${a} ${surfaceHeight(h, a!) - 3}${Array.from(
            { length: Math.ceil((b! - a!) / 20) },
            (_, n) => {
              const x = Math.min(b!, a! + (n + 1) * 20);
              return `L${x} ${surfaceHeight(h, x) - 3}`;
            },
          ).join('')}`}
          stroke="#abd596"
          strokeWidth="6"
        />
      ))}
      {[44, 86, 288, 418, 615, 879, 939].map((x, n) => (
        <g key={x} transform={`translate(${x} ${surfaceHeight(h, x) - 4})`}>
          <path
            d={`M0 0q-2-${8 + (n % 3) * 3}-7-${10 + (n % 3) * 3}M0 0q2-8 7-12`}
            stroke="#96bf82"
            strokeWidth="1.8"
          />
          {n % 3 === 1 && (
            <>
              <path d="M0-2v-18" stroke="#91b782" strokeWidth="1.5" />
              <g
                transform="translate(0 -20)"
                fill={n % 2 ? '#f5d59b' : '#d8c9ed'}
              >
                {[0, 60, 120].map((a) => (
                  <ellipse key={a} rx="3" ry="7" transform={`rotate(${a})`} />
                ))}
              </g>
              <circle cy="-20" r="2.6" fill="#fff0c9" />
            </>
          )}
        </g>
      ))}
      {[65, 343, 902].map((x, n) => (
        <g key={x} transform={`translate(${x} ${surfaceHeight(h, x) - 3})`}>
          <path
            d="M-10 0q2-11 11-11 9 0 12 11Z"
            fill={['#d5c2a5', '#b7c5ca', '#d7bdaf'][n]}
            stroke="#e5d7bb"
            strokeWidth="1.2"
          />
          <path d="m-4-6 8-2" stroke="#f2e9d3" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}

export function BurrowFloor({ height: h }: { height: number }) {
  const { ceiling, floor, left, right, entrance } = burrowLayout(h);
  const horizontal = [
    [left, entrance.left],
    [entrance.right, right],
  ] as const;
  return (
    <svg
      className="core-foreground burrow-floor"
      viewBox={`0 0 1000 ${h}`}
      fill="none"
      aria-hidden="true"
    >
      <g fill="#d5b78c" stroke="#f0d9b2" strokeWidth="1">
        {horizontal.map(([a, b]) => (
          <rect key={a} x={a} y={ceiling} width={b - a} height="11" />
        ))}
        <rect
          x={left}
          y={ceiling + 11}
          width="11"
          height={floor - ceiling - 11}
        />
        <rect
          x={right - 11}
          y={ceiling + 11}
          width="11"
          height={floor - ceiling - 11}
        />
        <rect x={left} y={floor} width={right - left} height="17" />
      </g>
      <g stroke="#a88763" strokeOpacity=".42" strokeWidth="1">
        {horizontal.flatMap(([a, b]) =>
          Array.from({ length: Math.floor((b - a) / 64) }, (_, n) => (
            <path
              key={a + '-' + n}
              d={`M${a + (n + 1) * 64} ${ceiling + 1}v9`}
            />
          )),
        )}
        {Array.from({ length: Math.floor((floor - ceiling) / 64) }, (_, n) => (
          <path
            key={'side' + n}
            d={`M${left + 1} ${ceiling + 35 + n * 64}h9M${right - 10} ${ceiling + 35 + n * 64}h9`}
          />
        ))}
        {Array.from({ length: 15 }, (_, n) => (
          <path key={n} d={`M${left + n * 63} ${floor + 1}v15`} />
        ))}
      </g>
      <g stroke="#f7e2bb" strokeOpacity=".65" strokeWidth="1">
        <path
          d={`M${left + 3} ${ceiling + 13}V${floor - 2}M${right - 4} ${ceiling + 13}V${floor - 2}`}
        />
        <path d={`M${left} ${floor + 3}H${right}`} />
        {Array.from({ length: 14 }, (_, n) => (
          <path key={n} d={`M${left + 12 + n * 67} ${floor + 9}h28`} />
        ))}
      </g>
    </svg>
  );
}

export { BaseFurnitureArt as BurrowPropArt } from './BaseFurnitureArt';
