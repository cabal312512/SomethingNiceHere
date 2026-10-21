import { memo, useId, type CSSProperties } from 'react';
import type { CloudRoomProp } from './cloud-room-layout';

/** Glass has distinct rims, back faces and fine reflections; its light lives inside the vessel. */
export const CloudRoomPropArt = memo(function CloudRoomPropArt({
  kind,
  color,
  lit = false,
  variant = 0,
}: {
  kind: CloudRoomProp;
  color: string;
  lit?: boolean;
  variant?: number;
}) {
  const id = 'dream-' + useId().replaceAll(':', '');
  if (kind === 'dream-hook')
    return (
      <svg viewBox="0 0 20 30" fill="none" aria-hidden="true">
        <path
          d="M10 2v9c-10-1-9 15 0 15 6 0 8-5 6-9"
          stroke="#a6b8ba"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M9 2v10c-7 0-8 12 0 13"
          stroke="#fff1ca"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="10" cy="3" r="2" fill="#fff6db" />
      </svg>
    );
  if (kind === 'dream-crane')
    return (
      <svg
        viewBox="0 0 100 72"
        fill="none"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="m45 41-38-29 17 42 24 7 18-14 25-30-29 19-6-19-5 3Z"
          fill={color}
          stroke="#fcfff7"
          strokeWidth="1.8"
        />
        <path
          d="m45 41 6-38 11 33-14 25Z"
          fill="#fff8ef"
          fillOpacity=".88"
          stroke="#f9fffa"
          strokeWidth="1.3"
        />
        <path
          d="m45 41-21 13L7 12m41 49 14-25 29-19-25 30Z"
          stroke="#94b4c3"
          strokeOpacity=".65"
          strokeWidth="1.1"
        />
        <path
          d="m62 36 15 4 5-18 11-1-13-6-11 16Z"
          fill={color}
          stroke="#f5fff4"
          strokeWidth="1.4"
        />
        <path
          d="m77 40 3-25 2 7m-37 19 17-5M21 25l20 17"
          stroke="#fff"
          strokeWidth="1.2"
          strokeOpacity=".8"
        />
        <circle cx="81" cy="19" r=".7" fill="#668896" />
        <path d="M50 12v-9" stroke="#f0e6c8" strokeWidth="1.2" />
      </svg>
    );
  if (kind === 'dream-box')
    return (
      <svg
        viewBox="0 0 80 84"
        fill="none"
        aria-hidden="true"
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient id={id} x2=".4" y2="1">
            <stop stopColor="#fff0d8" />
            <stop offset="1" stopColor={color} />
          </linearGradient>
        </defs>
        <circle cx="40" cy="7" r="5" stroke="#f7e4ba" strokeWidth="1.6" />
        <path
          d="m12 32 28-14 28 14v37L40 80 12 67Z"
          fill={`url(#${id})`}
          stroke="#fff2d8"
          strokeWidth="1.6"
        />
        <path
          d="m12 32 28 12 28-12M40 44v36"
          stroke="#b7a792"
          strokeWidth="1.3"
        />
        <path
          d="M12 39 40 51l28-13M34 21l28 14M17 64v-9m0 8 9 4m31 1 7-3v-8"
          stroke="#fff7df"
          strokeWidth="1.3"
        />
        <path d="m31 39 7 3v9l-7-3Z" fill="#d4b77e" stroke="#fff0bb" />
        <circle cx="35" cy="45" r="1" fill="#8f927d" />
        <path d="m45 28 8 4-8 4-8-4Z" stroke="#ddcaa9" />
      </svg>
    );
  if (kind === 'dream-glass')
    return (
      <svg viewBox="0 0 80 72" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2=".8" y2="1">
            <stop stopColor="#f5ffff" stopOpacity=".8" />
            <stop offset=".43" stopColor={color} stopOpacity=".2" />
            <stop offset="1" stopColor="#c9f5f1" stopOpacity=".55" />
          </linearGradient>
        </defs>
        {variant % 3 === 0 ? (
          <>
            <ellipse
              cx="40"
              cy="39"
              rx="29"
              ry="23"
              fill={`url(#${id})`}
              stroke="#eafff7"
              strokeWidth="2"
            />
            <ellipse
              cx="40"
              cy="34"
              rx="22"
              ry="15"
              stroke="#f8ffff"
              strokeOpacity=".65"
            />
            <path
              d="m24 27 10-4m12 29 10-4"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        ) : variant % 3 === 1 ? (
          <>
            <path
              d="M27 13h27v12l9 10v24q-22 12-45 0V35l9-10Z"
              fill={`url(#${id})`}
              stroke="#f2fff8"
              strokeWidth="2"
            />
            <ellipse
              cx="40"
              cy="14"
              rx="14"
              ry="4"
              fill="#d6eeee"
              stroke="#f6fff8"
            />
            <path
              d="M25 36v15m22 7 9-3"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="m13 42 17-23h24l15 23-28 22Z"
              fill={`url(#${id})`}
              stroke="#f0ffff"
              strokeWidth="1.8"
            />
            <path
              d="m13 42 28 22 13-45-24 0 11 45m-28-22h56"
              stroke="#f0fffc"
              strokeOpacity=".7"
              strokeWidth="1.3"
            />
            <path d="m29 25 13-2" stroke="#fff" strokeWidth="2" />
          </>
        )}
      </svg>
    );
  const elixir = kind === 'dream-elixir';
  const silhouette = elixir
    ? 'M30 17h20v13c0 7 16 13 17 29l-3 24c-1 10-47 10-48 0l-3-24c1-16 17-22 17-29Z'
    : 'M15 23h50v7l-4 8 3 39c1 13-49 13-48 0l3-39-4-8Z';
  return (
    <svg
      className={`dream-vessel ${elixir ? 'dream-elixir' : ''}`}
      data-lit={lit}
      viewBox="0 0 80 100"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1=".1" x2=".9" y2="1">
          <stop stopColor="#f2ffff" stopOpacity=".78" />
          <stop offset=".3" stopColor="#d2f4ee" stopOpacity=".14" />
          <stop offset=".7" stopColor="#c3d8f5" stopOpacity=".2" />
          <stop offset="1" stopColor="#f1fff5" stopOpacity=".72" />
        </linearGradient>
        <linearGradient id={`${id}-liquid`} x2=".3" y2="1">
          <stop stopColor="#efffa6" />
          <stop offset=".45" stopColor="#c0ec87" stopOpacity=".85" />
          <stop offset="1" stopColor="#69cda7" stopOpacity=".72" />
        </linearGradient>
        <radialGradient id={`${id}-light`}>
          <stop stopColor="#fffce9" />
          <stop
            offset=".27"
            stopColor={elixir ? '#edffaf' : color}
            stopOpacity=".85"
          />
          <stop
            offset="1"
            stopColor={elixir ? '#dcff96' : color}
            stopOpacity="0"
          />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d={silhouette} />
        </clipPath>
      </defs>
      <circle
        cx="40"
        cy={elixir ? 7 : 10}
        r="5"
        stroke="#e9d4a3"
        strokeWidth="1.6"
      />
      <path
        d={silhouette}
        fill={`url(#${id}-glass)`}
        stroke="#ebfff9"
        strokeWidth="1.5"
      />
      <path
        d={silhouette}
        transform="translate(2 1) scale(.95)"
        stroke="#a1c6d3"
        strokeOpacity=".3"
        strokeWidth=".8"
      />
      <g clipPath={`url(#${id}-clip)`}>
        {elixir ? (
          <>
            <path d="M9 61q15-5 31-1t32-2v37H9Z" fill={`url(#${id}-liquid)`} />
            <ellipse
              cx="40"
              cy="60"
              rx="26"
              ry="4.5"
              fill="#e4ffb9"
              fillOpacity=".8"
              stroke="#f6ffd0"
              strokeWidth=".9"
            />
            <path
              d="M18 79q21 6 44 0m-42 4q19 5 40 0"
              stroke="#e8ffcd"
              strokeOpacity=".55"
              strokeWidth="1.2"
            />
            <g className="dream-liquid-bubbles" fill="#f6ffcc">
              {[
                [27, 72, 1.7],
                [48, 81, 1.2],
                [41, 67, 0.9],
                [54, 69, 1.5],
                [35, 84, 1],
              ].map(([x, y, r], i) => (
                <circle key={i} cx={x} cy={y} r={r} />
              ))}
            </g>
          </>
        ) : (
          <>
            <ellipse
              cx="40"
              cy="80"
              rx="23"
              ry="4"
              stroke={color}
              strokeOpacity=".42"
            />
            <path
              d="m24 68 14-16 16 12-9 12"
              stroke={color}
              strokeOpacity=".27"
              strokeWidth=".8"
            />
          </>
        )}
        <ellipse
          className="dream-inner-glow"
          cx="40"
          cy="62"
          rx="40"
          ry="38"
          fill={`url(#${id}-light)`}
        />
        {!elixir &&
          Array.from({ length: 8 }, (_, n) => (
            <g
              className="dream-mote"
              style={{ animationDelay: `${-n * 0.73 - variant * 0.21}s` }}
              key={n}
            >
              <circle
                cx={25 + ((n * 19) % 32)}
                cy={39 + ((n * 13) % 38)}
                r={n % 3 === 0 ? 2.1 : 1.3}
                fill={n % 3 === 0 ? '#fffbe5' : color}
              />
              <circle
                cx={25 + ((n * 19) % 32)}
                cy={39 + ((n * 13) % 38)}
                r={n % 3 === 0 ? 5.5 : 3.7}
                fill={color}
                opacity=".16"
              />
            </g>
          ))}
      </g>
      {elixir ? (
        <>
          <rect
            x="29"
            y="14"
            width="22"
            height="9"
            rx="2.5"
            fill="#b5c5cd"
            stroke="#efffff"
            strokeWidth="1.3"
          />
          <path d="M31 16h18m-16 4h14" stroke="#fff4ce" strokeWidth="1.1" />
          <path
            d="M27 30q13 5 26 0M24 39q16 8 32 0"
            stroke="#f8e5b2"
            strokeWidth="1.1"
          />
          <path
            d="m40 43 3 4 5 1-4 3 1 5-5-2-5 2 1-5-4-3 5-1Z"
            stroke="#f8ffe5"
            strokeWidth=".9"
          />
          <path
            d="M23 49q-5 10-3 20m36-17q5 12 3 23M24 84q12 3 20 2"
            stroke="#fff"
            strokeOpacity=".82"
            strokeWidth="2.3"
          />
        </>
      ) : (
        <>
          <ellipse
            cx="40"
            cy="24"
            rx="25"
            ry="5"
            fill="#c7e0db"
            fillOpacity=".65"
            stroke="#effff8"
            strokeWidth="1.7"
          />
          <ellipse
            cx="40"
            cy="23"
            rx="20"
            ry="2.7"
            stroke="#9dbfc5"
            strokeOpacity=".8"
            strokeWidth=".8"
          />
          <path
            d="m17 29 3 8m43-8-3 8M23 42l-1 23m32 15 4-4"
            stroke="#fff"
            strokeWidth="2.2"
            strokeOpacity=".8"
          />
          <path d="M16 31q24 8 48 0" stroke="#eedcae" strokeWidth="1.3" />
          <path d="m36 32 4 7 4-7" stroke="#d8bc86" strokeWidth="1.1" />
        </>
      )}
      <ellipse
        cx="40"
        cy="87"
        rx="21"
        ry="3"
        stroke="#f4fff9"
        strokeOpacity=".75"
        strokeWidth="1.2"
      />
      <circle
        cx={elixir ? 25 : 23}
        cy={elixir ? 43 : 38}
        r="1.5"
        fill="#fff"
        opacity=".9"
      />
    </svg>
  );
});

function CloudRoomConstellations({ height: h }: { height: number }) {
  // Recognizable principal-star outlines, arranged schematically for the room.
  // Reference charts: https://iauarchive.eso.org/public/themes/constellations/
  const halo = 'dream-star-halo-' + useId().replaceAll(':', '');
  const size = Math.max(0.72, Math.min(1.1, h / 800));
  const diagrams = [
    {
      name: 'Cassiopeia',
      x: 180,
      y: h * 0.8,
      rotate: -12,
      // Caph, Schedar, Gamma Cas, Ruchbah, Segin: the familiar five-star W.
      points: [
        [77.5, 8.2, 2.1],
        [30.6, 47.2, 2.4],
        [2.1, -3.2, 2.2],
        [-42.4, 1.1, 1.8],
        [-77.5, -47.2, 1.6],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
      ],
    },
    {
      name: 'Cygnus',
      x: 598,
      y: h * 0.55,
      rotate: 18,
      // Deneb, Sadr, Delta Cyg, Gienah, Albireo: the Northern Cross.
      points: [
        [-57.1, -77.5, 2.6],
        [-27.6, -30.3, 2.1],
        [32.9, -76.1, 1.7],
        [-74, 23.9, 1.9],
        [74, 77.5, 1.6],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [1, 3],
        [1, 4],
      ],
    },
    {
      name: 'Ursa Major — Big Dipper',
      x: 850,
      y: h * 0.8,
      rotate: 8,
      // Dubhe, Merak, Phecda, Megrez, Alioth, Mizar, Alkaid.
      points: [
        [66.7, -36, 2.4],
        [77.5, -4.1, 2],
        [34.9, 20.9, 1.9],
        [14.8, 1.4, 1.5],
        [-18.3, 6.2, 2.3],
        [-45.5, 7.9, 2.1],
        [-77.5, 36, 2.3],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [3, 4],
        [4, 5],
        [5, 6],
      ],
    },
    {
      name: 'Orion',
      x: 382,
      y: h * 0.47,
      rotate: -8,
      // Betelgeuse, Bellatrix, Meissa; Mintaka, Alnilam, Alnitak; Saiph, Rigel.
      points: [
        [-37.3, -53.8, 2.5],
        [17.7, -45.8, 2.1],
        [-0.6, -72.5, 1.3],
        [5.2, 3.1, 1.5],
        [-2.5, 9.7, 1.9],
        [-10.9, 15.1, 1.7],
        [-23.7, 72.5, 1.8],
        [37.3, 61.6, 2.6],
      ],
      edges: [
        [0, 2],
        [2, 1],
        [1, 3],
        [3, 4],
        [4, 5],
        [5, 0],
        [5, 6],
        [6, 7],
        [7, 3],
      ],
    },
    {
      name: 'Lyra',
      x: 153,
      y: h * 0.275,
      rotate: -38,
      // Vega, Zeta, Delta, Gamma, Beta and Epsilon Lyrae.
      points: [
        [35.2, -41.4, 2.7],
        [11.3, -22.3, 1.6],
        [-19.4, -11.3, 1.8],
        [-35.2, 55, 2.1],
        [-5.7, 44.8, 2.1],
        [12.3, -55, 1.5],
      ],
      edges: [
        [0, 1],
        [0, 5],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 1],
      ],
    },
    {
      name: 'Delphinus',
      x: 850,
      y: h * 0.275,
      rotate: 62,
      // Alpha, Beta, Gamma, Delta and Epsilon Delphini: diamond and trailing tail.
      points: [
        [1.2, -50, 2.2],
        [12.8, -20, 2.4],
        [-37.2, -55, 1.9],
        [-19.8, -31, 1.7],
        [37.2, 55, 1.8],
      ],
      edges: [
        [0, 1],
        [1, 3],
        [3, 2],
        [2, 0],
        [1, 4],
      ],
    },
    {
      name: 'Triangulum',
      x: 100,
      y: h * 0.54,
      rotate: -16,
      points: [
        [-27, -48, 1.9],
        [34, 34, 2.1],
        [-29, 48, 1.7],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    },
    {
      name: 'Corona Borealis',
      x: 887,
      y: h * 0.56,
      rotate: 14,
      points: [
        [-59, -18, 1.5],
        [-46, 15, 1.8],
        [-21, 37, 2.2],
        [7, 42, 2.7],
        [31, 26, 1.9],
        [48, 3, 1.6],
        [58, -29, 1.5],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
      ],
    },
    {
      name: 'Aquila',
      x: 650,
      y: h * 0.17,
      rotate: -12,
      points: [
        [-10, -16, 2.8],
        [-24, -39, 1.8],
        [4, 3, 1.9],
        [-66, 26, 1.7],
        [67, 29, 1.9],
        [19, 53, 1.5],
      ],
      edges: [
        [1, 0],
        [0, 2],
        [2, 3],
        [2, 4],
        [4, 5],
        [5, 3],
      ],
    },
    {
      name: 'Leo',
      x: 362,
      y: h * 0.17,
      rotate: 4,
      points: [
        [19, -42, 1.6],
        [43, -29, 1.9],
        [38, -5, 2.1],
        [8, 10, 2.1],
        [22, 40, 2.8],
        [-34, 33, 2.1],
        [-69, 6, 2.2],
        [-24, -1, 1.7],
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 3],
      ],
    },
  ];
  return (
    <g className="dream-constellations" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={halo}>
          <stop stopColor="#f7fcff" stopOpacity=".95" />
          <stop offset=".3" stopColor="#deedff" stopOpacity=".65" />
          <stop offset="1" stopColor="#bedbff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {diagrams.map((map, n) => (
        <g
          key={map.name}
          data-constellation={map.name}
          transform={`translate(${map.x} ${map.y}) rotate(${map.rotate}) scale(${size})`}
        >
          <g
            className="dream-chart-lines"
            stroke="#cee7ff"
            strokeWidth=".8"
            strokeOpacity=".65"
          >
            {map.edges.map(([a, b], i) => (
              <path
                key={i}
                d={`M${map.points[a!]![0]} ${map.points[a!]![1]}L${map.points[b!]![0]} ${map.points[b!]![1]}`}
              />
            ))}
          </g>
          <path
            d="M-19-17a86 86 0 0 1 112 34"
            stroke="#cee4ff"
            strokeWidth=".55"
            strokeDasharray="2 7"
            strokeOpacity=".26"
          />
          <path
            d="m-24-17 4-3m108 24 5-1"
            stroke="#e9eaff"
            strokeWidth=".8"
            strokeOpacity=".45"
          />
          {map.points.map(([x, y, r], i) => (
            <g
              key={i}
              className="dream-constellation-star"
              transform={`translate(${x} ${y})`}
              style={
                {
                  '--star-onset': 160 + ((n * 11 + i * 7) % 41) * 68,
                  '--star-cycle': `${3600 + ((n * 37 + i * 19) % 7) * 430}ms`,
                  '--star-phase': `${-((n * 61 + i * 43) % 19) * 210}ms`,
                } as CSSProperties
              }
            >
              <g className="dream-star-breathe">
                <circle r={r! * 6} fill={`url(#${halo})`} opacity=".7" />
                <circle r={r! * 2.6} fill={`url(#${halo})`} opacity=".55" />
                <circle
                  r={r! * 1.2}
                  fill={i % 2 ? '#f4faff' : '#fff6df'}
                  stroke="#fcffff"
                  strokeWidth=".65"
                />
                {r! > 2 && (
                  <>
                    <path
                      d={`M0-${r! * 4}v${r! * 8}M-${r! * 4} 0h${r! * 8}`}
                      stroke="#edf5ff"
                      strokeWidth=".9"
                      strokeOpacity=".88"
                    />
                    <circle
                      r={r! + 3}
                      stroke="#e3efff"
                      strokeWidth=".5"
                      strokeOpacity=".25"
                    />
                  </>
                )}
              </g>
            </g>
          ))}
          {[
            [10, 57],
            [47, -28],
            [99, 60],
            [-31, 8],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`} opacity=".42">
              <circle r=".9" fill="#d9ebff" />
              {i === 1 && (
                <path d="M-2.5 0h5M0-2.5v5" stroke="#e9f2ff" strokeWidth=".5" />
              )}
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

export const CloudRoomBackdrop = memo(function CloudRoomBackdrop({
  height: h,
}: {
  height: number;
}) {
  const id = 'dream-room-' + useId().replaceAll(':', '');
  return (
    <svg
      className="core-backdrop"
      viewBox={`0 0 1000 ${h}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-night`} x2=".2" y2="1">
          <stop stopColor="#253d6f" stopOpacity=".79" />
          <stop offset=".54" stopColor="#385a7d" stopOpacity=".72" />
          <stop offset="1" stopColor="#5d5c82" stopOpacity=".76" />
        </linearGradient>
        <linearGradient id={`${id}-wood`} x2="0" y2="1">
          <stop stopColor="#f5e4c4" />
          <stop offset=".45" stopColor="#ddc29b" />
          <stop offset="1" stopColor="#c4a682" />
        </linearGradient>
        <pattern
          id={`${id}-grain`}
          width="128"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 4q32 4 63 0t65 0M13 10q22-3 43 0m19 1h37"
            stroke="#ad8d68"
            strokeOpacity=".26"
            strokeWidth=".65"
          />
          <path d="M126 0v16" stroke="#ac906f" strokeOpacity=".5" />
          <path
            d="M1 0v16M0 1h126"
            stroke="#fff1d4"
            strokeOpacity=".6"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id={`${id}-side`} x2="1" y2="0">
          <stop stopColor="#c4a682" />
          <stop offset=".5" stopColor="#ddc29b" />
          <stop offset="1" stopColor="#f5e4c4" />
        </linearGradient>
        <pattern
          id={`${id}-vertical-grain`}
          width="16"
          height="128"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M4 0q4 32 0 63t0 65M10 13q-3 22 0 43m1 19v37"
            stroke="#ad8d68"
            strokeOpacity=".26"
            strokeWidth=".65"
          />
          <path d="M0 126h16" stroke="#ac906f" strokeOpacity=".45" />
          <path
            d="M1 0v128M0 1h16"
            stroke="#fff1d4"
            strokeOpacity=".55"
            strokeWidth="1"
          />
        </pattern>
        <radialGradient id={`${id}-mist`} cx=".5" cy=".3" r=".75">
          <stop stopColor="#ece4ff" stopOpacity=".075" />
          <stop offset="1" stopColor="#e0fbfa" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={`M0 0h1000v${h}H0Z`} fill={`url(#${id}-night)`} />
      <path d={`M0 0h1000v${h}H0Z`} fill={`url(#${id}-mist)`} />
      <CloudRoomConstellations height={h} />
      {[0, h - 16].map((y) => (
        <g key={y}>
          <path d={`M0 ${y}h1000v16H0Z`} fill={`url(#${id}-wood)`} />
          <path d={`M0 ${y}h1000v16H0Z`} fill={`url(#${id}-grain)`} />
          <path d={`M0 ${y + 1}h1000`} stroke="#fff1d4" strokeWidth="1.5" />
          <path
            d={`M0 ${y + 15}h1000`}
            stroke="#b79b7c"
            strokeOpacity=".7"
            strokeWidth="1"
          />
          {[80, 208, 336, 464, 592, 720, 848, 976].map((x) => (
            <g key={x}>
              <circle cx={x} cy={y + 5} r=".9" fill="#ad9578" />
              <circle cx={x + 0.3} cy={y + 4.5} r=".35" fill="#fff0d4" />
            </g>
          ))}
        </g>
      ))}
      {[0, 984].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="16"
            width="16"
            height={h - 32}
            fill={`url(#${id}-side)`}
          />
          <rect
            x={x}
            y="16"
            width="16"
            height={h - 32}
            fill={`url(#${id}-vertical-grain)`}
          />
          <path
            d={`M${x + 1} 16V${h - 16}M${x + 15} 16V${h - 16}`}
            stroke="#fff0cd"
            strokeWidth="1"
            strokeOpacity=".6"
          />
          {Array.from({ length: Math.floor((h - 48) / 128) }, (_, n) => (
            <g key={n}>
              <circle cx={x + 6} cy={48 + n * 128} r=".9" fill="#ad9578" />
              <circle cx={x + 5.7} cy={47.5 + n * 128} r=".35" fill="#fff0d4" />
            </g>
          ))}
        </g>
      ))}
      <path
        d={`m0 0 16 16M1000 0l-16 16M0 ${h}l16-16m968 0 16 16`}
        stroke="#fff0ce"
        strokeOpacity=".55"
        strokeWidth="1"
      />
      {[
        [40, 0.24],
        [242, 0.2],
        [371, 0.1],
        [647, 0.13],
        [793, 0.29],
        [904, 0.09],
        [657, 0.65],
        [112, 0.7],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${h * y!})`} opacity=".3">
          <path d="M0-3v6m-3-3h6" stroke="#f2fff6" strokeWidth=".8" />
          <circle r=".8" fill="#fff8dc" />
        </g>
      ))}
    </svg>
  );
});
