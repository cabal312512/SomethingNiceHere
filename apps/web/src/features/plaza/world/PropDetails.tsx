import type { PropKind } from './scenes';

/** A few material marks per prop; leave the surrounding glass and sky open. */
export function PropDetails({
  kind,
  variant = 0,
}: {
  kind: PropKind;
  variant?: number;
}) {
  switch (kind) {
    case 'house':
      return (
        <g>
          <path
            d="m38 50 62-33 57 40"
            stroke="#ffe7c4"
            strokeWidth="1.5"
            opacity=".6"
          />
          <path
            d="M141 24h15m-15 11h15m-8-11v11"
            stroke="#ffdfba"
            strokeWidth="1.5"
          />
          <path d="M36 103v32m45-32v32" stroke="#b6ddd5" strokeWidth="7" />
          <path d="M45 137h28" stroke="#edb38a" strokeWidth="4" />
          <path
            d="M36 162h25m-15-7v7m96 12h22m-9-7v7"
            stroke="#f1b582"
            strokeWidth="1.6"
            opacity=".6"
          />
          <path
            d="M92 130q10-5 20 0m-27 48h15"
            stroke="#cceaf0"
            strokeWidth="1.8"
            opacity=".6"
          />
        </g>
      );
    case 'mill':
      return (
        <g>
          <path
            d="m77 31 46 0m-53 10h62m-68 11h74"
            stroke="#d3e5c6"
            strokeWidth="1"
            opacity=".55"
          />
          <path
            d="M78 71l-7 44m57-39 10 40m-62 7 37 0"
            stroke="#decfac"
            strokeWidth="1.1"
            opacity=".5"
          />
          <path d="M81 88v28m38-28v28" stroke="#a6c8b8" strokeWidth="3" />
          <path
            d="M91 92l6 0m7 15 5 0"
            stroke="#eafff2"
            strokeWidth="2"
            opacity=".8"
          />
          <path
            d="M45 157v11m111-11v11M43 182h18m79 0h16"
            stroke="#d9c8a3"
            strokeWidth="1.4"
          />
          {[31, 75, 124, 169].map((x) => (
            <circle key={x} cx={x} cy="133" r="1.5" fill="#faf2d9" />
          ))}
        </g>
      );
    case 'flower':
      return (
        <g>
          <path
            d="m61 139 26 12m47-38-26 18"
            stroke="#d4edb4"
            strokeWidth="1.8"
          />
          {variant % 2 === 0 ? (
            <>
              <path
                d="M91 34q-11 5-11 15m36 39q9-4 11-13"
                stroke="#fff5e5"
                strokeWidth="2.4"
                opacity=".7"
              />
              <ellipse cx="66" cy="136" rx="2" ry="3" fill="#efffe1" />
            </>
          ) : (
            <path
              d="m60 43 3 12m71-31 4 12m-32-29 1 11"
              stroke="#fff7ff"
              strokeWidth="1.6"
              opacity=".75"
            />
          )}
        </g>
      );
    case 'cart':
      return (
        <g>
          <path
            d="m45 71 7 63m41-63v63m37-63-7 63"
            stroke="#cbd6fd"
            strokeWidth="1.4"
          />
          {[52, 129].map((x) => (
            <g key={x}>
              <circle
                cx={x}
                cy="163"
                r="19"
                fill="none"
                stroke="#a7e7dd"
                strokeWidth="1.5"
              />
              <path
                d={`m${x - 13} 150 26 26m0-26-26 26`}
                stroke="#c5edcf"
                strokeWidth="1.4"
              />
            </g>
          ))}
          <path d="m177 75 12-14" stroke="#eff6d0" strokeWidth="8" />
          <path d="M43 79h7m72 39h7" stroke="#fff4e1" strokeWidth="2" />
        </g>
      );
    case 'fence':
      return (
        <g>
          {[38, 106, 173].map((x) => (
            <g key={x}>
              <path
                d={`M${x - 4} 65v108m7-93v37`}
                stroke="#f6dfb1"
                strokeWidth="1.4"
              />
              <circle cx={x} cy="77" r="2.1" fill="#b49c7c" />
              <circle cx={x} cy="139" r="2.1" fill="#b49c7c" />
            </g>
          ))}
        </g>
      );
    case 'can':
      return (
        <g>
          <path
            d="M97 150v-34m0 10q-18-2-14-13 16 0 14 13m1 12q17-1 15-13-14 2-15 13"
            stroke="#d4f1d4"
            strokeWidth="2.3"
          />
          <path
            d="M134 93v55m4-7v13"
            stroke="#43b9cc"
            strokeWidth="1.6"
            opacity=".45"
          />
          <path
            d="m13 77 3 3m4-8 4 4m-10 8 4 3"
            stroke="#76b9af"
            strokeWidth="1.5"
          />
          <ellipse cx="91" cy="74" rx="24" ry="3" fill="#76c8be" opacity=".5" />
        </g>
      );
    case 'sack':
      return (
        <g>
          <path
            d="M67 44q10 18-3 43m63-37q-4 19 7 36M60 122q-18 39 0 55m77-54q15 35 2 52"
            stroke="#e7c88d"
            strokeWidth="2"
          />
          <path
            d="m70 37-4 8m15-7-2 8m15-6v8m12-8 2 8m10-10 3 8"
            stroke="#fff0c6"
            strokeWidth="1.7"
          />
          <path
            d="M79 66h41v17H79Z"
            fill="#fff0c1"
            stroke="#e1c38d"
            strokeWidth="1"
          />
          <path d="m89 74 8 2 13-2" stroke="#c2bc85" strokeWidth="1.3" />
        </g>
      );
    case 'stone':
      return (
        <g>
          <path
            d="m31 139 25-10 25 17 33-7 32 21"
            stroke="#96bbca"
            strokeWidth="2"
            opacity=".55"
          />
          <path d="m116 76 23 10 13 21" stroke="#def0eb" strokeWidth="2.4" />
          <path d="m64 157 15 3m45-39 7 2" stroke="#cce5de" strokeWidth="2" />
        </g>
      );
    case 'basket':
      return (
        <g>
          <path
            d="M63 62q-4-32 20-34m-47 91q68 11 137 0m-132 24q61 10 128 0m-123 22q54 9 120 0"
            stroke="#fff0bc"
            strokeWidth="1.7"
            opacity=".7"
          />
          <path
            d="M77 111l4 71m40-72-3 73m34-72-8 71"
            stroke="#ba8e5b"
            strokeWidth="1.3"
            opacity=".5"
          />
          <path
            d="m38 93 8 10m18-17 8 15m56-15 7 13m17-12 7 10"
            stroke="#ffd6c2"
            strokeWidth="1.6"
          />
        </g>
      );
    case 'table':
      return (
        <g>
          <path
            d="m15 18 42-1m19 2h46m15-1h42M47 35h29m38 2h43"
            stroke="#ffe7be"
            strokeWidth="1.6"
          />
          <path
            d="m30 57 2 113m133-113 2 115"
            stroke="#f2cf9d"
            strokeWidth="1.2"
          />
          {[34, 165].map((x) => (
            <g key={x}>
              <circle cx={x} cy="60" r="2" fill="#bd986b" />
              <circle cx={x} cy="132" r="2" fill="#bd986b" />
            </g>
          ))}
        </g>
      );
    case 'mug':
      return (
        <g>
          <path
            className="core-tea-steam"
            d="M79 43q-8-10 0-18t-1-17m27 33q8-10 0-19"
            stroke="#f7f4ff"
            strokeWidth="2.4"
            opacity=".6"
          />
          <path
            d="M42 153q47 13 99 0"
            stroke="#a391d5"
            strokeWidth="1.5"
            opacity=".45"
          />
          <path d="m78 63 26 0" stroke="#f7dec0" strokeWidth="1.3" />
          <circle cx="119" cy="143" r="3" fill="#f4e7ff" />
        </g>
      );
    case 'plate':
      return (
        <g>
          <path d="M29 151q70 36 142 0" stroke="#f4fff0" strokeWidth="1.6" />
          <path
            d="m58 82 2 7m10-10 2 7m7 15 2 6"
            stroke="#ffefbc"
            strokeWidth="2.2"
          />
          <path d="M105 95q2-6 9-7" stroke="#ffe4d8" strokeWidth="2.6" />
        </g>
      );
    case 'boat':
      return (
        <g>
          <path
            d="m96 29-69 115m77-110 75 109M24 170q65 17 143-3"
            stroke="#fff2c8"
            strokeWidth="1.3"
            opacity=".75"
          />
          <path
            d="M51 115h30m-37 10h37m42-26 22 25"
            stroke="#f4d297"
            strokeWidth="1.5"
          />
          <path d="m39 176 14 8m83-9 15 1" stroke="#57abc9" strokeWidth="2" />
          <circle cx="57" cy="168" r="1.5" fill="#fffbed" />
          <circle cx="99" cy="168" r="1.5" fill="#fffbed" />
        </g>
      );
    case 'parasol':
      return (
        <g>
          <path
            d="M100 16q-51 14-61 53m61-53q-5 31 0 53m0-53q31 12 31 53"
            stroke="#efe7ff"
            strokeWidth="1.5"
            opacity=".65"
          />
          <path
            d="M33 49q21-23 45-28m29 66 5 13-6 9"
            stroke="#fff0f5"
            strokeWidth="2"
            opacity=".6"
          />
          <circle cx="100" cy="15" r="3" fill="#fff2ce" />
          <path d="M96 117v56" stroke="#fff0c4" strokeWidth="1.4" />
        </g>
      );
    case 'bucket':
      return (
        <g>
          <circle cx="41" cy="88" r="4" fill="#d4e5ff" />
          <circle cx="160" cy="88" r="4" fill="#d4e5ff" />
          <path
            d="m52 103 7 54m-4 10 2 7m83-69-5 52"
            stroke="#cbd6ff"
            strokeWidth="2.5"
          />
          <path
            d="M53 171q46 12 93 0"
            stroke="#8599e0"
            strokeWidth="2"
            opacity=".5"
          />
          <path d="m79 68 14-2m21 7 9 2" stroke="#d8b782" strokeWidth="1.8" />
        </g>
      );
    case 'shovel':
      return (
        <g>
          <path
            d="M83 8h30l-4 9H87Z"
            fill="#eff0ce"
            stroke="#8ab589"
            strokeWidth="1.5"
          />
          <path d="M99 140v43m-26-42 6 28" stroke="#d7e9b4" strokeWidth="2.6" />
          <path d="M96 74v48" stroke="#f7dbaa" strokeWidth="2" />
        </g>
      );
    case 'shell':
      return (
        <g>
          <path
            d="M28 73q0-10 10-14m19-16 12-8m47-9 6 4m31 20 5 10"
            stroke="#fff3e4"
            strokeWidth="2.5"
            opacity=".8"
          />
          <path
            d="M34 148q28-2 44 18m52 0q23-16 39-15"
            stroke="#edaca6"
            strokeWidth="1.4"
            opacity=".5"
          />
          <path d="M72 180h49" stroke="#ffeedd" strokeWidth="1.5" />
        </g>
      );
    case 'ball':
      return (
        <g>
          <path
            d="M33 65q14-27 38-30"
            stroke="#fff9db"
            strokeWidth="6"
            opacity=".8"
          />
          <path
            d="M41 159q47 44 100 10"
            stroke="#eac992"
            strokeWidth="3"
            opacity=".35"
          />
          <circle
            cx="100"
            cy="24"
            r="4.5"
            fill="none"
            stroke="#e3cb98"
            strokeWidth="1.8"
          />
          <path d="M97 24h6" stroke="#e3cb98" strokeWidth="1" />
        </g>
      );
    case 'driftwood':
      return (
        <g>
          <path
            d="M31 80q6 21-4 39m14-35q7 12-1 27m53-40 16-9 12 6m-20 7 9-5m48 11 14 4"
            stroke="#bda27d"
            strokeWidth="2"
            opacity=".5"
          />
          <path
            d="m70 126 37-7 45 4m-85-20 18 2"
            stroke="#fff0c8"
            strokeWidth="2"
            opacity=".65"
          />
        </g>
      );
    default:
      return null;
  }
}
