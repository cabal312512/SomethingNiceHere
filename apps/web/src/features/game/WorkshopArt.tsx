import { useId, type ReactNode } from 'react';

type Paint = Record<
  'blue' | 'mint' | 'pink' | 'lilac' | 'sun' | 'wood' | 'ice',
  string
>;
const tones = {
  blue: '#8bcce9',
  mint: '#92dcc5',
  pink: '#f0adcb',
  lilac: '#bcb0e8',
  sun: '#f2d494',
  wood: '#d9b99b',
  ice: '#b6ebef',
};
const vividTones = {
  ...tones,
  blue: '#49B7FF',
  mint: '#38DCA8',
  pink: '#FF658F',
  lilac: '#A477FF',
  sun: '#FFD43B',
  ice: '#38D7E8',
};

function Art({
  children,
  vivid = false,
}: {
  children: (paint: Paint) => ReactNode;
  vivid?: boolean;
}) {
  const prefix = useId().replace(/:/g, '');
  const palette = vivid ? vividTones : tones;
  const paint = Object.fromEntries(
    Object.keys(palette).map((tone) => [tone, `url(#${prefix}-${tone})`]),
  ) as Paint;
  return (
    <svg
      className="workshop-sample"
      viewBox="0 0 80 64"
      width="80"
      height="64"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        {Object.entries(palette).map(([tone, color]) => (
          <linearGradient
            key={tone}
            id={`${prefix}-${tone}`}
            x1="0"
            y1="0"
            x2="0.8"
            y2="1"
          >
            <stop stopColor="#f8ffff" />
            <stop
              offset={vivid ? '.18' : '.3'}
              stopColor={color}
              stopOpacity=".94"
            />
            <stop
              offset="1"
              stopColor={color}
              stopOpacity={vivid ? '.9' : '.65'}
            />
          </linearGradient>
        ))}
      </defs>
      <ellipse cx="40" cy="59" rx="27" ry="2.5" fill="#74b9cb" opacity=".13" />
      <g
        stroke="#729fb5"
        strokeOpacity=".66"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children(paint)}
      </g>
    </svg>
  );
}

function Face({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="#65879d" strokeOpacity=".85">
      <path d={`M${x - 5} ${y}v1m10-1v1`} />
      <path d={`M${x - 2} ${y + 6}q2 2 4 0`} />
    </g>
  );
}

function Spark({
  x,
  y,
  color = '#c4b4e5',
}: {
  x: number;
  y: number;
  color?: string;
}) {
  return (
    <path
      d={`m${x} ${y - 4} 1.4 2.6 2.6 1.4-2.6 1.4-1.4 2.6-1.4-2.6-2.6-1.4 2.6-1.4Z`}
      fill={color}
      stroke="none"
    />
  );
}

export function SceneArt({ name }: { name: string }) {
  return (
    <Art vivid={['welcome', 'glass', 'space', 'clay'].includes(name)}>
      {(p) => {
        switch (name) {
          case 'glass':
            return (
              <>
                <path
                  d="M25 56V33a16 16 0 0 1 32 0v23"
                  stroke={p.blue}
                  strokeWidth="9"
                />
                <path
                  d="m25 44 1-10m3-12 7-4m10 0 7 5m4 11v10"
                  stroke={p.pink}
                  strokeWidth="8"
                />
                <path
                  d="M21 44h8m-8 10h8m24-10h8m-8 10h8M33 19l3 7m10-7-3 7"
                  stroke="#f5ffff"
                  strokeWidth="1.2"
                />
                <path
                  d="M7 56V43h4v13m5 0V36h4v20m46 0V45h9v11m-5-11v-8h-9v8"
                  fill={p.mint}
                />
                <circle cx="39" cy="52" r="5" fill={p.pink} />
                <path d="m62 10 5 8-5 8-5-8Z" fill={p.ice} />
                <Spark x={16} y={20} />
              </>
            );
          case 'jelly':
            return (
              <>
                <path
                  d="M15 42c-3-19 6-28 23-26 20-6 33 8 29 26-3 15-47 19-52 0Z"
                  fill={p.pink}
                  stroke="#ce97b7"
                />
                <ellipse
                  cx="29"
                  cy="26"
                  rx="10"
                  ry="3.7"
                  transform="rotate(-23 29 26)"
                  fill="#fff"
                  opacity=".67"
                  stroke="none"
                />
                <Face x={42} y={35} />
                <circle cx="28" cy="43" r="3" fill="#f6bdd6" stroke="none" />
                <circle cx="56" cy="43" r="3" fill="#f6bdd6" stroke="none" />
                <circle cx="65" cy="16" r="3" fill={p.mint} />
                <Spark x={14} y={23} color="#edc98d" />
              </>
            );
          case 'balls':
            return (
              <>
                <circle cx="25" cy="40" r="12" fill={p.mint} />
                <circle cx="47" cy="22" r="10" fill={p.lilac} />
                <circle cx="58" cy="44" r="12" fill={p.blue} />
                <circle cx="22" cy="17" r="6" fill={p.sun} />
                <circle cx="40" cy="54" r="6" fill={p.pink} />
                <circle cx="70" cy="18" r="4" fill={p.mint} />
                <path
                  d="M18 36q2-5 6-5m17-11q2-4 5-4m6 25q1-5 5-6"
                  stroke="#fff"
                  strokeWidth="2.3"
                />
                <path d="m10 47-5 3m55-35 4-6m4 43 5 3" stroke="#9fc5d4" />
              </>
            );
          case 'castle':
            return (
              <>
                <path
                  d="M12 35h12v22H12m44-22h12v22H56M23 23h12v34H23m12-39h12v39H35m12-34h12v34H47"
                  fill={p.blue}
                />
                <path
                  d="m9 35 9-13 9 13m-7-12 9-14 9 14m-6-5 9-14 9 14m-6 5 9-14 9 14m-8 12 9-13 9 13"
                  fill={p.lilac}
                  stroke="#a497cf"
                />
                <path d="M23 42h34v15H23" fill={p.ice} />
                <path d="M35 57V46a6 6 0 0 1 12 0v11" fill="#efffff" />
                <path
                  d="M27 29h4v7h-4m22-7h4v7h-4m-11-12h5v8h-5m-24 8h4v6h-4m44-6h4v6h-4"
                  fill="#efffff"
                  stroke="none"
                />
                <path d="M41 4V1m12 8V4m-24 5V4" />
                <path
                  d="m42 1 7 2-7 2M30 4l6 2-6 2m24-4 6 2-6 2"
                  fill={p.pink}
                  stroke="none"
                />
              </>
            );
          case 'space':
            return (
              <>
                <ellipse
                  cx="40"
                  cy="33"
                  rx="31"
                  ry="18"
                  transform="rotate(-22 40 33)"
                  stroke="#9dc8d8"
                  strokeDasharray="2 4"
                />
                <path d="m20 24 14-7 14 9-5 16-17 2-10-11Z" fill={p.ice} />
                <path
                  d="m20 24 14 6 14-4m-14 4-8 14m8-14 9 12"
                  stroke="#f5ffff"
                  strokeWidth="1.7"
                />
                <circle cx="58" cy="44" r="9" fill={p.lilac} />
                <path d="m60 17 6-6 8 7-5 9-9-2Z" fill={p.pink} />
                <circle cx="16" cy="50" r="5" fill={p.mint} />
                <Spark x={47} y={10} color="#edcd94" />
                <Spark x={69} y={52} />
              </>
            );
          case 'clay':
            return (
              <>
                <path
                  d="M13 31 15 15l12 8q7-3 14 0l12-8 2 16c8 28-47 28-42 0Z"
                  fill={p.lilac}
                  stroke="#ab9dce"
                />
                <Face x={34} y={35} />
                <path
                  d="m62 26 4 7 8 2-6 6 1 9-7-4-8 4 2-9-6-6 9-2Z"
                  fill={p.pink}
                />
                <path d="M20 58h39" stroke="#c7a885" strokeWidth="4" />
                <rect x="28" y="54" width="23" height="8" rx="3" fill={p.sun} />
                <Spark x={63} y={16} color="#9cd6c7" />
              </>
            );
          case 'orbit':
            return (
              <>
                <ellipse
                  cx="37"
                  cy="35"
                  rx="31"
                  ry="18"
                  transform="rotate(-23 37 35)"
                  stroke="#becddf"
                  strokeDasharray="2 4"
                />
                <circle
                  cx="36"
                  cy="36"
                  r="19"
                  fill={p.lilac}
                  stroke="#aaa0d4"
                />
                <path
                  d="M20 31q16-8 32 3m-31 9q14-6 29 3"
                  stroke="#ece3ff"
                  strokeWidth="2.4"
                />
                <path
                  d="M19 29c-18 12-10 17 14 10s39-20 18-18"
                  stroke="#e4c797"
                  strokeWidth="3"
                />
                <Face x={35} y={35} />
                <path
                  d="m59 18-4 12h18l-4-12"
                  fill="#aff0dd"
                  opacity=".3"
                  stroke="none"
                />
                <ellipse cx="64" cy="16" rx="12" ry="4" fill={p.blue} />
                <path d="M58 15a6 6 0 0 1 12 0Z" fill={p.ice} />
                <Spark x={67} y={45} color="#eab0cb" />
              </>
            );
          case 'carnival':
            return (
              <>
                <path
                  d="m29 32-13 25m13-25 14 25"
                  stroke="#95c9c6"
                  strokeWidth="3"
                />
                <circle
                  cx="29"
                  cy="29"
                  r="21"
                  fill="#f7ffff"
                  fillOpacity=".25"
                  stroke="#b4c5da"
                  strokeWidth="2"
                />
                <path
                  d="M29 8v42M8 29h42m-36-15 30 30m0-30L14 44"
                  stroke="#bdadd8"
                />
                <circle cx="29" cy="29" r="3" fill={p.sun} />
                <rect
                  x="24"
                  y="6"
                  width="10"
                  height="9"
                  rx="2.5"
                  fill={p.pink}
                />
                <rect
                  x="45"
                  y="26"
                  width="10"
                  height="9"
                  rx="2.5"
                  fill={p.mint}
                />
                <rect
                  x="24"
                  y="47"
                  width="10"
                  height="9"
                  rx="2.5"
                  fill={p.lilac}
                />
                <rect
                  x="3"
                  y="26"
                  width="10"
                  height="9"
                  rx="2.5"
                  fill={p.sun}
                />
                <path d="M59 45h16v9H59m4-9V34h8v11" fill={p.blue} />
                <path d="M59 35h15" stroke="#bcacdf" strokeWidth="2.8" />
                <circle cx="62" cy="56" r="3.3" fill={p.pink} />
                <circle cx="72" cy="56" r="3.3" fill={p.pink} />
                <path d="M67 25v9" stroke="#a0bca6" />
                <circle cx="67" cy="19" r="6" fill={p.sun} />
                <circle cx="67" cy="19" r="2" fill={p.pink} />
              </>
            );
          default:
            return (
              <>
                <path d="M18 57V33m-7 24h14" stroke="#a4cfc4" strokeWidth="3" />
                <path
                  d="m18 33-6-8 7-9 5 9Zm0 0 8-6 9 7-9 5Zm0 0 6 8-7 9-5-9Zm0 0-8 6-9-7 9-5Z"
                  fill={p.ice}
                />
                <circle cx="18" cy="33" r="3" fill={p.sun} />
                <path d="M50 38h22v19H50m-5-19 16-14 16 14Z" fill={p.lilac} />
                <path
                  d="M58 57V45h7v12m-12-15h3v5h-3m12-5h3v5h-3"
                  fill={p.ice}
                />
                <path
                  d="M29 55h15m-14-5v8m12-8v8"
                  stroke="#b3d5ca"
                  strokeWidth="2"
                />
                <path
                  d="M32 17c-4-7 2-12 7-9 4-8 14-4 12 3 8-1 10 10 2 11H36q-8 0-4-5Z"
                  fill="#edfaff"
                  stroke="#acdce9"
                />
                <circle cx="67" cy="11" r="6" fill={p.sun} />
                <Spark x={12} y={12} color="#edcf93" />
              </>
            );
        }
      }}
    </Art>
  );
}

export function MaterialArt({ name }: { name: string }) {
  return (
    <Art>
      {(p) => {
        switch (name) {
          case 'glass':
            return (
              <>
                <path d="m25 12 25 3 14 27-27 14-20-24Z" fill={p.ice} />
                <path
                  d="m25 12 11 14 14-11M36 26l1 30m-1-30 28 16M20 31l16-5m1 30 13-30"
                  stroke="#f8ffff"
                  strokeWidth="1.8"
                />
                <path d="m28 16 6 7" stroke="#fff" strokeWidth="3" />
                <Spark x={64} y={17} />
              </>
            );
          case 'rubber':
            return (
              <>
                <circle cx="40" cy="33" r="23" fill={p.mint} stroke="#7eb6ac" />
                <path
                  d="M23 35a18 18 0 0 1 16-19m17 18a16 16 0 0 1-13 15"
                  stroke="#e9fff7"
                  strokeWidth="3"
                />
                <path d="M24 49q9 3 14 0" stroke="#8ac4b7" strokeWidth="2" />
                <Spark x={68} y={19} color="#edcf94" />
              </>
            );
          case 'wood':
            return (
              <>
                <rect
                  x="17"
                  y="13"
                  width="46"
                  height="41"
                  rx="8"
                  fill={p.wood}
                  stroke="#bc9d84"
                />
                <path
                  d="M23 24q13 7 34 0M23 34q19-7 34 0m-32 11q15-5 30-1"
                  stroke="#c6a282"
                  strokeWidth="1.4"
                />
                <ellipse cx="42" cy="33" rx="5" ry="2.5" stroke="#c6a282" />
                <path d="M23 18h17" stroke="#fff8e9" strokeWidth="2" />
              </>
            );
          case 'jelly':
            return (
              <>
                <path
                  d="M17 38c-3-18 8-29 23-25 20-4 30 11 24 28-5 16-16 16-25 13-15 4-21-4-22-16Z"
                  fill={p.pink}
                  stroke="#c996b5"
                />
                <ellipse
                  cx="31"
                  cy="23"
                  rx="10"
                  ry="4"
                  transform="rotate(-25 31 23)"
                  fill="#fff"
                  opacity=".66"
                  stroke="none"
                />
                <Face x={41} y={33} />
                <circle
                  cx="55"
                  cy="45"
                  r="2.5"
                  fill="#fff"
                  opacity=".5"
                  stroke="none"
                />
              </>
            );
          case 'clay':
            return (
              <>
                <path
                  d="M16 42c-2-13 3-20 12-19 3-14 15-17 23-8 12 0 17 10 13 18 5 14-7 23-24 19-17 5-27-1-24-10Z"
                  fill={p.lilac}
                  stroke="#a99dcc"
                />
                <path
                  d="M26 36q14-6 28-2m-27 11q11-4 23-2"
                  stroke="#ece5fb"
                  strokeWidth="2"
                />
                <path d="M34 20q5-5 11-2" stroke="#fff" strokeWidth="2.8" />
              </>
            );
          case 'foam':
            return (
              <>
                <rect
                  x="18"
                  y="11"
                  width="44"
                  height="44"
                  rx="12"
                  fill={p.sun}
                  stroke="#cdb781"
                />
                <g fill="#d5b674" stroke="none" opacity=".62">
                  <circle cx="29" cy="24" r="3" />
                  <circle cx="48" cy="23" r="4" />
                  <circle cx="40" cy="38" r="3" />
                  <circle cx="25" cy="44" r="2" />
                  <circle cx="54" cy="44" r="2.7" />
                </g>
                <path d="M24 19q4-3 10-3" stroke="#fff9e6" strokeWidth="2.5" />
              </>
            );
          case 'superball':
            return (
              <>
                <circle cx="40" cy="33" r="22" fill={p.blue} stroke="#86b5d1" />
                <ellipse
                  cx="40"
                  cy="33"
                  rx="20"
                  ry="8"
                  transform="rotate(-28 40 33)"
                  fill={p.lilac}
                  stroke="#eaf4ff"
                  strokeWidth="1.6"
                />
                <path d="M26 20q4-5 10-5" stroke="#fff" strokeWidth="3" />
                <circle
                  cx="51"
                  cy="45"
                  r="2"
                  fill="#fff"
                  opacity=".62"
                  stroke="none"
                />
              </>
            );
          case 'ice':
            return (
              <>
                <path d="m25 10 24 1 16 24-17 23-27-7-10-26Z" fill={p.ice} />
                <path
                  d="m25 10 12 23 12-22M37 33l11 25M37 33l28 2M37 33 21 51M37 33 11 25"
                  stroke="#f4ffff"
                  strokeWidth="1.8"
                />
                <path d="m26 17 7 13" stroke="#fff" strokeWidth="2.5" />
                <Spark x={66} y={15} color="#a9cbdc" />
              </>
            );
          default:
            return (
              <>
                <rect
                  x="11"
                  y="31"
                  width="27"
                  height="24"
                  rx="5"
                  fill={p.mint}
                />
                <rect
                  x="40"
                  y="31"
                  width="28"
                  height="24"
                  rx="5"
                  fill={p.pink}
                />
                <rect
                  x="25"
                  y="10"
                  width="28"
                  height="24"
                  rx="5"
                  fill={p.sun}
                />
                <path
                  d="M17 38h12m17 0h13M31 17h13"
                  stroke="#fff"
                  strokeWidth="2"
                />
                <path d="M18 52h12m17 0h13" stroke="#fff" strokeOpacity=".35" />
              </>
            );
        }
      }}
    </Art>
  );
}

export function SpecialArt({ name }: { name: string }) {
  return (
    <Art>
      {(p) => {
        switch (name) {
          case 'planet':
            return (
              <>
                <circle
                  cx="40"
                  cy="32"
                  r="21"
                  fill={p.lilac}
                  stroke="#a59bca"
                />
                <path
                  d="M22 27q20-8 36 3m-34 11q18-6 31 2"
                  stroke="#e8def9"
                  strokeWidth="2.5"
                />
                <path
                  d="M23 24C-5 37 8 51 43 36s44-27 13-22"
                  stroke="#e5c692"
                  strokeWidth="3.5"
                />
                <Face x={39} y={29} />
                <Spark x={12} y={14} color="#a8d8d2" />
                <Spark x={67} y={48} />
              </>
            );
          case 'flower':
            return (
              <>
                <path
                  d="M40 33v21m0-8q-13-18-20-10 4 14 20 10m0-2q13-18 20-9-5 12-20 9"
                  fill={p.mint}
                  stroke="#83b5a3"
                />
                <g fill={p.pink} stroke="#cba0bd">
                  <ellipse cx="40" cy="14" rx="7" ry="9" />
                  <ellipse cx="53" cy="24" rx="9" ry="7" />
                  <ellipse cx="45" cy="35" rx="7" ry="9" />
                  <ellipse cx="30" cy="32" rx="9" ry="7" />
                  <ellipse cx="28" cy="18" rx="9" ry="7" />
                </g>
                <circle cx="40" cy="24" r="9" fill={p.sun} />
                <Face x={40} y={21} />
                <path d="M30 50h20l-3 9H33Z" fill={p.blue} />
                <Spark x={66} y={14} />
              </>
            );
          case 'ufo':
            return (
              <>
                <path
                  d="m29 30-10 26h42L51 30"
                  fill="#b4ecdf"
                  opacity=".33"
                  stroke="#a4d4ca"
                  strokeDasharray="2 3"
                />
                <path d="M26 25a14 14 0 0 1 28 0" fill={p.ice} />
                <ellipse cx="40" cy="27" rx="26" ry="8" fill={p.lilac} />
                <path d="M18 25q21 8 44 0" stroke="#f7f3ff" strokeWidth="1.7" />
                <g fill="#f0d597" stroke="none">
                  <circle cx="24" cy="29" r="2" />
                  <circle cx="40" cy="32" r="2" />
                  <circle cx="56" cy="29" r="2" />
                </g>
                <rect
                  x="31"
                  y="45"
                  width="11"
                  height="10"
                  rx="2"
                  transform="rotate(-18 31 45)"
                  fill={p.pink}
                />
                <circle cx="50" cy="45" r="4" fill={p.blue} />
                <Spark x={12} y={13} />
              </>
            );
          case 'rocket':
            return (
              <>
                <g transform="rotate(14 40 31)">
                  <path
                    d="m32 42 3 16 6-8 5 8 3-16"
                    fill={p.sun}
                    stroke="#d5bb89"
                  />
                  <path d="m30 30-9 12 11-1m18-11 9 12-11-1" fill={p.pink} />
                  <path d="M29 24q0-13 11-20 11 7 11 20v20H29Z" fill={p.ice} />
                  <path d="M30 20Q32 9 40 4q8 5 10 16Z" fill={p.lilac} />
                  <circle
                    cx="40"
                    cy="29"
                    r="6"
                    fill={p.blue}
                    stroke="#f4ffff"
                    strokeWidth="2"
                  />
                  <path d="M32 39h16" stroke="#c3b0df" strokeWidth="2.8" />
                  <path d="M33 24v9m4-7 3-1" stroke="#fff" strokeWidth="1.6" />
                </g>
                <Spark x={13} y={27} color="#a4d6d4" />
                <circle cx="66" cy="13" r="2" fill={p.pink} />
              </>
            );
          case 'mushroom':
            return (
              <>
                <path
                  d="m32 30-2 20q0 8 10 8t10-8l-2-20Z"
                  fill="#f3e5d7"
                  stroke="#cbb6a5"
                />
                <path d="M34 39v9" stroke="#fff" strokeWidth="2" />
                <path
                  d="M14 30Q16 7 40 7t26 23q-26 10-52 0Z"
                  fill={p.lilac}
                  stroke="#b097c6"
                />
                <ellipse
                  cx="40"
                  cy="31"
                  rx="25"
                  ry="4"
                  fill="#e9d8ef"
                  stroke="#b8a4cc"
                />
                <g fill="#fff8fb" stroke="none">
                  <ellipse
                    cx="27"
                    cy="21"
                    rx="5"
                    ry="3"
                    transform="rotate(-22 27 21)"
                  />
                  <ellipse cx="44" cy="15" rx="4" ry="3" />
                  <ellipse cx="55" cy="25" rx="4" ry="2.5" />
                  <circle cx="38" cy="25" r="2.6" />
                </g>
                <Face x={40} y={43} />
                <path
                  d="m17 53-4-5m49 5 4-4"
                  stroke="#9fc4af"
                  strokeWidth="1.7"
                />
              </>
            );
          default:
            return (
              <>
                <path
                  d="M20 29c-12-2-12-19 0-20 5-14 23-12 27-2 13-5 24 6 20 16-1 9-12 9-21 8Z"
                  fill={p.ice}
                />
                <path
                  d="M16 15q2-3 6-3m7-9q6-2 10 1"
                  stroke="#fff"
                  strokeWidth="2"
                />
                <Face x={39} y={17} />
                <circle cx="21" cy="45" r="5" fill={p.pink} />
                <rect
                  x="35"
                  y="40"
                  width="10"
                  height="10"
                  rx="2.5"
                  transform="rotate(-13 35 40)"
                  fill={p.sun}
                />
                <path d="m57 43 7 10H50Z" fill={p.mint} />
                <circle cx="34" cy="57" r="3" fill={p.lilac} />
                <path d="m18 34-2 3m25-3v3m17-5 2 3" stroke="#a5cbd8" />
              </>
            );
        }
      }}
    </Art>
  );
}
