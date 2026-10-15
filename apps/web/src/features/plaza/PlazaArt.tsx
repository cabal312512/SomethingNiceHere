import { useId } from 'react';
import type { Kind } from '@snh/contracts';

export function LittleArt({ kind }: { kind: Kind }) {
  const id = 'little-' + useId().replaceAll(':', '');
  return (
    <span className={`little-art little-art-${kind}`} aria-hidden="true">
      <svg className="little-entry-art" viewBox="0 0 88 80" fill="none">
        <defs>
          <linearGradient
            id={`${id}-blue`}
            x1="16"
            y1="14"
            x2="66"
            y2="66"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#f1fff0" stopOpacity=".95" />
            <stop offset="1" stopColor="#9cd7eb" stopOpacity=".73" />
          </linearGradient>
          <linearGradient
            id={`${id}-mint`}
            x1="20"
            y1="19"
            x2="62"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#eff8be" stopOpacity=".96" />
            <stop offset="1" stopColor="#8dd5b4" stopOpacity=".78" />
          </linearGradient>
          <linearGradient
            id={`${id}-violet`}
            x1="20"
            y1="16"
            x2="63"
            y2="68"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#f6dce2" stopOpacity=".96" />
            <stop offset="1" stopColor="#b6aaed" stopOpacity=".88" />
          </linearGradient>
          <linearGradient
            id={`${id}-letter`}
            x1="14"
            y1="28"
            x2="70"
            y2="66"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#efffee" stopOpacity=".95" />
            <stop offset="1" stopColor="#a6e0d4" stopOpacity=".77" />
          </linearGradient>
        </defs>
        <ellipse
          className="little-entry-shadow"
          cx="44"
          cy="70"
          rx="23"
          ry="3.5"
          fill="#39818d"
          fillOpacity=".12"
        />
        {kind === 'borrow' ? (
          <>
            <ellipse
              cx="44"
              cy="43"
              rx="33"
              ry="27"
              stroke="#edfff2"
              strokeOpacity=".45"
              strokeWidth=".8"
              strokeDasharray="1 4"
            />
            <path
              d="M15 36c2-11 6-17 15-21m31 52 12-10"
              stroke="#d9f4db"
              strokeOpacity=".55"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <circle cx="16" cy="28" r="2" fill="#f3d38d" />
            <circle cx="73" cy="49" r="1.7" fill="#b9d6ed" />
            <g className="little-entry-object little-entry-clock">
              <path
                d="m30 63-4 7m32-7 4 7"
                stroke="#d9f6ee"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M39 14h10m-5 0v7"
                stroke="#b5e5e9"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle
                cx="44"
                cy="42"
                r="25"
                fill={`url(#${id}-blue)`}
                stroke="#f2fff3"
                strokeWidth="1.5"
              />
              <circle
                cx="44"
                cy="42"
                r="20.5"
                stroke="#7ebac5"
                strokeWidth=".8"
              />
              <path
                d="M44 24v3m18 15h-3M44 60v-3M26 42h3"
                stroke="#73a9b8"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="m31 29 1.5 1.5m25-1.5L56 30.5m1 24L55.5 53m-25 1.5L32 53"
                stroke="#8cb7bf"
                strokeWidth="1"
                strokeLinecap="round"
              />
              <g className="little-entry-minute">
                <path
                  d="M44 42V31"
                  stroke="#4089a8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
              <path
                d="m44 42 8 5"
                stroke="#4089a8"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle
                cx="44"
                cy="42"
                r="2"
                fill="#f1d082"
                stroke="#fff7d9"
                strokeWidth=".8"
              />
              <path
                d="M44 17a25 25 0 0 1 21.7 12.5"
                stroke="#f2d697"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M24 35a21 21 0 0 1 10-11"
                stroke="#fffdf1"
                strokeOpacity=".7"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
            <g className="little-entry-cup">
              <ellipse
                cx="17"
                cy="68"
                rx="10"
                ry="2.2"
                fill="#c4dab2"
                fillOpacity=".65"
              />
              <path
                d="M21 56h3c5 0 5 7-1 7h-2"
                stroke="#fff2cb"
                strokeWidth="1.6"
              />
              <path
                d="M9 55h13l-1 9c-2 4-9 4-11 0l-1-9Z"
                fill="#f2d69d"
                fillOpacity=".94"
                stroke="#fff4ce"
                strokeWidth=".8"
              />
              <ellipse
                cx="15.5"
                cy="55"
                rx="6.5"
                ry="1.7"
                fill="#c2a580"
                stroke="#ffe9b9"
                strokeWidth=".7"
              />
              <path
                d="M12 58v5"
                stroke="#fff9de"
                strokeWidth="1"
                strokeLinecap="round"
              />
              <path
                className="little-entry-steam"
                d="M13 50c-4-4 4-5 1-9m5 10c-3-3 3-5 1-7"
                stroke="#fff9df"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>
            <path
              className="little-entry-accent"
              d="m72 23 2 4 4 1-4 2-1 4-2-4-4-1 4-2 1-4Z"
              fill="#ffebbd"
            />
          </>
        ) : kind === 'found' ? (
          <>
            <g transform="rotate(-11 43 43)">
              <path
                d="M22 17h34l7 8v39H22V17Z"
                fill="#f4f2cc"
                fillOpacity=".4"
                stroke="#f9ffde"
                strokeOpacity=".55"
                strokeWidth=".7"
              />
              <path
                d="M56 17v8h7M28 59h13m-13-4h7"
                stroke="#b1c6a2"
                strokeOpacity=".8"
                strokeWidth=".8"
                strokeLinecap="round"
              />
              <path
                d="m24 12 15 1-2 6-14-1 1-6Z"
                fill="#e9d894"
                fillOpacity=".75"
              />
            </g>
            <g className="little-entry-object little-entry-leaf">
              <path
                d="M23 61C12 31 34 13 68 16c0 31-14 53-45 45Z"
                fill={`url(#${id}-mint)`}
                stroke="#edffde"
                strokeWidth="1.2"
              />
              <path
                d="M19 67c17-21 28-31 43-45m-29 29-2-13m11 4V28m-1 15 15 1m-5-13 10 2"
                stroke="#5d9b85"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <path
                d="M22 51c0-17 16-30 36-31"
                stroke="#f4ffe1"
                strokeWidth="1.2"
                strokeOpacity=".7"
                strokeLinecap="round"
              />
              <path
                d="M47 47c-5-6-1-10 2-14 2 5 6 7 3 11a4 4 0 0 1-5 3Z"
                fill="#defff8"
                fillOpacity=".72"
                stroke="#f7ffeb"
                strokeWidth=".8"
              />
              <path
                d="m47 40 1-2"
                stroke="#fffdf1"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
            <g className="little-entry-flowers" strokeLinecap="round">
              <path
                d="M59 71v-8m12 8-3-14m-9 11-3-2m13-3 3-2"
                stroke="#71a997"
                strokeWidth="1"
              />
              <path
                d="M58 60c-4-5-7 1-3 3-2 4 5 5 6 1 6 0 5-7 1-6-1-4-5-2-4 2Z"
                fill="#f2d38a"
                stroke="#fff3c4"
                strokeWidth=".5"
              />
              <path
                d="M67 55c-3-4-6 0-3 2-2 4 3 5 5 2 4 1 5-5 2-5-1-4-5-2-4 1Z"
                fill="#c5c4e9"
                stroke="#eef2ff"
                strokeWidth=".5"
              />
              <circle cx="58" cy="63" r="1.5" fill="#fff2bd" />
              <circle cx="68" cy="56" r="1.2" fill="#fff4cd" />
            </g>
            <ellipse
              cx="22"
              cy="70"
              rx="5"
              ry="2.3"
              fill="#a7d6d8"
              stroke="#e8f8e7"
              strokeWidth=".6"
            />
            <path
              className="little-entry-accent"
              d="m65 55 1.5 4.5L71 61l-4.5 1.5L65 67l-1.5-4.5L59 61l4.5-1.5L65 55Z"
              fill="#f4d990"
            />
          </>
        ) : kind === 'patch' ? (
          <>
            <path
              d="M15 26c-12 16 0 31 13 35s21 5 30 11"
              stroke="#eaffdf"
              strokeOpacity=".65"
              strokeWidth="1"
              strokeDasharray="2 3"
              strokeLinecap="round"
            />
            <g transform="rotate(13 57 43)">
              <rect
                x="39"
                y="23"
                width="30"
                height="33"
                rx="6"
                fill="#a7d8bf"
                fillOpacity=".6"
                stroke="#e5ffdd"
                strokeWidth=".7"
              />
              <path
                d="M44 27h20v23"
                stroke="#efffe3"
                strokeWidth=".7"
                strokeDasharray="1 3"
              />
            </g>
            <g
              className="little-entry-object little-entry-patch"
              transform="rotate(-10 44 42)"
            >
              <rect
                x="23"
                y="21"
                width="44"
                height="43"
                rx="10"
                fill={`url(#${id}-violet)`}
                stroke="#fff0ed"
                strokeWidth="1.3"
              />
              <rect
                x="27"
                y="25"
                width="36"
                height="35"
                rx="7"
                stroke="#f9f0e1"
                strokeWidth="1"
                strokeDasharray="1.5 3"
              />
              <path
                d="m32 19 10-5 8 8-10 4-8-7Z"
                fill="#f4e1a7"
                stroke="#fff5d3"
                strokeWidth=".7"
              />
              <path
                d="m60 54 7 1-5 8-5-5 3-4Z"
                fill="#b8dfcb"
                stroke="#effce3"
                strokeWidth=".6"
              />
              <g className="little-entry-patch-face">
                <g className="little-entry-patch-eyes" fill="#7a79aa">
                  <circle cx="37" cy="40" r="1.8" />
                  <circle cx="52" cy="40" r="1.8" />
                </g>
                <path
                  d="M38 47c4 4 9 4 13-1"
                  stroke="#7a79aa"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="33"
                  cy="46"
                  rx="3"
                  ry="1.4"
                  fill="#e5a7be"
                  fillOpacity=".65"
                />
                <ellipse
                  cx="56"
                  cy="46"
                  rx="3"
                  ry="1.4"
                  fill="#e5a7be"
                  fillOpacity=".65"
                />
              </g>
            </g>
            <g transform="rotate(9 18 58)">
              <path
                d="M10 52h14l2 14H11l-1-14Z"
                fill="#e5afbc"
                fillOpacity=".8"
                stroke="#ffe4d9"
                strokeWidth=".6"
              />
              <path
                d="m13 55 8 8m-8 0 8-8"
                stroke="#f8e8d1"
                strokeWidth=".8"
                strokeLinecap="round"
              />
            </g>
            <path
              d="m68 54 7 12m-1-2 1-1"
              stroke="#f1f4df"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M73 63c-2 7-7 9-9 6"
              stroke="#d5b5e6"
              strokeWidth=".8"
              strokeLinecap="round"
            />
            <path
              className="little-entry-accent"
              d="m15 31 2 4 5 1-4 3 1 5-4-3-4 2 1-5-3-3 5-1 1-3Z"
              fill="#fbe6b2"
            />
          </>
        ) : (
          <>
            <path
              d="M8 62c-8-18 15-12 11-2-2 7-8 4-7 0m55 9 11-5"
              stroke="#eaffdf"
              strokeWidth=".8"
              strokeDasharray="2 3"
              strokeLinecap="round"
              strokeOpacity=".65"
            />
            <g
              opacity=".6"
              transform="rotate(-15 17 26)"
              stroke="#acd1b7"
              strokeWidth=".7"
            >
              <circle cx="17" cy="26" r="9" />
              <circle cx="17" cy="26" r="6.5" />
              <path d="M20 21c8-3 9 3 17 0m-16 4c7-3 8 3 17 0m-16 4c7-3 8 3 17 0" />
            </g>
            <g className="little-entry-object little-entry-envelope">
              <rect
                x="15"
                y="29"
                width="58"
                height="37"
                rx="5"
                fill="#98cbbd"
                fillOpacity=".5"
                stroke="#e9fff0"
              />
              <g className="little-entry-letter-paper">
                <path
                  d="M25 15h32l8 8v32H25V15Z"
                  fill="#fff4d5"
                  fillOpacity=".92"
                  stroke="#fffbe3"
                />
                <path
                  d="M57 15v8h8"
                  fill="#ead8b0"
                  stroke="#fff6d8"
                  strokeWidth=".7"
                />
                <path
                  d="M33 30h21m-21 6h16"
                  stroke="#b1b19b"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <path
                  d="m42 43 2 3 4 1-3 3v4l-3-2-4 1 1-4-2-3 4-1 1-2Z"
                  fill="#e7c77e"
                />
              </g>
              <path
                d="M15 32 42 49a4 4 0 0 0 4 0l27-17v29a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5V32Z"
                fill={`url(#${id}-letter)`}
                stroke="#edfff0"
                strokeWidth="1.1"
              />
              <path
                d="m16 64 21-17m35 17L51 47"
                stroke="#eaffed"
                strokeWidth="1"
              />
              <path
                d="m31 59 5-2m2 2 3-1"
                stroke="#7cb7a4"
                strokeWidth=".8"
                strokeLinecap="round"
              />
              <rect
                x="60"
                y="49"
                width="7"
                height="9"
                rx="1"
                fill="#c5dda5"
                fillOpacity=".7"
                stroke="#f4ffe2"
                strokeWidth=".7"
              />
            </g>
            <g className="little-entry-postage" transform="rotate(12 73 26)">
              <path
                d="M67 17h13v18H67V17Z"
                fill="#f7e3ac"
                fillOpacity=".84"
                stroke="#fff3d6"
                strokeWidth="1"
                strokeDasharray="1 1.8"
              />
              <path d="M69 31h9v-11h-9v11Z" stroke="#c6b88b" strokeWidth=".6" />
              <circle cx="73.5" cy="25" r="2.4" fill="#ebc974" />
              <path d="m71 29 2-2 3 3" stroke="#a1b490" strokeWidth=".7" />
            </g>
            <path
              className="little-entry-accent"
              d="m14 19 1.5 4.5L20 25l-4.5 1.5L14 31l-1.5-4.5L8 25l4.5-1.5L14 19Z"
              fill="#fbe7b3"
            />
          </>
        )}
      </svg>
    </span>
  );
}

export function PlazaArt({
  kind,
  entry = false,
}: {
  kind: 'core' | 'journal' | 'terrarium' | 'canvas' | 'relay';
  entry?: boolean;
}) {
  const id = useId().replaceAll(':', '');
  return (
    <svg
      className={`plaza-art plaza-art-${kind}`}
      viewBox={
        kind === 'core'
          ? '0 0 640 420'
          : entry && kind === 'relay'
            ? '65 17 224 155'
            : '0 0 320 200'
      }
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#b2f6ef" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id={`${id}-blue`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#95eaff" />
          <stop offset="1" stopColor="#2695ee" />
        </linearGradient>
        <linearGradient id={`${id}-mint`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#d1ffbd" />
          <stop offset="1" stopColor="#42c8a8" />
        </linearGradient>
        <linearGradient id={`${id}-pink`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffe3b7" />
          <stop offset="1" stopColor="#f59bba" />
        </linearGradient>
      </defs>
      {kind === 'core' ? (
        <>
          <ellipse
            cx="321"
            cy="343"
            rx="237"
            ry="37"
            fill="#228bbe"
            opacity=".09"
          />
          <path
            d="M83 267 335 181 558 257 313 352 83 267Z"
            fill={`url(#${id}-glass)`}
            stroke="white"
            strokeOpacity=".75"
          />
          <path
            d="M83 267v17l230 88 245-98v-17l-245 95-230-85Z"
            fill="#8edbea"
            fillOpacity=".25"
            stroke="white"
            strokeOpacity=".6"
          />
          <path
            d="M146 274 327 215M219 302l180-61M294 331l179-64M220 221l231 81M301 196l230 80"
            stroke="#fff"
            strokeOpacity=".25"
          />
          <g className="plaza-art-mobile">
            <path
              d="M198 158v-45m0 0 132-30 91 40m-91-40v-27"
              stroke="#eaffff"
              strokeWidth="2"
            />
            <path
              d="M329 36c2 12 8 17 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-3 18-8 20-20Z"
              fill="#ffdd7f"
              stroke="#fff6cb"
            />
            <path d="M198 112v34m222-23v42" stroke="#f4ffff" />
            <circle
              cx="198"
              cy="160"
              r="14"
              fill={`url(#${id}-pink)`}
              stroke="#fff"
            />
            <path
              d="m421 151 15 24-28 1 13-25Z"
              fill="#b7a0f5"
              stroke="#f0eaff"
            />
          </g>
          <g className="plaza-art-friend">
            <path
              d="M171 239c0-32 18-53 45-53 25 0 44 23 44 53v22c-4 17-18 28-44 28-25 0-41-10-45-28v-22Z"
              fill={`url(#${id}-blue)`}
              stroke="#e3fbff"
              strokeWidth="2"
            />
            <path
              d="M177 232c1-23 14-39 32-41"
              stroke="white"
              strokeWidth="5"
              strokeLinecap="round"
              opacity=".5"
            />
            <ellipse cx="203" cy="240" rx="3" ry="4" fill="#215d89" />
            <ellipse cx="228" cy="240" rx="3" ry="4" fill="#215d89" />
            <path
              d="M210 252q6 5 12 0"
              stroke="#215d89"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
          <g className="plaza-art-pebble">
            <path
              d="M326 276c0-24 19-40 42-40 25 0 47 16 47 40 0 21-22 31-46 31-25 0-43-10-43-31Z"
              fill={`url(#${id}-mint)`}
              stroke="#f2ffdc"
              strokeWidth="2"
            />
            <path
              d="M339 266c6-12 19-17 30-17"
              stroke="white"
              strokeWidth="4"
              strokeLinecap="round"
              opacity=".5"
            />
            <circle cx="359" cy="273" r="2.5" fill="#387c70" />
            <circle cx="381" cy="273" r="2.5" fill="#387c70" />
          </g>
          <g className="plaza-art-cube">
            <path
              d="m421 225 34-18 31 17-33 19-32-18Z"
              fill="#ffc8d2"
              stroke="#fff2f4"
            />
            <path
              d="m421 225 32 18v35l-32-18v-35Z"
              fill="#ee97bb"
              stroke="#fff0f8"
            />
            <path
              d="m453 243 33-19v35l-33 19v-35Z"
              fill="#b895ef"
              stroke="#f9eaff"
            />
          </g>
          <path
            d="M102 173c-16-4-17-19-5-26 1-17 24-23 33-9 15-4 26 14 14 24l-42 11Z"
            fill="#f8feff"
            fillOpacity=".85"
          />
          <circle cx="501" cy="152" r="5" fill="#ffe198" />
          <circle cx="129" cy="299" r="5" fill="#a4eadc" />
          <path d="m482 321 8-12 6 13" stroke="#eaffff" strokeWidth="2" />
        </>
      ) : kind === 'journal' ? (
        <>
          <g transform="rotate(-9 160 106)">
            <rect
              x="77"
              y="38"
              width="169"
              height="133"
              rx="12"
              fill={`url(#${id}-glass)`}
              stroke="#fff"
            />
            <path d="M102 38v133" stroke="#fff" strokeOpacity=".8" />
            <path
              d="M119 123h66m-66 13h89"
              stroke="#539eac"
              strokeOpacity=".4"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="147" cy="82" r="22" fill="#ffe4a1" stroke="#fff4d2" />
            <circle cx="141" cy="78" r="1.7" fill="#9a8151" />
            <circle cx="154" cy="78" r="1.7" fill="#9a8151" />
            <path
              d="M140 86q7 8 15-1"
              stroke="#9a8151"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <rect
              x="189"
              y="67"
              width="30"
              height="32"
              rx="6"
              fill="#b0e9cc"
              transform="rotate(12 189 67)"
            />
            <path d="m197 84 5 4 8-10" stroke="#548979" strokeWidth="2" />
          </g>
          <path
            d="m234 122 10-4 13 41-9 13-9-9-5-41Z"
            fill="#a7c7ef"
            stroke="#ecf6ff"
          />
        </>
      ) : kind === 'terrarium' ? (
        <>
          <ellipse
            cx="162"
            cy="168"
            rx="99"
            ry="13"
            fill="#438da5"
            opacity=".09"
          />
          <path
            d="M80 68 160 31l82 37v83l-82 27-80-27V68Z"
            fill={`url(#${id}-glass)`}
            stroke="#eeffff"
          />
          <path
            d="m80 68 80 32 82-32M160 100v78"
            stroke="white"
            strokeOpacity=".6"
          />
          <path
            d="M90 140c39-40 84-35 141 1l-71 25-70-26Z"
            fill={`url(#${id}-mint)`}
            fillOpacity=".7"
          />
          <path
            d="M150 141v-31m0 15c-20 1-28-11-25-20 16-2 26 7 25 20Zm0-9c-2-17 8-28 23-26 2 14-7 26-23 26Z"
            fill="#68c89c"
            stroke="#3d9b84"
            strokeWidth="1.5"
          />
          <path
            d="M198 145v-15m-13-1c0-17 28-17 28 0h-28Z"
            fill="#f7b19e"
            stroke="#ffe6cb"
          />
          <circle cx="111" cy="141" r="7" fill="#a4b8ed" />
        </>
      ) : kind === 'canvas' ? (
        <>
          <path
            d="M92 131c14-42 36-70 61-41s31 40 68-17"
            stroke="#7dd9e5"
            strokeWidth="17"
            strokeLinecap="round"
          />
          <path
            d="M102 137c13-38 35-57 52-34"
            stroke="#c3f2d2"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <g transform="rotate(30 197 92)">
            <rect
              x="190"
              y="44"
              width="14"
              height="73"
              rx="7"
              fill="#a4b6f1"
              stroke="#edf4ff"
            />
            <path
              d="M189 109h16l5 26c-10 9-23 9-27 0l6-26Z"
              fill="#ffe0ab"
              stroke="#fff7e6"
            />
          </g>
          <path
            d="m105 59 4 9 10 1-8 7 2 10-8-6-9 5 3-10-7-7 10-1 3-8Z"
            fill="#ffdc8f"
          />
        </>
      ) : (
        <>
          <ellipse
            className="relay-flight-shadow"
            cx="196"
            cy="163"
            rx="61"
            ry="7"
            fill="#408f9f"
            opacity=".09"
          />
          <path
            className="relay-flight-trail"
            d="M34 147c47 24 97-4 82-27-14-20-41-2-24 17 16 17 46 12 65-8"
            stroke="#e9ffff"
            strokeOpacity=".85"
            strokeWidth="1.4"
            strokeDasharray="3 6"
            strokeLinecap="round"
          />
          <path
            className="relay-wind relay-wind-one"
            d="M70 104h27"
            stroke="#e5ffff"
            strokeOpacity=".65"
            strokeLinecap="round"
          />
          <path
            className="relay-wind relay-wind-two"
            d="M81 113h19"
            stroke="#e5ffff"
            strokeOpacity=".55"
            strokeLinecap="round"
          />
          <g className="relay-flight-body">
            <g className="relay-folded-plane">
              <path
                d="m115 94 151-57-55 111-36-37-60-17Z"
                fill={`url(#${id}-glass)`}
                stroke="#f6ffff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="m175 111 91-74-69 90-22-16Z"
                fill="#8dcfd4"
                fillOpacity=".7"
                stroke="#edffff"
                strokeLinejoin="round"
              />
              <path
                d="m175 111 5 39 17-23"
                fill="#a8e1d9"
                stroke="#efffff"
                strokeLinejoin="round"
              />
              <path
                d="m197 127 14 21 55-111-69 90Z"
                fill={`url(#${id}-mint)`}
                fillOpacity=".85"
                stroke="#efffff"
                strokeLinejoin="round"
              />
              <path
                d="m131 94 111-42"
                stroke="#fff"
                strokeOpacity=".6"
                strokeLinecap="round"
              />
              <path
                className="relay-wing-glint"
                d="m116 94 150-57-55 111"
                stroke="#fff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="15 310"
                opacity="0"
              />
            </g>
          </g>
          <path
            d="m79 68 2 6 7 2-6 2-3 7-2-7-6-2 6-2 2-6Z"
            fill="#ffe3a0"
            stroke="#fff1c7"
            strokeWidth=".6"
          />
          <circle
            className="relay-air-spark relay-air-spark-one"
            cx="252"
            cy="126"
            r="2.5"
            fill="#ffe9b5"
          />
          <circle
            className="relay-air-spark relay-air-spark-two"
            cx="132"
            cy="57"
            r="2"
            fill="#eaffff"
          />
          <circle
            className="relay-air-spark relay-air-spark-three"
            cx="94"
            cy="143"
            r="1.8"
            fill="#f3ffff"
          />
        </>
      )}
    </svg>
  );
}
