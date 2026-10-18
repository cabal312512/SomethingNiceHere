import { useId, type ReactNode } from 'react';
import type { HomeTourTarget } from './home-tour';

function MiniCard({
  target,
  x,
  y,
  w,
  h,
  children,
}: {
  target: HomeTourTarget;
  x: number;
  y: number;
  w: number;
  h: number;
  children?: ReactNode;
}) {
  return (
    <g className="sky-mini-card" data-home-tour={target}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="9"
        fill="#f0fff52a"
        stroke="#f4ffffb8"
        strokeWidth="1.2"
      />
      <path
        d={`M${x + 10} ${y + 2}h${w * 0.44}`}
        stroke="white"
        strokeOpacity=".6"
        strokeLinecap="round"
      />
      <g transform={`translate(${x} ${y})`}>{children}</g>
    </g>
  );
}

export function SkyScreenArt() {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 480 320"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}-glass`} x2=".75" y2="1">
          <stop stopColor="#f0ffff" stopOpacity=".63" />
          <stop offset=".42" stopColor="#c5f4fa" stopOpacity=".29" />
          <stop offset="1" stopColor="#c1d9ff" stopOpacity=".48" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x2="1" y2="1">
          <stop stopColor="#ffffff" />
          <stop offset=".45" stopColor="#d4f8ff" />
          <stop offset="1" stopColor="#a7d0ec" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x2="1" y2="1">
          <stop stopColor="#fff" stopOpacity=".25" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect
        x="5"
        y="7"
        width="470"
        height="308"
        rx="13"
        fill={`url(#${id}-glass)`}
        stroke={`url(#${id}-edge)`}
        strokeWidth="4"
      />
      <rect
        x="10"
        y="12"
        width="460"
        height="297"
        rx="9"
        stroke="#fff"
        strokeOpacity=".64"
      />
      <path
        d="M16 9h440M8 24v270"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17 312h442M474 22v279"
        stroke="#7fb8d9"
        strokeOpacity=".4"
        strokeWidth="2"
      />
      <path d="M18 17h200L18 241Z" fill={`url(#${id}-shine)`} />
      <path d="m354 16-97 291h37l97-291Z" fill="white" opacity=".06" />
      <path
        d="M13 24v-5q0-4 5-4h28m389 0h24q8 0 8 8v16M14 279v17q0 10 9 10h22"
        stroke="#fff"
        strokeOpacity=".88"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M465 278v15q0 9-9 9h-24"
        stroke="#c0dcf3"
        strokeWidth="3"
        strokeOpacity=".7"
        fill="none"
      />
      {[43, 141.5, 240, 338.5, 437].map((x) => (
        <g key={x}>
          <circle
            cx={x}
            cy="8"
            r="4"
            fill="#d3e9ec"
            stroke="#f8ffff"
            strokeWidth="1.5"
          />
          <circle cx={x} cy="8" r="1.8" fill="#77aaba" />
        </g>
      ))}
      <g opacity=".9">
        <circle cx="25" cy="28" r="3" fill="#ffc4bf" />
        <circle cx="36" cy="28" r="3" fill="#ffe4a7" />
        <circle cx="47" cy="28" r="3" fill="#a3ead9" />
      </g>
      <rect
        x="164"
        y="23"
        width="142"
        height="9"
        rx="4.5"
        fill="#eaffff35"
        stroke="#efffff66"
      />
      <path
        d="M27 49c-8-5-9-14-1-20 9 8 10 16 1 20Z"
        transform="translate(0 10) scale(.7)"
        fill="#a5e4d6"
        stroke="white"
        strokeWidth="1.5"
      />
      <path
        d="M42 48h57m-57 5h35"
        stroke="#efffff"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".75"
      />
      <g data-home-tour="pocket" className="sky-mini-card">
        <circle cx="447" cy="48" r="10" fill="#dbfff64a" stroke="#fff" />
        <path d="m442 45 5 2 5-2-1 8h-8Z" stroke="#8bbcb8" strokeWidth="1.3" />
      </g>
      <MiniCard target="core" x={22} y={65} w={254} h={163}>
        <path d="M2 146q65-14 126-4t124-3v22H2Z" fill="#b7e7c8" opacity=".5" />
        <g transform="translate(178 79)">
          <path d="m-12 65 4-55H11l5 55Z" fill="#fff3d8" stroke="#faffed" />
          <path d="m-13 11 13-13 14 13Z" fill="#9acac1" stroke="#edfbee" />
          <path d="M-7 38H11M-8 49h21" stroke="#c9d7bc" />
          <rect x="-2" y="50" width="6" height="15" rx="3" fill="#b1d6da" />
          <g
            transform="translate(0 12) rotate(-25)"
            stroke="#f8f6de"
            strokeWidth="2.5"
          >
            <path d="M-42-4H42M-4-42V42" />
            <path
              d="M-39-9h25v10h-25Zm52 8h26V9H13ZM-9 13H1v26H-9ZM-1-39H9v25H-1Z"
              fill="#e6edcf"
              strokeWidth="1"
            />
          </g>
          <circle cy="12" r="3" fill="#b1b787" stroke="#fffbdc" />
        </g>
        <path d="M24 146v-25h31v25Z" fill="#ffdab3" stroke="#f5ffea" />
        <path d="m20 121 19-17 20 17" stroke="#ffb9a2" strokeWidth="5" />
        <rect x="36" y="133" width="8" height="13" rx="4" fill="#94cfd5" />
        <path
          d="M42 42q-11 1-10-7 1-6 7-5 1-11 13-9 8 0 10 8 10-1 11 7-1 7-13 6Z"
          fill="#f7ffff"
          opacity=".85"
        />
        <path
          d="M121 57q-14 2-13-6 1-6 8-7 2-12 13-9 10-3 14 7 14-1 14 8-3 9-36 7Z"
          fill="#f4ffff"
          opacity=".8"
        />
        <circle cx="102" cy="138" r="8" fill="#a8e8d1" stroke="#dcfff1" />
        <path
          d="M99 129q-5-8-8-5 0 6 8 5m2 0q5-8 9-5-1 6-9 5"
          stroke="#baffde"
        />
        <circle cx="100" cy="138" r=".8" fill="#5d9c9b" />
        <circle cx="105" cy="138" r=".8" fill="#5d9c9b" />
      </MiniCard>
      <MiniCard target="journal" x={285} y={65} w={173} h={77}>
        <g transform="translate(52 19) rotate(-8)">
          <rect width="29" height="39" rx="3" fill="#fff5c8" stroke="#fffce8" />
          <path d="M7 10h15M7 17h10" stroke="#c8d7a3" strokeWidth="2" />
        </g>
        <circle cx="116" cy="39" r="20" fill="#c1efd9" stroke="#eaffee" />
        <path d="M104 40q5 10 13 0" stroke="#80b5a6" strokeWidth="1.5" />
        <rect x="13" y="61" width="53" height="5" rx="2.5" fill="#b0e8d7" />
      </MiniCard>
      <MiniCard target="game" x={285} y={150} w={173} h={78}>
        <path d="M7 67h158" stroke="#e7ffe0" />
        <rect
          x="32"
          y="39"
          width="20"
          height="27"
          rx="3"
          fill="#ffe0b4"
          stroke="#fff3da"
        />
        <rect
          x="59"
          y="49"
          width="28"
          height="17"
          rx="3"
          fill="#c2c0f0"
          stroke="#efe8ff"
        />
        <circle cx="108" cy="53" r="13" fill="#b0e0aa" stroke="#e6f7cb" />
        <circle cx="105" cy="52" r="1" fill="#83ac88" />
        <circle cx="112" cy="52" r="1" fill="#83ac88" />
        <path d="m141 21 7 7-7 7-7-7Z" fill="#b9e8f0" stroke="#efffff" />
      </MiniCard>
      <MiniCard target="settings" x={22} y={238} w={35} h={56}>
        <g transform="translate(17.5 28)" stroke="#d7fff4" strokeWidth="3">
          <circle r="8" />
          <circle r="2" />
          <path d="M0-13v4m0 18v4m-13-13h4m18 0h4m-22-9 3 3m12 12 3 3m-18 0 3-3m12-12 3-3" />
        </g>
      </MiniCard>
      <MiniCard target="canvas" x={65} y={238} w={104} h={56}>
        <path
          d="M12 35q10-27 25-10t21-9 25 4"
          stroke="#d0f2d4"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="m75 38 11-21 4 3-13 20Z" fill="#ffe4bc" stroke="#fff9df" />
        <circle cx="21" cy="44" r="3" fill="#efc6eb" />
        <circle cx="32" cy="44" r="3" fill="#ffe5aa" />
      </MiniCard>
      <MiniCard target="small" x={177} y={238} w={137} h={56}>
        <circle
          cx="30"
          cy="29"
          r="14"
          stroke="#d8fbf0"
          strokeWidth="2"
          fill="#b9e4ec44"
        />
        <path d="M30 21v8l6 3" stroke="#f2ffed" strokeWidth="2" />
        <path
          d="m76 13 5 10 11 2-8 8 1 11-9-5-10 5 2-11-8-8 11-2Z"
          fill="#e0cbf1"
          stroke="#f6eeff"
        />
        <circle cx="113" cy="29" r="7" fill="#ffe2b7" />
      </MiniCard>
      <MiniCard target="relay" x={322} y={238} w={136} h={56}>
        <g transform="translate(19 14) rotate(-7)">
          <rect width="21" height="29" rx="2" fill="#ecf6d5" stroke="#fbffed" />
          <path d="M5 8h11M5 13h8" stroke="#bedac5" />
        </g>
        <path
          d="m72 36 45-25-15 35-14-10-6 8 1-12Z"
          fill="#e5fff7"
          fillOpacity=".7"
          stroke="#fff"
        />
        <path d="m83 32 34-21-29 25" stroke="#acdcd4" />
      </MiniCard>
      <path
        d="M25 301h63m337 0h28"
        stroke="#efffff"
        strokeOpacity=".7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SkyBalloonArt({ color }: { color: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 100 120"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <radialGradient id={id} cx=".29" cy=".23" r=".85">
          <stop stopColor="#fff9f4" stopOpacity=".85" />
          <stop offset=".25" stopColor={color} stopOpacity=".96" />
          <stop offset=".72" stopColor={color} stopOpacity=".91" />
          <stop offset="1" stopColor={color} stopOpacity=".7" />
        </radialGradient>
      </defs>
      <path
        d="M50 107C40 101 11 79 11 49 11 22 27 8 50 8s39 14 39 41c0 30-29 52-39 58Z"
        fill={`url(#${id})`}
        stroke="#f7ffff"
        strokeOpacity=".87"
        strokeWidth="1.6"
      />
      <path
        d="M18 54c1 20 19 42 32 50 14-8 31-30 32-50"
        stroke={color}
        strokeOpacity=".52"
        strokeWidth="1.6"
      />
      <path
        d="M51 14c18 6 28 24 27 42"
        stroke="#fff"
        strokeOpacity=".17"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M49 107 44 114h12l-5-7"
        fill={color}
        stroke="#fff"
        strokeOpacity=".7"
        strokeWidth="1.2"
      />
      <path
        d="m45 112 5-2 5 2m-5-3v5"
        stroke="#fff6ee"
        strokeOpacity=".72"
        strokeWidth=".9"
        strokeLinecap="round"
      />
      <path
        d="M24 47c0-12 7-23 17-26"
        stroke="white"
        strokeOpacity=".75"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M79 49c0 20-14 39-23 46"
        stroke="white"
        strokeOpacity=".25"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <ellipse
        cx="36"
        cy="28"
        rx="6"
        ry="3"
        transform="rotate(-40 36 28)"
        fill="white"
        opacity=".38"
      />
    </svg>
  );
}

export function SkyCharmArt({
  color,
  variant = 0,
}: {
  color: string;
  variant?: number;
}) {
  const id = useId().replace(/:/g, '');
  if (!variant)
    return (
      <svg viewBox="0 0 80 100" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2=".8" y2="1">
            <stop stopColor="#f5ffff" stopOpacity=".75" />
            <stop offset=".4" stopColor="#d2f4ef" stopOpacity=".33" />
            <stop offset="1" stopColor="#b7dedf" stopOpacity=".68" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="8" r="6" stroke="#f7efd4" strokeWidth="2" />
        <path
          d="M32 16h16v11c0 5 19 12 19 31v17c0 13-12 18-27 18S13 88 13 75V58c0-19 19-26 19-31Z"
          fill={`url(#${id})`}
          stroke="#f3fff5"
          strokeWidth="2"
        />
        <rect
          x="30"
          y="16"
          width="20"
          height="7"
          rx="2"
          fill="#e5c99f"
          stroke="#fff2d9"
          strokeWidth="1.5"
        />
        <path
          d="M19 76q22-8 42 0v3q0 9-21 9t-21-9Z"
          fill="#e7d6b4"
          opacity=".85"
        />
        <path
          d="M40 78V48m0 14q-19 1-18-14 15-1 18 14m1-5q16-1 16-14-14 1-16 14"
          stroke="#a0cfad"
          fill={color}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M23 43q-5 7-5 19v7m33 19q12-1 12-13"
          stroke="white"
          strokeOpacity=".85"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="27" cy="38" r="2" fill="#fff" opacity=".8" />
      </svg>
    );
  return (
    <svg viewBox="0 0 90 80" fill="none" aria-hidden="true">
      <circle cx="45" cy="7" r="5" stroke="#fff3db" strokeWidth="1.6" />
      <path
        d="m45 12 31 19v38H14V31Z"
        fill="#fdf0ce"
        stroke="#fff9e9"
        strokeWidth="2"
      />
      <path
        d="m14 31 31 20 31-20v38H14Z"
        fill={color}
        fillOpacity=".9"
        stroke="#fff6dc"
        strokeWidth="1.4"
      />
      <path
        d="m14 69 22-25m40 25L54 44"
        stroke="#e0bb92"
        strokeWidth="1"
        opacity=".6"
      />
      <path d="m14 31 31 20 31-20" stroke="#fffae8" strokeWidth="2" />
      <circle
        cx="45"
        cy="51"
        r="8"
        fill="#edbd9e"
        stroke="#fff2d2"
        strokeWidth="1.4"
      />
      <path
        d="m45 46 1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5-3 1.5.5-3.5-2.5-2.5 3.5-.5Z"
        fill="#fff2cb"
      />
      <path
        d="M22 23q12-12 23-10"
        stroke="white"
        strokeOpacity=".7"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SkyBackdrop({ height }: { height: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      className="core-backdrop"
      viewBox={`0 0 1000 ${height}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2=".2" y2="1">
          <stop stopColor="#d9caff" stopOpacity=".09" />
          <stop offset=".5" stopColor="#c7f4ff" stopOpacity=".035" />
          <stop offset="1" stopColor="#e1f9ff" stopOpacity=".15" />
        </linearGradient>
      </defs>
      <path d={`M0 0h1000v${height}H0Z`} fill={`url(#${id})`} />
      <path
        d={`M-80 ${height * 0.77}Q200 ${height * 0.55} 520 ${height * 0.8}T1100 ${height * 0.76}`}
        stroke="#eefbff"
        strokeWidth="65"
        opacity=".045"
        fill="none"
      />
    </svg>
  );
}
