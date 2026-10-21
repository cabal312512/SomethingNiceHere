import { useId, type CSSProperties } from 'react';
import './companion-art.css';
import { CalculatorArt } from './CalculatorArt';
import type { CompanionExpression } from './companion-expressions';
export type { CompanionExpression } from './companion-expressions';
import {
  companionCatalog,
  sproutTints,
  type CompanionKind,
} from '@snh/contracts/companions';

export function CompanionFace({
  expression,
  kind,
}: {
  expression: CompanionExpression;
  kind: CompanionKind;
}) {
  const sleepy = expression === 'sleepy',
    happy = ['happy', 'flying', 'content', 'glowing'].includes(expression),
    wide = expression === 'surprised' || expression === 'scared',
    hurt = expression === 'hurt',
    dizzy = expression === 'dizzy',
    yawning = expression === 'yawning',
    shy = expression === 'shy',
    embarrassed = expression === 'embarrassed',
    excited = expression === 'excited',
    twinkle = expression === 'twinkle',
    disappointed = expression === 'disappointed';
  const straining = expression === 'straining';
  return (
    <g
      className={`companion-face face-${expression}`}
      fill="none"
      stroke="#36657a"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="companion-eyes">
        {expression === 'scared' && (
          <>
            <path d="m30 49 12-3m16 0 12 3" strokeWidth="1.8" />
            <path d="M77 52q-5 8 0 8t0-8Z" fill="#d4f1ec" stroke="none" />
          </>
        )}
        {expression === 'crying' ? (
          <>
            <path d="m30 52 12-3m16 0 12 3M32 59q5-6 10 0m16 0q5-6 10 0" />
            <path d="M34 63v9m32-9v9" stroke="#a5e6f4" strokeWidth="3.3" />
          </>
        ) : expression === 'unimpressed' || expression === 'serious' ? (
          <path d="M32 59h10m16 0h10" />
        ) : twinkle ? (
          <path
            d="m37 52 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm26 0 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
            fill="#fff4b6"
            strokeWidth="1.4"
          />
        ) : expression === 'wink' ? (
          <>
            <ellipse
              cx="37"
              cy="59"
              rx="3.2"
              ry="4.6"
              fill="#36657a"
              stroke="none"
            />
            <circle cx="37.8" cy="57.2" r="1.1" fill="#fff" stroke="none" />
            <path d="m68 55-9 4 9 4" />
          </>
        ) : disappointed ? (
          <>
            <path d="m30 54 12-3m16 0 12 3" strokeWidth="1.9" />
            <path d="M33 61q4 3 8 0m18 0q4 3 8 0" strokeWidth="2.6" />
          </>
        ) : straining ? (
          <>
            <path d="m30 51 12 4m16 0 12-4" strokeWidth="1.8" />
            <path d="m32 57 9 3-9 3m36-6-9 3 9 3" strokeWidth="2.5" />
            <path
              d="M78 51q-6 8-1 10 6 0 1-10Z"
              fill="#c7f2f4"
              stroke="#8cc9d4"
              strokeWidth="1"
            />
          </>
        ) : expression === 'determined' ? (
          <>
            <path d="m30 52 12 3m16 0 12-3" strokeWidth="2.2" />
            <path d="M34 60h7m18 0h7" strokeWidth="3.3" />
          </>
        ) : excited ? (
          <path d="m31 54 9 5-9 5m38-10-9 5 9 5" />
        ) : embarrassed ? (
          <>
            <path d="M31 58q6-5 12 0m14 0q6-5 12 0" strokeWidth="2.3" />
            <path d="m31 52 10 1m18-1 10-1" strokeWidth="1.5" />
            <path
              d="M78 46q-5 7 0 9 5-1 0-9Z"
              fill="#d4f4ff"
              stroke="#8ac4d7"
              strokeWidth="1"
            />
          </>
        ) : shy || yawning ? (
          <path d="M31 57q6 6 12 0m14 0q6 6 12 0" strokeWidth="2.3" />
        ) : dizzy ? (
          <path d="m34 55 6 3-6 3 6 3m20-9 6 3-6 3 6 3" />
        ) : happy ? (
          <path d="M31 59q6-9 12 0m14 0q6-9 12 0" />
        ) : sleepy ? (
          <path d="m31 59 12 1m14 0 12-1" />
        ) : hurt ? (
          <path d="m32 55 10 5-10 5m36-10-10 5 10 5" />
        ) : (
          <>
            {[37, 63].map((x) => (
              <g key={x}>
                <ellipse
                  cx={x}
                  cy="59"
                  rx={wide ? 4.1 : 3.2}
                  ry={wide ? 6 : 4.6}
                  fill="#36657a"
                  stroke="none"
                />
                <circle
                  cx={x + 0.8}
                  cy="57.2"
                  r="1.1"
                  fill="#fff"
                  stroke="none"
                />
              </g>
            ))}
          </>
        )}
      </g>
      {yawning ? (
        <ellipse
          cx="50"
          cy="73"
          rx="4.5"
          ry="5.6"
          fill="#a2bfce"
          strokeWidth="1.5"
        />
      ) : straining ? (
        <>
          <path
            d="M43 72q7-5 14 0v5q-7-3-14 0Z"
            fill="#fff8e9"
            strokeWidth="1.7"
          />
          <path d="M47 72v3m6-3v3" strokeWidth="1" />
        </>
      ) : excited || twinkle ? (
        <path
          d="M43 70q7 1 14 0q-1 12-7 11-6 0-7-11Z"
          fill="#d5939d"
          strokeWidth="1.7"
        />
      ) : expression === 'wink' ? (
        <path d="M44 71q6 9 14-1" strokeWidth="1.8" />
      ) : expression === 'crying' ? (
        <path d="M43 77q7-12 14 0Z" fill="#c88595" strokeWidth="1.6" />
      ) : disappointed ? (
        <path d="M44 75q6-6 12 0" strokeWidth="1.8" />
      ) : embarrassed ? (
        <path d="M43 73q4-3 7 0t7 0" strokeWidth="1.8" />
      ) : shy ? (
        <path d="M46 73q4 3 8 0" strokeWidth="1.7" />
      ) : wide ? (
        <ellipse cx="50" cy="72" rx="3" ry="4" fill="#729dad" stroke="none" />
      ) : happy ? (
        <path d="M44 70q6 9 12 0Z" fill="#d5939d" strokeWidth="1.8" />
      ) : hurt ? (
        <path d="m44 74 4-2 4 2 4-2" strokeWidth="1.8" />
      ) : sleepy ? (
        <path d="M47 73h6" strokeWidth="1.8" />
      ) : (
        <path
          d={kind === 'pebble' ? 'M46 72h8' : 'M45 71q5 5 10 0'}
          strokeWidth="1.8"
        />
      )}
      <ellipse
        cx="26"
        cy="69"
        rx="5"
        ry="2.7"
        fill="#f2b2af"
        stroke="none"
        opacity={shy || embarrassed ? 0.95 : kind === 'plum' ? 0.8 : 0.42}
      />
      <ellipse
        cx="74"
        cy="69"
        rx="5"
        ry="2.7"
        fill="#f2b2af"
        stroke="none"
        opacity={shy || embarrassed ? 0.95 : kind === 'plum' ? 0.8 : 0.42}
      />
    </g>
  );
}
export function CompanionArt({
  kind,
  expression = 'idle',
  className = '',
  tone,
  flying = true,
}: {
  kind: CompanionKind;
  expression?: CompanionExpression;
  className?: string;
  tone?: number;
  flying?: boolean;
}) {
  const id = useId().replaceAll(':', ''),
    c = companionCatalog[kind];
  const shape: Record<Exclude<CompanionKind, 'calculator'>, string> = {
    sprout:
      'M52 21C47 35 28 43 23 59C16 79 28 94 50 95C73 96 86 81 79 61C75 48 61 35 58 24Q56 17 52 21Z',
    pudding:
      'M31 30Q32 23 43 23H61Q70 23 72 33L84 76Q87 91 70 94H29Q14 91 18 77Z',
    ember:
      'M50 12Q54 30 68 36Q64 28 69 24Q74 45 83 58C94 81 75 95 50 95C26 95 11 82 18 63Q22 47 35 38Q31 50 37 50Q38 29 50 12Z',
    cloud:
      'M26 42C14 39 9 49 12 59C1 66 7 83 21 84C26 97 43 96 50 89C64 99 78 92 80 85C98 83 98 65 87 59C90 45 77 37 66 42C61 24 36 23 30 41Z',
    pebble:
      'M28 36Q42 23 62 29Q80 30 85 48L91 70Q93 89 73 93L30 94Q8 90 12 71L17 49Q19 41 28 36Z',
    tide: 'M28 36Q42 23 62 29Q80 30 85 48L91 70Q93 89 73 93L30 94Q8 90 12 71L17 49Q19 41 28 36Z',
    moss: 'M28 45Q21 63 24 79Q25 96 50 96Q75 96 77 80Q79 65 70 45Z',
    plum: 'M32 32Q50 19 69 33Q86 43 84 66C83 88 68 97 49 95C29 97 13 82 16 63Q17 40 32 32Z',
    comet:
      'M45 17Q50 8 55 18L66 36L86 41Q96 44 89 52L77 67L79 87Q80 98 69 93L50 85L30 93Q19 98 21 86L23 67L10 52Q3 44 15 41L35 36Z',
    lantern:
      'M24 36Q27 26 38 26H64Q76 26 78 39L85 74Q89 93 68 96H33Q12 93 16 76Z',
  };
  if (kind === 'calculator')
    return (
      <CalculatorArt
        expression={expression}
        className={className}
        flying={flying}
      />
    );
  return (
    <svg
      className={`companion-art companion-${kind} ${className}`}
      data-companion-kind={kind}
      data-expression={expression}
      viewBox="0 0 100 110"
      fill="none"
      aria-hidden="true"
      style={
        kind === 'sprout' && tone !== undefined
          ? ({
              '--sprout-main': sproutTints[tone % sproutTints.length]!.main,
              '--sprout-shade': sproutTints[tone % sproutTints.length]!.shade,
            } as CSSProperties)
          : undefined
      }
    >
      <defs>
        <radialGradient id={`${id}-body`} cx=".3" cy=".18" r=".95">
          <stop stopColor="#fffcec" />
          <stop
            className="companion-color-stop"
            offset=".32"
            stopColor={
              kind === 'sprout' ? `var(--sprout-main,${c.color})` : c.color
            }
          />
          <stop
            className="companion-color-stop"
            offset=".77"
            stopColor={
              kind === 'sprout' ? `var(--sprout-main,${c.color})` : c.color
            }
          />
          <stop
            className="companion-color-stop"
            offset="1"
            stopColor={
              kind === 'sprout' ? `var(--sprout-shade,${c.shade})` : c.shade
            }
          />
        </radialGradient>
        <linearGradient id={`${id}-leaf`} x1=".1" y1="0" x2=".9" y2="1">
          <stop stopColor="#b4ffe1" />
          <stop offset=".5" stopColor="#74dba7" />
          <stop offset="1" stopColor="#40ac9b" />
        </linearGradient>
        {kind === 'pudding' && (
          <linearGradient id={`${id}-caramel`} x1="0" y1="0" x2=".3" y2="1">
            <stop stopColor="#e9b57f" />
            <stop offset=".48" stopColor="#cc925d" />
            <stop offset="1" stopColor="#b47b4d" />
          </linearGradient>
        )}
        <radialGradient id={`${id}-light`}>
          <stop stopColor="#fffac3" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff9a4" stopOpacity="0" />
        </radialGradient>
        {kind === 'lantern' && (
          <radialGradient id={`${id}-halo`}>
            <stop stopColor="#ffe7a0" stopOpacity="0" />
            <stop offset=".43" stopColor="#fff0b8" stopOpacity=".12" />
            <stop offset=".64" stopColor="#ffdc8c" stopOpacity=".55" />
            <stop offset=".78" stopColor="#fff3b4" stopOpacity=".3" />
            <stop offset="1" stopColor="#ffdfa1" stopOpacity="0" />
          </radialGradient>
        )}
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#e0fff4" stopOpacity=".65" />
          <stop offset=".4" stopColor="#80f5dc" stopOpacity=".14" />
          <stop offset="1" stopColor="#277fab" stopOpacity=".35" />
        </linearGradient>
      </defs>
      {kind === 'lantern' && (
        <g className="companion-lantern-aura">
          <ellipse
            cx="50"
            cy="66"
            rx="70"
            ry="67"
            fill={`url(#${id}-halo)`}
            opacity=".95"
          />
          <ellipse
            cx="50"
            cy="66"
            rx="46"
            ry="43"
            fill={`url(#${id}-light)`}
            opacity=".24"
          />
          <circle cx="10" cy="65" r="1.2" fill="#fff0b9" />
          <circle cx="88" cy="37" r="1" fill="#ffe6a7" />
          <circle cx="84" cy="89" r="1.5" fill="#fff4c4" />
        </g>
      )}
      <g className="companion-body">
        {kind === 'sprout' && (
          <>
            <ellipse
              cx="50"
              cy="57"
              rx="43"
              ry="43"
              fill="#8bffe8"
              opacity=".1"
            />
            <g transform="translate(0 -5)" data-companion-solid>
              <path
                className="companion-leaf leaf-left"
                d="M52 27C36 28 21 19 23 9C38 6 51 12 52 27Z"
                fill={`url(#${id}-leaf)`}
                stroke="#d8fff0"
                strokeWidth="1.4"
              />
              <path
                className="companion-leaf leaf-right"
                d="M54 27C53 11 66 3 79 7C78 20 67 28 54 27Z"
                fill={`url(#${id}-leaf)`}
                stroke="#e1fff0"
                strokeWidth="1.4"
              />
            </g>
          </>
        )}
        <path
          className="companion-skin"
          data-companion-solid
          d={shape[kind]}
          fill={`url(#${id}-body)`}
          stroke="#f7fff2"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d={shape[kind]}
          fill="none"
          stroke="#fff"
          opacity=".32"
          strokeWidth="1.4"
          transform="translate(5 5) scale(.9)"
        />
        {kind === 'pudding' && (
          <>
            <path
              d="M32 31Q32 24 43 24H61Q70 24 70 32L72 37Q52 43 30 37Z"
              fill={`url(#${id}-caramel)`}
              stroke="#f9d59b"
              strokeWidth="1.3"
            />
            <ellipse
              cx="51"
              cy="28"
              rx="15"
              ry="2.4"
              fill="#fbecc0"
              opacity=".5"
            />
            <path
              d="M27 78q4 10 13 9"
              stroke="#fff8ce"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        )}
        {kind === 'ember' && (
          <>
            <path
              className="companion-flame"
              d="M33 84Q24 68 38 55Q40 67 46 62Q46 49 53 42Q53 60 62 63Q70 72 65 86Z"
              fill="#ffe4a1"
              opacity=".42"
            />
            <path
              d="m49 26 2 7"
              stroke="#fff4b9"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        )}
        {kind === 'cloud' && (
          <>
            <path
              d="M23 46q1-7 9-6m9-7q11-7 20 4m-44 36q0 7 9 6"
              stroke="#fff"
              strokeWidth="3"
              opacity=".8"
              strokeLinecap="round"
            />
            <path
              d="m22 90 3 5m47-5-3 5"
              stroke="#8eb8db"
              strokeWidth="2"
              opacity=".5"
            />
          </>
        )}
        {(kind === 'pebble' || kind === 'tide') && (
          <>
            <path
              d={
                kind === 'pebble'
                  ? 'M34 35Q21 22 31 18Q45 20 47 30'
                  : 'M57 31Q67 17 77 22Q80 31 66 36'
              }
              fill={c.shade}
              stroke="#edf7ff"
              strokeWidth="1.3"
            />
            <path
              d="m24 75 5 1m44 7-4 2m-35-41-3 1"
              stroke="#f7ffff"
              strokeWidth="2"
              opacity=".5"
              strokeLinecap="round"
            />
            <path
              d="M25 84q23 9 48 0"
              stroke={c.shade}
              opacity=".16"
              strokeWidth="2"
            />
            {kind === 'pebble' ? (
              <path
                d="m28 48 5-3m37 0 5 3"
                stroke="#61749c"
                strokeWidth="2"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="m24 43 3-2m49 4 3 2"
                stroke="#66a7a8"
                strokeWidth="2"
                strokeLinecap="round"
              />
            )}
          </>
        )}
        {kind === 'moss' && (
          <>
            <path
              className="companion-cap"
              data-companion-solid
              d="M11 46Q15 12 49 13Q83 14 91 46Q90 53 76 51Q65 56 52 51Q36 56 24 51Q10 54 11 46Z"
              fill="#91bd78"
              stroke="#f1f6d7"
              strokeWidth="2"
            />
            <path
              d="M20 41Q25 23 44 22"
              stroke="#e6edb2"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {[
              [30, 34, 5],
              [60, 29, 6],
              [77, 43, 3],
            ].map(([x, y, r]) => (
              <ellipse
                key={x}
                cx={x}
                cy={y}
                rx={r}
                ry={r! * 0.7}
                fill="#eaf1c6"
                opacity=".7"
              />
            ))}
          </>
        )}
        {kind === 'plum' && (
          <>
            <path
              className="companion-bow"
              data-companion-solid
              d="M48 31Q28 29 29 14Q49 12 51 29Q52 11 72 14Q70 30 51 32Z"
              fill={`url(#${id}-leaf)`}
              stroke="#e5ffe6"
              strokeWidth="1.4"
            />
            <path
              d="m24 46 3-2m48 38 2-3m-37 9 4 1"
              stroke="#fff1e7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M29 40q4-4 10-3"
              stroke="#fff"
              opacity=".55"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        )}
        {kind === 'comet' && (
          <>
            <path
              d="m48 24 2-6 3 7m-27 25-9-2m57 0 9-1"
              stroke="#eae1ff"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="m45 83 5-4 6 4"
              stroke="#897ac2"
              opacity=".4"
              strokeWidth="1.5"
            />
            <path
              className="companion-star-charm"
              d="m72 27 2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
              fill="#fff7bd"
            />
          </>
        )}
        {kind === 'lantern' && (
          <>
            <ellipse
              className="companion-lamp-light"
              cx="51"
              cy="70"
              rx="31"
              ry="28"
              fill={`url(#${id}-light)`}
            />
            <path
              d="M39 26Q37 11 51 11Q66 12 64 26"
              stroke="#f9e2ad"
              strokeWidth="3.5"
            />
            <path
              d="M35 29h32m-38 60h43"
              stroke="#b17d70"
              strokeWidth="2.5"
              opacity=".5"
              strokeLinecap="round"
            />
            <path
              d="M24 41q-5 20-2 34m56-34q6 20 1 34"
              stroke="#fff4c8"
              strokeWidth="2"
              opacity=".5"
            />
            <path d="m48 82 3-5 3 5-3 5Z" fill="#fff2af" />
          </>
        )}
        {kind === 'sprout' && (
          <>
            <path
              d="M30 55Q33 44 43 38"
              stroke="#e6ffff"
              opacity=".7"
              strokeWidth="2.7"
              strokeLinecap="round"
            />
            <path
              d="M36 85q16 7 29-1"
              stroke="#9bffe1"
              strokeWidth="2"
              opacity=".5"
              strokeLinecap="round"
            />
            <path
              d="M54 23q-2-8 2-12m-4 8L32 8m23 9L71 6"
              stroke="#318e8f"
              strokeWidth="1.05"
              strokeLinecap="round"
            />
            <path
              d="M27 77Q51 91 76 73Q71 95 50 95Q31 93 27 77Z"
              fill={`url(#${id}-water)`}
            />
            <path
              d="M27 66q-1 5 0 8"
              stroke="#ecfff7"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity=".55"
            />
            <circle
              cx="67"
              cy="80"
              r="2.2"
              stroke="#caffed"
              strokeWidth=".8"
              opacity=".7"
            />
            <circle cx="72" cy="74" r="1" fill="#e2ffef" opacity=".65" />
            <path
              d="m73 43 2-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
              fill="#ecfff6"
              opacity=".85"
            />
          </>
        )}
        <CompanionFace expression={expression} kind={kind} />
      </g>
      {expression === 'sleepy' && (
        <g
          className="companion-sleep-sign"
          stroke="#f2fcff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M75 34h6l-6 7h6" />
          <path d="M86 22h7l-7 8h7" />
          <path d="M97 8h9l-9 10h9" />
        </g>
      )}
    </svg>
  );
}
