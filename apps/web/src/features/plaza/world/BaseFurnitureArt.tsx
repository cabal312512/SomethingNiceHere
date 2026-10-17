import { useId, type ReactNode } from 'react';
import { pictureFrameBounds, type BurrowProp } from './burrow-layout';

function PictureFrame({
  tone,
  children,
}: {
  tone: string;
  children: ReactNode;
}) {
  return (
    <g>
      <path d="m55 16 45-13 45 13" stroke="#c4b39e" strokeWidth="1.5" />
      <rect
        className="burrow-picture-frame"
        x="8"
        y={pictureFrameBounds.top}
        width="184"
        height={pictureFrameBounds.height}
        rx="5"
        fill={tone}
        stroke="#eef2e8"
        strokeWidth="2.5"
      />
      <path
        d="M12 18h176M13 18v164"
        stroke="#f5f5e9"
        strokeWidth="1.5"
        opacity=".8"
      />
      <path d="M188 20v164H14" stroke="#8298ac" strokeWidth="1" opacity=".4" />
      <rect x="19" y="23" width="162" height="154" rx="1" fill="#f6edd9" />
      {children}
      <path d="M25 28h150v140H25Z" stroke="#e5d7bd" strokeWidth="1.2" />
      <path
        d="m13 19 5 5m164 0 5-5m-5 158 5 5m-174 0 5-5"
        stroke="#e7e2d6"
        strokeWidth="1"
      />
      <circle cx="100" cy="5" r="2" fill="#d7b888" />
    </g>
  );
}

/** Shared bevels stay restrained; wood, glass, cloth and enamel use different surfaces. */
export function BaseFurnitureArt({
  kind,
  color,
  variant = 0,
}: {
  kind: BurrowProp;
  color: string;
  variant?: number;
}) {
  const id = 'bf-' + useId().replaceAll(':', '');
  const paint =
    kind === 'pendant'
      ? ['#ecf6ff', '#c4deec', '#97bacc']
      : kind === 'shelf'
        ? ['#fae9de', '#e6bbaa', '#cfa191']
        : kind === 'bench'
          ? ['#f1eefb', '#cfc8e9', '#b0acce']
          : ['#ecf7fc', '#bddde7', '#9cbfcc'];
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={`${id}-enamel`} x2=".8" y2="1">
          <stop stopColor="#edf8ff" />
          <stop offset=".38" stopColor={color} />
          <stop offset="1" stopColor={color} />
        </linearGradient>
        <linearGradient id={`${id}-picture-sky`} x2=".3" y2="1">
          <stop stopColor="#d4e9ed" />
          <stop offset="1" stopColor="#eaf0dd" />
        </linearGradient>
        <linearGradient id={`${id}-wood`} x1="0" y1="0" x2=".3" y2="1">
          <stop stopColor="#fff0ca" />
          <stop offset=".5" stopColor="#edcf9b" />
          <stop offset="1" stopColor="#dcb780" />
        </linearGradient>
        <linearGradient id={`${id}-mint`} x2=".8" y2="1">
          <stop stopColor={paint[0]} />
          <stop offset=".45" stopColor={paint[1]} />
          <stop offset="1" stopColor={paint[2]} />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f3fbff" stopOpacity=".85" />
          <stop offset=".35" stopColor="#d9edf5" stopOpacity=".25" />
          <stop offset=".8" stopColor="#a6d2e0" stopOpacity=".2" />
          <stop offset="1" stopColor="#d7efff" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id={`${id}-cloth`} x2="1" y2=".4">
          <stop stopColor="#f9f1d5" />
          <stop offset=".6" stopColor="#e9e0c4" />
          <stop offset="1" stopColor="#d8c9a7" />
        </linearGradient>
        <radialGradient id={`${id}-cap`} cx=".3" cy=".2" r=".95">
          <stop stopColor="#fff2de" />
          <stop offset=".4" stopColor={color} />
          <stop offset="1" stopColor={color} />
        </radialGradient>
        <radialGradient id={`${id}-light`}>
          <stop stopColor="#fff8c3" stopOpacity=".6" />
          <stop offset="1" stopColor="#e9ffda" stopOpacity="0" />
        </radialGradient>
      </defs>
      {kind === 'map-board' && (
        <PictureFrame tone="#9cb8cb">
          <rect
            x="25"
            y="28"
            width="150"
            height="140"
            fill={`url(#${id}-picture-sky)`}
          />
          <circle cx="53" cy="61" r="14" fill="#fff0c0" />
          <path d="M25 126q36-31 76-13t74-8v63H25Z" fill="#b9d5c6" />
          <path d="M25 143q44-25 89-3t61-2v30H25Z" fill="#9fc8ba" />
          <path d="M25 160q56-22 101 8H25Z" fill="#cadba9" />
          <path
            d="M64 168q-6-17 17-18 31-1 52 7"
            stroke="#f4e4ba"
            strokeWidth="8"
          />
          <path
            d="M39 129h28v26H39Z"
            fill="#f6e4bc"
            stroke="#fff2d5"
            strokeWidth="1.5"
          />
          <path
            d="m34 131 19-19 20 19"
            fill="#e5b3a8"
            stroke="#fff0da"
            strokeWidth="2"
          />
          <rect x="49" y="140" width="8" height="15" rx="3" fill="#a7c4c9" />
          <path
            d="m121 107-7 50h38l-8-50Z"
            fill="#faf2d9"
            stroke="#fff8e8"
            strokeWidth="1.5"
          />
          <path
            d="m119 107 14-20 14 20Z"
            fill="#cfabbd"
            stroke="#f1d7de"
            strokeWidth="1.5"
          />
          <path d="M129 147h9v10h-9Z" fill="#b0cdd5" />
          <g transform="translate(133 115) rotate(17)">
            {[0, 90, 180, 270].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path
                  d="M-2-3v-35h9L4-5Z"
                  fill="#eee4c9"
                  stroke="#b8bcc1"
                  strokeWidth="1"
                />
                <path
                  d="M1-8v-26m0 10h5m-5 8h4"
                  stroke="#fff6df"
                  strokeWidth="1"
                />
              </g>
            ))}
            <circle r="4.5" fill="#aec4cc" stroke="#fff5de" strokeWidth="1.3" />
          </g>
          <path
            d="M81 73q-3-7 4-10 3-10 12-7 8-1 9 8 8 0 8 8Z"
            fill="#f4faf3"
            opacity=".75"
          />
          <g fill="#f5d69d">
            <circle cx="33" cy="146" r="2" />
            <circle cx="95" cy="158" r="2" />
            <circle cx="159" cy="151" r="2" />
          </g>
          <path
            d="m25 33 42-5-42 56Zm150 72v16l-32 47h-13Z"
            fill="#fffef7"
            opacity=".12"
          />
        </PictureFrame>
      )}
      {kind === 'wall-picture' && (
        <PictureFrame tone="#bfafd1">
          <rect x="25" y="28" width="150" height="140" fill="#f4ead8" />
          <ellipse
            cx="104"
            cy="97"
            rx="54"
            ry="57"
            fill="#dce6df"
            opacity=".65"
          />
          <path d="M103 151q-12-27 0-69" stroke="#89b5a0" strokeWidth="4" />
          <path
            d="M98 130q-31 0-40-27 31-4 40 27Zm3 6q5-31 36-35-1 29-36 35Z"
            fill="#a3c9ae"
            stroke="#d6e3bd"
            strokeWidth="1.6"
          />
          <path
            d="m72 113 25 15m9 3 20-21"
            stroke="#88b69e"
            strokeWidth="1.2"
          />
          <g transform="translate(104 78)">
            {[0, 60, 120, 180, 240, 300].map((a, n) => (
              <ellipse
                key={a}
                cy="-25"
                rx="13"
                ry="25"
                transform={`rotate(${a})`}
                fill={n % 2 ? '#f0cd8f' : '#f7dda7'}
                stroke="#fff0c8"
                strokeWidth="1.3"
              />
            ))}
            <circle r="19" fill="#baa0b8" stroke="#f4ddbd" strokeWidth="2" />
            <circle r="13" fill="#cdb5c6" />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <circle
                key={a}
                cx={Math.cos((a * Math.PI) / 180) * 8}
                cy={Math.sin((a * Math.PI) / 180) * 8}
                r="1.4"
                fill="#f7e9ca"
              />
            ))}
            <circle r="2" fill="#f5e3c4" />
          </g>
          <path d="M54 158h91" stroke="#d9cfb8" strokeWidth="1" />
          <path d="m25 33 35-5-35 52Z" fill="#fffef7" opacity=".2" />
        </PictureFrame>
      )}
      {kind === 'base-table' && (
        <>
          <path
            d="M40 40h16v150H40Zm104 0h16v150h-16Z"
            fill={`url(#${id}-mint)`}
            stroke="#eaffed"
            strokeWidth="3"
          />
          <path
            d="M54 139h92v8H54Z"
            fill="#a8cbdc"
            stroke="#eaf3fb"
            strokeWidth="2"
          />
          <path
            d="M15 9h170l11 24-15 13H20L5 33Z"
            fill={`url(#${id}-wood)`}
            stroke="#fff9e5"
            strokeWidth="3"
          />
          <path d="M15 9h170l6 17H9Z" fill="#f5d7a3" />
          <path d="M9 28h182M24 17h151" stroke="#fff9e5" strokeWidth="2" />
          <path
            d="M31 35h129m-101 7h53"
            stroke="#cdbb98"
            strokeOpacity=".45"
            strokeWidth="1.3"
          />
          <circle cx="30" cy="37" r="2" fill="#b5c9ab" />
          <circle cx="171" cy="37" r="2" fill="#b5c9ab" />
        </>
      )}
      {kind === 'bench' && (
        <>
          <path
            d="M43 43h17v140H43Zm97 0h17v140h-17Z"
            fill={`url(#${id}-mint)`}
            stroke="#edfff0"
            strokeWidth="3"
          />
          <path
            d="M20 10h160l8 24-10 11H23L12 34Z"
            fill={`url(#${id}-wood)`}
            stroke="#fff5de"
            strokeWidth="3"
          />
          <path d="M21 11h157l5 15H17Z" fill="#f3d2a2" />
          <path d="M27 33h145m-118 8h37" stroke="#d5c09a" strokeWidth="1.3" />
          <path d="M26 16h143" stroke="#fff9e4" strokeWidth="2" />
        </>
      )}
      {kind === 'base-plate' && (
        <>
          <ellipse cx="100" cy="105" rx="93" ry="48" fill="#accbdc" />
          <ellipse
            cx="100"
            cy="93"
            rx="93"
            ry="47"
            fill="#f0f5ff"
            stroke="#fffdf3"
            strokeWidth="4"
          />
          <ellipse
            cx="100"
            cy="91"
            rx="70"
            ry="31"
            fill="#d4e6f5"
            stroke="#f4f5ff"
            strokeWidth="3"
          />
          <path d="M33 81q20-17 53-18" stroke="#fffef1" strokeWidth="4" />
          <path d="M77 109q24 6 44 0" stroke="#aec7de" strokeWidth="2" />
        </>
      )}
      {kind === 'wall-shelf' && (
        <g
          transform={variant === 2 ? 'translate(200 0) scale(-1 1)' : undefined}
        >
          <path
            d={
              variant > 0
                ? 'M177 62h16v126h-16Z'
                : 'M29 72v112h14V85m114-13v112h14V72'
            }
            fill="#b6c8da"
            stroke="#e8f2fa"
            strokeWidth="2"
          />
          <path
            d={variant > 0 ? 'm43 82 137 101' : 'm42 177 35-88m81 88-35-88'}
            stroke="#adc1d1"
            strokeWidth="5"
          />
          <path
            d="M7 37h186v47H7Z"
            fill={`url(#${id}-wood)`}
            stroke="#fff0d1"
            strokeWidth="2"
          />
          <path d="M8 37h184v14H8Z" fill="#f5d7a3" />
          <path
            d="M14 64h170"
            stroke="#c9a67d"
            strokeWidth="2"
            strokeOpacity=".5"
          />
          {variant > 0 ? (
            <>
              <circle cx="185" cy="102" r="3" fill="#eaf4ff" />
              <circle cx="185" cy="171" r="3" fill="#eaf4ff" />
            </>
          ) : (
            <>
              <circle cx="36" cy="109" r="3" fill="#eaf4ff" />
              <circle cx="164" cy="109" r="3" fill="#eaf4ff" />
            </>
          )}
        </g>
      )}
      {kind === 'shelf' && (
        <>
          <path
            d="M20 11q0-7 7-7h9v186H20Zm144-7h9q7 0 7 7v179h-16Z"
            fill={`url(#${id}-mint)`}
            stroke="#eefff1"
            strokeWidth="3"
          />
          {[49, 111, 174].map((y) => (
            <g key={y}>
              <path
                d={`M15 ${y}h170v13H15Z`}
                fill={`url(#${id}-wood)`}
                stroke="#fff7df"
                strokeWidth="2"
              />
              <path d={`M20 ${y + 2}h159`} stroke="#fffce8" strokeWidth="2" />
            </g>
          ))}
          <path d="M32 13h136M37 187h125" stroke="#efcfbb" strokeWidth="4" />
          <circle cx="28" cy="34" r="2" fill="#bd958b" />
          <circle cx="173" cy="34" r="2" fill="#bd958b" />
        </>
      )}
      {kind === 'crate' && (
        <>
          <path
            d="M16 40h168v144H16Z"
            fill={`url(#${id}-wood)`}
            stroke="#fff2d7"
            strokeWidth="3"
          />
          <path d="M20 40h160v20H20Z" fill="#d9b894" />
          <path
            d="M27 55v118m49-118v118m48-118v118m48-118v118"
            stroke="#d4c3a5"
            strokeWidth="1.5"
          />
          <path
            d="M12 65h176v14H12Zm0 83h176v16H12Z"
            fill="#b4cbe1"
            stroke="#eef2fb"
            strokeWidth="2"
          />
          <rect
            x="65"
            y="94"
            width="70"
            height="35"
            rx="6"
            fill="#f8f0d5"
            stroke="#fff9e5"
            strokeWidth="2"
          />
          <path
            d="M88 120v-8q0-12 12-12t12 12v8m-25-10h26"
            stroke="#a8bba0"
            strokeWidth="2"
          />
          <path
            d="M14 36h172v10H14Z"
            fill="#e2c499"
            stroke="#fff5da"
            strokeWidth="2"
          />
        </>
      )}
      {kind === 'barrel' && (
        <>
          <path
            d="M40 23Q22 100 39 180q62 19 123 0 18-80 0-157-60-18-122 0Z"
            fill={`url(#${id}-wood)`}
            stroke="#fff1d3"
            strokeWidth="3"
          />
          <path
            d="M63 30q-9 74 0 144m39-145v148m37-146q10 74 0 143"
            stroke="#d3c1a2"
            strokeWidth="1.5"
          />
          <ellipse
            cx="101"
            cy="26"
            rx="60"
            ry="13"
            fill="#dfc095"
            stroke="#f9efd4"
            strokeWidth="3"
          />
          <path
            d="M40 73q62 15 123 0m-124 64q62 15 123 0"
            stroke={color}
            strokeWidth="13"
          />
          <path
            d="M40 69q62 15 123 0m-124 64q62 15 123 0"
            stroke="#f0e9ff"
            strokeWidth="2"
          />
          <circle cx="153" cy="76" r="2" fill="#9791b7" />
          <circle cx="153" cy="140" r="2" fill="#9791b7" />
        </>
      )}
      {kind === 'seeds' && (
        <>
          <path
            d="M67 45 53 15q16-3 45 9 28-12 46-9l-12 29q47 77 30 131-61 23-123 0-11-67 28-130Z"
            fill={`url(#${id}-cloth)`}
            stroke="#fff6df"
            strokeWidth="3"
          />
          <path d="M62 47q37 8 75 0" stroke="#bad0b3" strokeWidth="5" />
          <path
            d="m99 49 6 22 13-7m-19-14-12 13-10-7"
            stroke="#94b7a3"
            strokeWidth="2"
          />
          <rect
            x="65"
            y="100"
            width="70"
            height="45"
            rx="9"
            fill="#f5fae1"
            stroke="#fcfff0"
            strokeWidth="2"
          />
          <path
            d="M100 137v-25m0 12q-15 0-15-12 15-3 15 12Zm1-6q2-14 17-14 1 13-17 14Z"
            fill="#bfd9b1"
            stroke="#9aba9d"
            strokeWidth="1.5"
          />
          <path
            d="M53 123q-6 28 0 42m93-29q2 16-1 27"
            stroke="#d5dcb8"
            strokeWidth="1.5"
            strokeDasharray="2 4"
          />
        </>
      )}
      {kind === 'mushrooms' && (
        <>
          <path
            d="m83 96-6 82q24 12 47-1l-7-81"
            fill="#fff0d5"
            stroke="#f1ddbb"
            strokeWidth="3"
          />
          <path
            d={
              variant % 2
                ? 'M22 101Q31 7 101 10q67 3 78 91-73 27-157 0Z'
                : 'M18 101Q25 20 101 18q70 1 83 83-75 27-166 0Z'
            }
            fill={`url(#${id}-cap)`}
            stroke="#fff1dc"
            strokeWidth="3"
          />
          <ellipse cx="100" cy="100" rx="79" ry="13" fill="#f5debc" />
          <path
            d="M31 96q28-11 49-6m12 4 41-1"
            stroke="#f9ecd1"
            strokeWidth="2"
          />
          <ellipse
            cx="65"
            cy="52"
            rx="13"
            ry="8"
            fill="#fff9dd"
            opacity=".65"
          />
          <ellipse cx="127" cy="65" rx="9" ry="6" fill="#fff8e6" opacity=".6" />
          <path
            d="M36 72q13-28 37-31"
            stroke="#fff9ea"
            strokeWidth="3"
            opacity=".55"
          />
        </>
      )}
      {kind === 'hatch' && (
        <>
          <rect
            x="16"
            y="23"
            width="181"
            height="154"
            rx="5"
            fill={`url(#${id}-wood)`}
            stroke="#fff0cc"
            strokeWidth="3"
          />
          <path
            d="M47 27v146m37-146v146m37-146v146m37-146v146"
            stroke="#c7a279"
            strokeWidth="1.3"
          />
          <path
            d="M36 51h155v22H36Zm0 76h155v22H36Z"
            fill="#abc6d9"
            stroke="#e5f2fa"
            strokeWidth="2"
          />
          <path
            d="M161 81q17 0 17 19t-17 19"
            stroke="#8eaabd"
            strokeWidth="5"
          />
          <path
            d="M8 84h47v32H8Z"
            fill="#a2b8c7"
            stroke="#e3edf3"
            strokeWidth="2"
          />
          <ellipse
            cx="16"
            cy="100"
            rx="8"
            ry="40"
            fill="#bdc7ca"
            stroke="#f2f1dd"
            strokeWidth="2"
          />
          <ellipse cx="16" cy="100" rx="3" ry="15" fill="#819ca9" />
          <path d="M23 32h166" stroke="#fff5d9" strokeWidth="2" />
        </>
      )}
      {kind === 'pendant' && (
        <>
          <path
            d="M93 23h14v39H93Z"
            fill="#b4c6d3"
            stroke="#eaf3f7"
            strokeWidth="2"
          />
          <path
            d="M19 133q8-71 81-78 73 7 81 78-78 27-162 0Z"
            fill={`url(#${id}-mint)`}
            stroke="#eaf7ff"
            strokeWidth="2.5"
          />
          <path
            d="M31 119q18-49 64-53"
            stroke="#f8fcff"
            strokeWidth="4"
            opacity=".75"
          />
          <path
            d="M35 127q65 17 130 0"
            stroke="#8dacbf"
            strokeWidth="2"
            opacity=".4"
          />
          <ellipse
            cx="100"
            cy="134"
            rx="81"
            ry="16"
            fill="#c7bba5"
            stroke="#f4e3bd"
            strokeWidth="3"
          />
          <ellipse cx="100" cy="133" rx="69" ry="10" fill="#fff0c7" />
          <ellipse
            className="burrow-lamp-glow"
            cx="100"
            cy="151"
            rx="43"
            ry="37"
            fill={`url(#${id}-light)`}
          />
          <path
            className="burrow-lamp-bulb"
            d="M83 136h34v20a17 17 0 0 1-34 0Z"
            fill="#fff6cb"
            stroke="#fffce9"
            strokeWidth="2"
          />
          <path d="M87 143v9" stroke="#fffdf4" strokeWidth="4" />
          <path d="M89 55h22" stroke="#9bb8c9" strokeWidth="4" />
          <circle cx="100" cy="46" r="3" fill="#edf8ff" />
        </>
      )}
      {kind === 'book' && (
        <>
          <path
            d="M28 12h142q12 0 12 12v157q0 12-12 12H28q-12 0-12-12V24q0-12 12-12Z"
            fill={color}
            stroke="#f4eee2"
            strokeWidth="3"
          />
          <path
            d="M137 23h31v157h-31Z"
            fill="#f1e4c9"
            stroke="#faefd7"
            strokeWidth="2"
          />
          <path d="M148 29v144m10-144v144" stroke="#d8c7ad" strokeWidth="1.8" />
          <path d="M37 18v168" stroke="#f9f5e9" strokeWidth="2" opacity=".65" />
          <path d="M22 26v150" stroke="#718fa1" strokeWidth="3" opacity=".18" />
          <path d="M54 48h60v9H54Zm0 83h60v7H54Z" fill="#f1dbb7" opacity=".9" />
          <rect
            x="65"
            y="74"
            width="39"
            height="37"
            rx="5"
            stroke="#f5e7ca"
            strokeWidth="2"
          />
          <path d="M49 184h80" stroke="#7e8ba4" strokeWidth="2" opacity=".3" />
        </>
      )}
      {kind === 'watering-can' && (
        <>
          <path
            d="M140 86q54-28 48 24t-48 39"
            stroke="#edf4f4"
            strokeWidth="13"
          />
          <path d="M140 86q54-28 48 24t-48 39" stroke={color} strokeWidth="8" />
          <path
            d="m61 129-39-42-11 9 39 66"
            fill={`url(#${id}-enamel)`}
            stroke="#edf3f3"
            strokeWidth="2.5"
          />
          <path
            d="m11 78 19 14-10 14L1 91Z"
            fill="#d3deca"
            stroke="#f5efd6"
            strokeWidth="2"
          />
          <path d="m8 86 8 6m-5-2 6 6" stroke="#9aafa9" strokeWidth="1.5" />
          <path d="M77 80V65q23-25 46 0v15" stroke="#ecf3f7" strokeWidth="9" />
          <path d="M77 80V65q23-25 46 0v15" stroke={color} strokeWidth="5" />
          <path
            d="M51 83q0-11 47-11t47 11v82q-1 21-47 21t-47-21Z"
            fill={`url(#${id}-enamel)`}
            stroke="#edf5fa"
            strokeWidth="2.5"
          />
          <ellipse
            cx="98"
            cy="83"
            rx="46"
            ry="11"
            fill="#dae8e9"
            stroke="#f6f6e7"
            strokeWidth="2"
          />
          <ellipse cx="98" cy="83" rx="31" ry="5" fill="#98b4c1" />
          <path
            d="M65 103v52q0 14 12 18"
            stroke="#f4fbfb"
            strokeWidth="3.5"
            opacity=".75"
          />
          <path
            d="M81 177q24 5 46-2"
            stroke="#87acbf"
            strokeWidth="2"
            opacity=".45"
          />
          <path
            d="M105 150v-29m0 18q-20-2-19-18 20 0 19 18Zm1-7q4-18 23-17-2 18-23 17Z"
            fill="#d5e6d5"
            stroke="#eff2d7"
            strokeWidth="1.5"
          />
        </>
      )}
      {kind === 'pot' && (
        <>
          <path
            d="M58 114h86l-10 72q-33 12-65 0Z"
            fill="#cdc6e5"
            stroke="#f7f0f6"
            strokeWidth="3"
          />
          <ellipse
            cx="101"
            cy="114"
            rx="46"
            ry="10"
            fill="#c1d3b8"
            stroke="#fff2e1"
            strokeWidth="4"
          />
          <path
            d="M100 113V35m0 54Q48 87 42 50q48-11 58 39Zm0-23q8-39 54-44-1 39-54 44Z"
            fill="#b6e0b4"
            stroke="#e4f5cc"
            strokeWidth="2.5"
          />
          <path
            d="m102 82 34-36m-36 49L57 64"
            stroke="#93c4a1"
            strokeWidth="1.5"
          />
          <path d="M72 133v35" stroke="#fff3f2" strokeWidth="3" opacity=".65" />
        </>
      )}
      {(kind === 'glass' || kind === 'jar') && (
        <>
          <path
            d={
              kind === 'jar'
                ? 'M46 31h108q11 2 11 16v127q-63 23-130 0V48q0-14 11-17Z'
                : 'm35 36 13 140q52 22 105-1l12-139'
            }
            fill={`url(#${id}-glass)`}
            stroke="#effff2"
            strokeWidth="3"
          />
          <ellipse
            cx="100"
            cy={kind === 'jar' ? 39 : 35}
            rx="64"
            ry="14"
            fill="#dcf8e8"
            fillOpacity=".35"
            stroke="#f8fff2"
            strokeWidth="2"
          />
          <path
            d="m45 112 7 61q47 17 97 0l6-61q-51 13-110 0Z"
            fill={kind === 'jar' ? color : '#b4e4d5'}
            opacity={kind === 'jar' && variant === 1 ? 0.12 : 0.45}
          />
          <ellipse
            cx="100"
            cy="111"
            rx="55"
            ry="11"
            fill={kind === 'jar' ? color : '#d5f5df'}
            opacity={kind === 'jar' && variant === 1 ? 0.1 : 0.5}
          />
          <path d="m51 56 7 78" stroke="#fffef0" strokeWidth="4" />
          <path d="M69 176q31 7 63 0" stroke="#f2fff1" strokeWidth="2" />
          {kind === 'jar' && (
            <>
              <rect
                x="34"
                y="23"
                width="132"
                height="19"
                rx="6"
                fill={variant === 1 ? '#d6b997' : '#dbd9b5'}
                stroke="#fff4d3"
                strokeWidth="3"
              />
              {variant === 1 ? (
                <g>
                  <path
                    d="m89 169-15-72m20 72 18-91m-11 91 30-54"
                    stroke="#8fb7a2"
                    strokeWidth="2.3"
                  />
                  {[
                    [73, 99, -12],
                    [112, 86, 12],
                    [129, 118, 28],
                  ].map(([x, y, a]) => (
                    <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
                      <path d="M0 12V-10" stroke="#9db2b5" strokeWidth="2" />
                      {[-8, -1, 6].map((dy, n) => (
                        <g key={dy}>
                          <ellipse
                            cx="-4"
                            cy={dy}
                            rx="4.5"
                            ry="3"
                            fill={n % 2 ? '#c3afdb' : '#ded0ed'}
                          />
                          <ellipse
                            cx="4"
                            cy={dy + 2}
                            rx="4.5"
                            ry="3"
                            fill="#c5b2dd"
                          />
                        </g>
                      ))}
                    </g>
                  ))}
                  <path d="m83 151 28-1" stroke="#e3c89d" strokeWidth="4" />
                </g>
              ) : (
                <>
                  <rect
                    x="70"
                    y="91"
                    width="59"
                    height="45"
                    rx="8"
                    fill="#f6f4d7"
                  />
                  <path
                    d="M95 124q-10-14 0-22m8 22q11-11 3-21"
                    stroke="#b1c5a4"
                    strokeWidth="3"
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </svg>
  );
}
