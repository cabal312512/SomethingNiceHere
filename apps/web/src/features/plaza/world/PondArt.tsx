import { useId } from 'react';
import { pondContour, pondGround, pondLayout } from './pond-layout';
import { SoilDefs } from './terrain-art';

export function PondBackdrop({ height }: { height: number }) {
  const id = 'pond-' + useId().replaceAll(':', '');
  const soil = pondContour(height) + `V${height}H0Z`;
  const { left, right } = pondLayout(height);
  return (
    <svg
      className="core-backdrop pond-backdrop"
      viewBox={`0 0 1000 ${height}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <SoilDefs id={id} />
        <linearGradient id={`${id}-sky`} x2=".25" y2="1">
          <stop stopColor="#d9f2ff" stopOpacity=".11" />
          <stop offset=".7" stopColor="#e4ffef" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1000" height={height} fill={`url(#${id}-sky)`} />
      <path d={soil} fill={`url(#${id}-earth)`} />
      <path d={soil} fill={`url(#${id}-grain)`} />
      {[
        [0, left - 2],
        [right + 2, 1000],
      ].map(([a, b]) => (
        <path
          key={a}
          d={`M${a} ${pondGround(height, a!) - 2}${Array.from(
            { length: Math.ceil((b! - a!) / 10) },
            (_, n) => {
              const x = Math.min(b!, a! + (n + 1) * 10);
              return `L${x} ${pondGround(height, x) - 2}`;
            },
          ).join('')}`}
          stroke="#abd596"
          strokeWidth="7"
        />
      ))}
      {[23, 165, 240, 800, 824, 868, 916, 970].map((x, n) => (
        <g key={x} transform={`translate(${x} ${pondGround(height, x) - 4})`}>
          <path
            d={`M0 0q-2-${8 + (n % 3) * 3}-7-${10 + (n % 3) * 3}M0 0q2-8 7-12`}
            stroke="#96bf82"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {n % 3 === 1 && (
            <>
              <path d="M5-7v-8" stroke="#96bf82" />
              <circle
                cx="5"
                cy="-16"
                r="3.3"
                fill={n % 2 ? '#f8deb0' : '#efc6dd'}
              />
              <circle cx="5" cy="-16" r="1" fill="#fff3ce" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

/** The water's front face tints submerged feet; the moving surface lives in the physics canvas. */
export function PondForeground({ height }: { height: number }) {
  const id = 'pond-water-' + useId().replaceAll(':', '');
  const { left, right, water } = pondLayout(height);
  const soil = pondContour(height) + `V${height}H0Z`;
  return (
    <svg
      className="core-foreground pond-water"
      viewBox={`0 0 1000 ${height}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2=".2" y2="1">
          <stop stopColor="#d2fbf3" stopOpacity=".4" />
          <stop offset=".4" stopColor="#88dfeb" stopOpacity=".45" />
          <stop offset="1" stopColor="#43b6d3" stopOpacity=".6" />
        </linearGradient>
        <mask
          id={`${id}-mask`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1000"
          height={height}
        >
          <rect
            x={left}
            y={water - 4}
            width={right - left}
            height={height - water + 4}
            fill="white"
          />
          <path d={soil} fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${id}-mask)`}>
        <path
          d={pondContour(height)}
          stroke="#e3f1d5"
          strokeWidth="8"
          opacity=".3"
        />
        <rect
          x={left}
          y={water}
          width={right - left}
          height={height - water}
          fill={`url(#${id})`}
        />
        <path
          d={`M${left} ${water}H${right}`}
          stroke="#e1ffff"
          strokeOpacity=".65"
          strokeWidth="1.4"
        />
        <path
          d={`M${left + 55} ${water + 14}h33m95 10h25m81-14h37m-188 24h45`}
          stroke="#dcffff"
          strokeOpacity=".3"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {[0.23, 0.47, 0.71, 0.84].map((t, n) => (
          <g
            key={n}
            className="pond-water-glint"
            style={{ animationDelay: `${-n * 1.3}s` }}
            stroke="#e6ffff"
            strokeOpacity=".6"
            strokeWidth="1"
            strokeLinecap="round"
          >
            <path
              d={`M${left + t * (right - left)} ${water + 8 + (n % 2) * 13}h5m-2.5-2v4`}
            />
          </g>
        ))}
        <path
          d={`M${left + 66} ${water + 12}q33-5 66 0t66-1m39 12q31-5 62 0t52-2`}
          stroke="#e2ffff"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity=".12"
        />
        {[0.23, 0.5, 0.68, 0.82].map((t, n) => (
          <circle
            key={`bubble-${n}`}
            className="pond-water-bubble"
            style={{ animationDelay: `${-n * 1.1}s` }}
            cx={left + t * (right - left)}
            cy={water + 17 + (n % 2) * 16}
            r={n % 2 ? 2.2 : 1.4}
            stroke="#d8fbff"
            strokeOpacity=".4"
            strokeWidth=".8"
          />
        ))}
      </g>
      {[right - 22].map((x, n) => (
        <g key={x}>
          <path
            d={`M${x} ${water}q-4-20-1-28m1 26q6-16 9-18`}
            stroke="#a4ca8c"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <ellipse
            cx={x + (n ? -7 : 7)}
            cy={water + 1}
            rx="9"
            ry="3.5"
            fill="#c0cfbf"
            stroke="#e0e5cb"
            strokeWidth="1"
          />
        </g>
      ))}
    </svg>
  );
}
