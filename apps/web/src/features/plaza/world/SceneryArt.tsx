import { memo, useId } from 'react';
import { groundDepth, type CoreScene, type PropKind } from './scenes';
import { PropDetails } from './PropDetails';
import { BurrowBackdrop, BurrowFloor, BurrowPropArt } from './BurrowArt';
import { isBurrowProp } from './burrow-layout';
import {
  SkyBackdrop,
  SkyBalloonArt,
  SkyCharmArt,
  SkyScreenArt,
} from './SkyArt';
import { PondBackdrop, PondForeground } from './PondArt';
import { TreeArt } from './TreeArt';
import { CloudRoomPropArt, CloudRoomBackdrop } from './CloudRoomArt';
import { isCloudRoomProp } from './cloud-room-layout';
import { PondDockArt, PondBucketArt } from './PondDockArt';
import { RaftBackdrop, RaftPropArt } from './RaftArt';
import { isRaftProp } from './raft-layout';
import { isSeaProp } from './sea-life';
import { SeaLifeArt } from './SeaLifeArt';
import {
  CompanionFace,
  type CompanionExpression,
} from '../../companions/CompanionArt';

const cloudOutlines = [
  'M29 155Q4 148 12 121q4-21 30-23-1-41 36-45 31-4 46 21 29-17 46 5 12 13 8 32 28 6 19 29-6 18-35 19Z',
  'M20 165Q1 154 12 133q-13-25 12-39-1-27 29-29 10-32 38-27 26 2 31 31 21-15 37 2 28-2 32 25 19 15 4 35 9 28-22 35-29 15-54-3-21 14-46 1-28 11-53 1Z',
  'M35 166Q4 160 13 134q-8-30 24-38-1-27 25-37 24-34 52-8 27-4 38 20 39-6 40 31 21 27-1 50-7 19-36 17Z',
  'M17 152q-22-4-12-27 7-17 29-13 5-31 31-24 9-32 36-26 20 4 24 27 26-18 42 4 28-4 31 23 9 28-22 35-24 13-47 1-27 14-49 0-31 12-63 0Z',
];
export const PropArt = memo(function PropArt({
  kind,
  color,
  variant = 0,
  expression = 'idle',
  sceneHeight = 600,
  tone = 0,
}: {
  kind: PropKind;
  color: string;
  variant?: number;
  expression?: CompanionExpression;
  sceneHeight?: number;
  tone?: number;
}) {
  const id = useId().replace(/:/g, '');
  if (isSeaProp(kind))
    return <SeaLifeArt kind={kind} color={color} variant={variant} />;
  if (isRaftProp(kind)) return <RaftPropArt kind={kind} />;
  if (isCloudRoomProp(kind))
    return (
      <CloudRoomPropArt
        kind={kind}
        color={color}
        variant={variant}
        lit={tone > 0}
      />
    );
  if (kind === 'tree') return <TreeArt />;
  if (kind === 'pond-dock') return <PondDockArt height={sceneHeight} />;
  if (kind === 'pond-bucket') return <PondBucketArt />;
  if (kind === 'sky-screen') return <SkyScreenArt />;
  if (kind === 'sky-balloon') return <SkyBalloonArt color={color} />;
  if (kind === 'sky-charm')
    return <SkyCharmArt color={color} variant={variant} />;
  if (isBurrowProp(kind))
    return <BurrowPropArt kind={kind} color={color} variant={variant} />;
  return (
    <svg
      width="200"
      height="200"
      viewBox="0 0 200 200"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={`${id}-wall`} x2=".7" y2="1">
          <stop stopColor={kind === 'mill' ? '#f7ffff' : '#ffdab0'} />
          <stop
            offset="1"
            stopColor={kind === 'mill' ? '#d7eff5' : '#f6c395'}
          />
        </linearGradient>
        <linearGradient id={`${id}-mint`} x2=".6" y2="1">
          <stop stopColor="#91e7e1" />
          <stop offset="1" stopColor="#61cfdb" />
        </linearGradient>
        <radialGradient id={`${id}-sun`}>
          <stop stopColor="#fff6b5" />
          <stop offset="1" stopColor="#ffda75" />
        </radialGradient>
      </defs>
      {kind === 'house' && (
        <>
          <path
            d="M30 75h142v117H30Z"
            fill={`url(#${id}-wall)`}
            stroke="#fff0c7"
            strokeWidth="4"
          />
          <path
            d="M137 46V13h22v48"
            fill="#efba93"
            stroke="#ffe9bd"
            strokeWidth="4"
          />
          <path
            d="m12 78 88-67 88 67-9 12-79-58-79 58Z"
            fill="#ff9e89"
            stroke="#ffe8bb"
            strokeWidth="4"
          />
          <path d="m38 66 62-46 63 47" stroke="#ffd2a9" strokeWidth="2" />
          <rect
            x="83"
            y="123"
            width="42"
            height="69"
            rx="21"
            fill="#75c4e6"
            stroke="#fff0c9"
            strokeWidth="4"
          />
          <circle cx="112" cy="157" r="3" fill="#fff2ba" />
          <rect
            x="45"
            y="103"
            width="28"
            height="33"
            rx="6"
            fill="#9fdfec"
            stroke="#fff1ce"
            strokeWidth="4"
          />
          <path d="M59 105v29m-12-14h24" stroke="#fff3ce" strokeWidth="2" />
          <path d="M25 195h153" stroke="#e9d2a6" strokeWidth="6" />
        </>
      )}
      {kind === 'mill' && (
        <>
          <path
            d="M70 60h60l26 90H44Z"
            fill="#fff9e9"
            stroke="#f5e9ca"
            strokeWidth="2.2"
          />
          <path d="m70 62 12 0-13 85H45Z" fill="#e3d8b9" opacity=".28" />
          <path d="m126 62 4 0 25 85h-15Z" fill="#c4d4bd" opacity=".25" />
          <path
            d="M48 63 81 18h37l35 45Z"
            fill="#87b8a3"
            stroke="#e0ebcb"
            strokeWidth="2.5"
          />
          <path d="m81 18 6 0-22 43H51Z" fill="#abd0b5" />
          <path
            d="m116 19 22 41m-66-11h65"
            stroke="#6ea08e"
            strokeWidth="1.6"
            opacity=".5"
          />
          <path d="M45 65h110" stroke="#e4c79b" strokeWidth="5" />
          <path
            d="M35 149h131v44H35Z"
            fill="#f8eed7"
            stroke="#fff5dd"
            strokeWidth="3"
          />
          <path
            d="M35 164h131m-131 15h131m-95-30v44m62-44v44"
            stroke="#e6d7b9"
            strokeWidth="1.1"
          />
          <rect
            x="83"
            y="159"
            width="34"
            height="34"
            rx="3"
            fill="#8fc3b1"
            stroke="#f8f3d9"
            strokeWidth="3"
          />
          <path
            d="M90 164v24m10-24v24m10-24v24"
            stroke="#b9d8bd"
            strokeWidth="1.5"
          />
          <circle cx="110" cy="177" r="1.8" fill="#fae9b7" />
          <rect
            x="87"
            y="86"
            width="25"
            height="31"
            rx="3"
            fill="#a6d9df"
            stroke="#fffbec"
            strokeWidth="3"
          />
          <path d="M100 88v27m-11-13h21" stroke="#f9f5dc" strokeWidth="2" />
          <path
            d="M64 126h16v15H64zm58 0h16v15h-16Z"
            fill="#b9dbdb"
            stroke="#f8f5df"
            strokeWidth="2"
          />
          <path
            d="M23 148h154l7 7H17Z"
            fill="#dbbd8f"
            stroke="#f2dbad"
            strokeWidth="2"
          />
          <path
            d="M23 146v-14m25 14v-14m25 14v-14m26 14v-14m26 14v-14m26 14v-14m25 14v-14M22 132h155"
            stroke="#d5b68a"
            strokeWidth="2.1"
          />
          <path
            d="m37 154 14 20m111-20-14 20"
            stroke="#c7b28c"
            strokeWidth="3"
          />
          <path d="M29 196h144" stroke="#d9d6b3" strokeWidth="6" />
        </>
      )}
      {kind === 'flower' && (
        <>
          <path
            d="M99 193q-9-58 4-104m-5 60q-31-31-43-15 9 22 42 24m2-31q23-32 39-18-5 24-39 29"
            fill="#a8dba0"
            stroke="#85c28d"
            strokeWidth="4"
          />
          {variant % 2 === 0 ? (
            <>
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <path
                  key={a}
                  d="M100 71C73 65 69 37 87 28c17-9 33 6 29 23-1 8-8 16-16 20Z"
                  transform={`rotate(${a} 100 71)`}
                  fill={a % 120 === 0 ? color : '#ffc5ad'}
                  stroke="#fff2d0"
                  strokeWidth="1.8"
                />
              ))}
              <circle
                cx="100"
                cy="71"
                r="20"
                fill="#f6ce76"
                stroke="#fff0b8"
                strokeWidth="2.5"
              />
              <circle cx="94" cy="66" r="3.5" fill="#fff0bd" />
              <path
                d="m95 76 3 2m10-7 2-1"
                stroke="#e3b95c"
                strokeWidth="1.5"
              />
            </>
          ) : (
            <>
              <path
                d="M102 127Q88 55 62 49m40 58q4-74 35-76m-35 76q-9-84 4-91"
                stroke="#8ecb9a"
                strokeWidth="3.5"
              />
              <path
                d="M42 69Q35 33 61 31q26 0 25 35l-10-4-8 8-10-6-9 8Z"
                fill="#b7a7f3"
                stroke="#e8e6ff"
                strokeWidth="2"
              />
              <path
                d="M116 50q-5-32 18-34 25 1 27 33l-9-5-8 7-10-5-8 7Z"
                fill="#a7cdf9"
                stroke="#e7f3ff"
                strokeWidth="2"
              />
              <path
                d="M87 28Q83 0 104 1q22 2 23 27l-9-4-7 7-10-5-8 7Z"
                fill="#d4b4f5"
                stroke="#f6e7ff"
                strokeWidth="2"
              />
              <path
                d="M53 46q-3 7-1 12m75-29-1 9"
                stroke="#fff8ff"
                strokeWidth="2"
                opacity=".65"
              />
            </>
          )}
          <path d="M79 194h44" stroke="#bcdaa3" strokeWidth="4" />
        </>
      )}
      {kind === 'cart' && (
        <>
          <path
            d="m17 62 13 80h116l23-80Z"
            fill="#abbcf3"
            stroke="#e6edff"
            strokeWidth="4"
          />
          <path d="M26 89h130m-124 26h116" stroke="#d5dffe" strokeWidth="3" />
          <path d="m150 111 41-49" stroke="#7fcbba" strokeWidth="7" />
          {[52, 129].map((x) => (
            <g key={x}>
              <circle
                cx={x}
                cy="163"
                r="27"
                fill="#88d6d0"
                stroke="#d7f7e4"
                strokeWidth="5"
              />
              <path
                d={`M${x} 143v40m-20-20h40`}
                stroke="#e5e7b7"
                strokeWidth="3"
              />
              <circle cx={x} cy="163" r="5" fill="#f6dfad" />
            </g>
          ))}
          <path d="M14 61h157" stroke="#f9dfaa" strokeWidth="7" />
          <path
            d="m53 58 7-24 24 8 10 18m8 0 12-17 22 5 5 12"
            fill="#bad78d"
            stroke="#d8e9ae"
            strokeWidth="3"
          />
        </>
      )}
      {kind === 'fence' && (
        <>
          <path d="M12 77h176m-176 62h176" stroke="#e0bc88" strokeWidth="20" />
          {[26, 94, 161].map((x) => (
            <path
              key={x}
              d={`m${x} 192V54l12-17 13 17v138Z`}
              fill="#ebcd98"
              stroke="#e9edff"
              strokeWidth="3"
            />
          ))}
        </>
      )}
      {kind === 'can' && (
        <>
          <path
            d="M137 82q62-39 47 26-11 35-47 21"
            stroke="#8bd9c7"
            strokeWidth="12"
          />
          <path
            d="m58 116-37-39-13 7 31 72 20 10"
            fill="#87dcca"
            stroke="#c9eed0"
            strokeWidth="3"
          />
          <path
            d="m5 72 22-9 8 25-23 9Z"
            fill="#a3e5cf"
            stroke="#d8f2d4"
            strokeWidth="3"
          />
          <path
            d="M57 76q41-18 83 0v91q-42 23-83 0Z"
            fill={`url(#${id}-mint)`}
            stroke="#cef0ce"
            strokeWidth="4"
          />
          <path
            d="M82 72Q78 21 109 28q24 5 19 43"
            stroke="#b2e5c9"
            strokeWidth="8"
          />
          <ellipse
            cx="99"
            cy="76"
            rx="42"
            ry="11"
            fill="#b4ebd1"
            stroke="#e5f6d8"
            strokeWidth="3"
          />
          <path d="M70 97v54" stroke="#c2efda" strokeWidth="5" />
        </>
      )}
      {kind === 'sack' && (
        <>
          <path
            d="m67 31-5-20 23 7 17-8 13 10 21-9-6 26q-10 27 14 54 44 82-3 101-39 12-81-1-48-17-1-102 22-29 8-58Z"
            fill="#f5d99f"
            stroke="#fff0c1"
            strokeWidth="3"
          />
          <path
            d="M67 36q33 9 64 0m-5 6 12 22"
            stroke="#d8bc82"
            strokeWidth="3"
          />
          <path
            d="M99 158v-52m0 17q-24-3-19-23 23 4 19 23Zm1 23q25-4 20-24-23 4-20 24Z"
            fill="#b7cc8b"
            stroke="#cee1a3"
            strokeWidth="2"
          />
        </>
      )}
      {kind === 'stone' && (
        <>
          <path
            d="M16 147Q7 110 49 77q32-32 79-14 51 20 58 67 10 40-33 51-94 19-137-34Z"
            fill="#b0d2d4"
            stroke="#daecda"
            strokeWidth="3"
          />
          <path d="m43 111 28-24 36-6" stroke="#e8f5de" strokeWidth="4" />
        </>
      )}
      {kind === 'basket' && (
        <>
          <path
            d="M52 94Q38 15 100 14q66 1 49 80"
            stroke="#e4bd88"
            strokeWidth="10"
          />
          <path
            d="m20 90 16 92q63 20 130 0l15-92"
            fill="#e0b47b"
            stroke="#ffe2a9"
            strokeWidth="4"
          />
          <path
            d="M30 126q72 10 143 0m-138 29q66 10 132 0M60 105l6 76m37-75v81m39-82-6 77"
            stroke="#f6d49a"
            strokeWidth="3"
          />
          <path
            d="m25 85 31-15 26 14 24-18 23 15 25-9 23 14-8 32-24-11-20 13-24-12-22 12-22-12-24 12Z"
            fill="#ffb09a"
            stroke="#ffe1b5"
            strokeWidth="2"
          />
          <path
            d="M80 82Q55 59 64 43q9-15 25-5 24-12 33 7 7 18-18 38Z"
            fill="#ffb181"
          />
          <path
            d="m89 39 5-18m-1 9q22-12 22 1-12 7-22-1"
            fill="#9dd895"
            stroke="#aedfa1"
            strokeWidth="3"
          />
        </>
      )}
      {kind === 'table' && (
        <>
          <path
            d="M25 38h20l-4 157H26Zm129 0h20l1 157h-17Z"
            fill="#dfb57f"
            stroke="#f8dfb3"
            strokeWidth="3"
          />
          <path
            d="M39 126h122v13H39Z"
            fill="#e8c48f"
            stroke="#f8e2b8"
            strokeWidth="2"
          />
          <path
            d="M11 9h176l11 20-12 17H14L2 29Z"
            fill="#e9bb83"
            stroke="#ffdfaf"
            strokeWidth="3"
          />
          <path
            d="M11 9h176l11 20H2Z"
            fill="#f7d59f"
            stroke="#ffedc5"
            strokeWidth="2"
          />
          <path
            d="M7 29h187m-156-17-3 13m60-13v13m61-13 4 13"
            stroke="#e4bc86"
            strokeWidth="1.6"
          />
          <path d="M21 39h158" stroke="#f7d49d" strokeWidth="2" />
        </>
      )}
      {kind === 'mug' && (
        <>
          <path
            d="M145 67q51-10 44 43-4 37-47 30"
            stroke="#d4c8fa"
            strokeWidth="13"
          />
          <path
            d="M35 59h113v112q-54 30-113 0Z"
            fill="#c3b1f4"
            stroke="#eee2ff"
            strokeWidth="4"
          />
          <ellipse
            cx="91"
            cy="60"
            rx="56"
            ry="14"
            fill="#e8ddff"
            stroke="#f5ecff"
            strokeWidth="3"
          />
          <ellipse cx="91" cy="63" rx="43" ry="8" fill="#d8b992" />
          <path d="M51 83v61" stroke="#e2d4fb" strokeWidth="5" />
          <path d="m79 118 13-14 14 14-14 16Z" fill="#fbe9a6" />
        </>
      )}
      {kind === 'plate' && (
        <>
          <ellipse
            cx="100"
            cy="156"
            rx="91"
            ry="33"
            fill="#95cddd"
            stroke="#d7f3f2"
            strokeWidth="4"
          />
          <ellipse
            cx="100"
            cy="146"
            rx="88"
            ry="27"
            fill="#e1f5e9"
            stroke="#c4e8e4"
            strokeWidth="3"
          />
          <path
            d="M38 129Q27 73 65 70q32-7 41 40-2 30-31 35Z"
            fill="#ffc982"
            stroke="#ffe5ac"
            strokeWidth="3"
          />
          <path
            d="M50 96q15-12 35-1m-31 17q16-11 36-1"
            stroke="#f2b96d"
            strokeWidth="3"
          />
          <path
            d="M110 140q-25-35-6-54 12-11 25-4 26-11 36 10 12 32-25 49Z"
            fill="#ffa7a3"
            stroke="#ffd8b7"
            strokeWidth="3"
          />
          <path
            d="m129 85 5-22m-1 10q25-14 28-1-13 9-28 1"
            fill="#9bd79e"
            stroke="#b9e8b0"
            strokeWidth="3"
          />
        </>
      )}
      {kind === 'cloud' && (
        <>
          <defs>
            <linearGradient id={`${id}-cloud`} x1=".25" y1="0" x2=".6" y2="1">
              <stop stopColor="#fffefd" />
              <stop offset=".38" stopColor="#edf8ff" />
              <stop
                offset=".76"
                stopColor={variant === 2 ? '#c9e4ef' : '#bbd9ed'}
              />
              <stop offset="1" stopColor="#94bdd5" />
            </linearGradient>
            <radialGradient id={`${id}-cloud-light`} cx=".3" cy=".22" r=".8">
              <stop offset=".08" stopColor="#fff" />
              <stop offset=".5" stopColor="#f2fbff" stopOpacity=".92" />
              <stop offset=".82" stopColor="#d5eaf7" stopOpacity=".7" />
              <stop offset="1" stopColor="#b5d6e9" stopOpacity="0" />
            </radialGradient>
            <clipPath id={`${id}-cloud-clip`}>
              <path d={cloudOutlines[variant % 4]} />
            </clipPath>
          </defs>
          <path
            d={cloudOutlines[variant % 4]}
            fill={`url(#${id}-cloud)`}
            stroke="#f6fcff"
            strokeWidth="2"
          />
          <g clipPath={`url(#${id}-cloud-clip)`}>
            <path
              d="M0 126q20 11 41 2 18 23 48 12 25 23 53 4 32 12 62-17v70H0Z"
              fill="#9fc7de"
              opacity=".28"
            />
            {[
              [42, 109, 36, 39],
              [83, 78, 45, 44],
              [130, 101, 42, 42],
              [167, 125, 37, 32],
              [61, 139, 44, 29],
            ].map(([cx, cy, rx, ry], n) => (
              <ellipse
                key={n}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                fill={`url(#${id}-cloud-light)`}
                opacity={n === 4 ? 0.7 : 1}
              />
            ))}
            <path
              d="M15 146q18 13 40 1m16 11q15 7 29-2m32 2q23 9 43-7"
              stroke="#8db8d0"
              strokeWidth="2.2"
              opacity=".42"
            />
            <path
              d={
                variant === 1
                  ? 'M30 115q-6-17 13-27m18-19q4-24 30-25m44 30q23-11 34 9'
                  : variant === 3
                    ? 'M27 120q12-13 25-8m21-23q5-17 25-14m43 21q15-8 26 3'
                    : 'M28 123q-2-17 18-20m17-19q3-20 24-21m43 27q15-7 24 5'
              }
              stroke="#fff"
              strokeWidth="3.5"
              opacity=".9"
            />
            <path
              d="M48 147q16 7 30 3m53 3q17-2 28-9"
              stroke="#e8fbff"
              strokeWidth="1.8"
              opacity=".9"
            />
          </g>
        </>
      )}
      {kind === 'sun' && (
        <>
          <g className="core-sun-rays">
            {Array.from({ length: 12 }, (_, n) => (
              <path
                key={n}
                d="M100 8v17"
                transform={`rotate(${n * 30} 100 100)`}
                stroke="#ffe38b"
                strokeWidth="4"
              />
            ))}
          </g>
          <circle
            cx="100"
            cy="100"
            r="60"
            fill={`url(#${id}-sun)`}
            stroke="#fff0ac"
            strokeWidth="3"
          />
          <path d="M64 82q5-18 23-23" stroke="#fff8cc" strokeWidth="5" />
          <g
            className="core-sun-face"
            data-expression={expression}
            transform="translate(20 4) scale(1.6)"
          >
            <CompanionFace expression={expression} kind="lantern" />
          </g>
        </>
      )}
      {kind === 'castle' && (
        <>
          <defs>
            <linearGradient id={`${id}-sand`} x1=".15" y1="0" x2=".8" y2="1">
              <stop stopColor="#ffe4aa" />
              <stop offset=".5" stopColor="#f6d18e" />
              <stop offset="1" stopColor="#dcb17b" />
            </linearGradient>
            <linearGradient id={`${id}-sand-light`} x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#fff0c2" stopOpacity=".5" />
              <stop offset=".45" stopColor="#ffe2a4" stopOpacity="0" />
              <stop offset="1" stopColor="#bd915f" stopOpacity=".25" />
            </linearGradient>
          </defs>
          <path
            d="M8 193 15 78h13v13h13V78h13v13h13V78h13l6 115Zm108 0 6-115h13v13h13V78h13v13h13V78h13l6 115Z"
            fill={`url(#${id}-sand)`}
            stroke="#ffe5b3"
            strokeWidth="2.3"
          />
          <path
            d="M53 193 62 12h15v14h14V12h17v14h15V12h15l9 181Z"
            fill={`url(#${id}-sand)`}
            stroke="#ffebbb"
            strokeWidth="2.4"
          />
          <path
            d="M53 193 64 29h12l-5 164Zm73-164h11l10 164h-12Z"
            fill={`url(#${id}-sand-light)`}
          />
          <path d="M82 193v-49q0-23 19-23 20 0 20 23v49Z" fill="#c99f6d" />
          <path
            d="M88 193v-49q0-16 12-17-17-3-18 17v49Z"
            fill="#bc935f"
            opacity=".45"
          />
          <path
            d="M95 82V67q6-10 13 0v15Zm-61 51v-11q6-10 12 0v11Zm120 0v-11q6-10 12 0v11Z"
            fill="#cfaa75"
          />
          <path
            d="M95 82V67q2-4 5-5m-66 71v-11q2-5 6-6m114 17v-11q2-5 6-6"
            stroke="#b9905f"
            strokeWidth="1.2"
            opacity=".5"
          />
          <path
            d="M71 39q-2 23-3 39m-46 29-3 54m111-119 3 36m49 36 2 42"
            stroke="#ffe9b9"
            strokeWidth="2"
            opacity=".6"
          />
          <path
            d="m153 157 3-7 3 7 8 1-6 5 2 8-7-4-6 4 1-8-6-5Z"
            fill="#eec88c"
            stroke="#d9b078"
            strokeWidth="1"
          />
          <path
            d="M24 165q-3-14 9-16 14 0 12 15m-20-4 9 7 9-7m-9-10v15"
            fill="none"
            stroke="#d9b47d"
            strokeWidth="1.2"
          />
          {[47, 154].map((x, n) => (
            <g key={x} transform={`translate(${x} 54)`}>
              <path d="M0 31V0" stroke="#bda076" strokeWidth="2" />
              <path
                className="core-castle-flag"
                d={
                  n === 0
                    ? 'M0 0q-11-5-23 1l4 5-3 5q12-3 22-1Z'
                    : 'M0 0q11-5 23 1l-4 5 3 5q-12-3-22-1Z'
                }
                fill={n === 0 ? '#ffb2a7' : '#9dd8e9'}
                stroke={n === 0 ? '#ffe7ce' : '#dbf4ff'}
                strokeWidth="1.1"
              />
            </g>
          ))}
          {Array.from({ length: 25 }, (_, n) => (
            <circle
              key={n}
              cx={18 + ((n * 29) % 164)}
              cy={101 + ((n * 17) % 85)}
              r={n % 4 === 0 ? 0.9 : 0.55}
              fill={n % 3 === 0 ? '#fff0bf' : '#cda16b'}
              opacity=".35"
            />
          ))}
        </>
      )}

      {kind === 'boat' && (
        <>
          <path d="M99 14v141" stroke="#dfc593" strokeWidth="5" />
          <path
            d="M90 29 29 135h61Z"
            fill="#fff0bf"
            stroke="#fff8d7"
            strokeWidth="3"
          />
          <path
            d="m108 43 59 91h-59Z"
            fill="#ffb5a1"
            stroke="#ffe2bc"
            strokeWidth="3"
          />
          <path
            d="m14 153 174-7-27 41q-70 22-130-4Z"
            fill="#77c6e7"
            stroke="#c6eed3"
            strokeWidth="4"
          />
          <path d="m21 158 158-6" stroke="#ffe2ab" strokeWidth="6" />
          {[58, 100, 142].map((x) => (
            <circle key={x} cx={x} cy="168" r="4" fill="#edf1c3" />
          ))}
          <path d="m102 20 28 4-27 10Z" fill="#c9e890" />
        </>
      )}
      {kind === 'parasol' && (
        <>
          <path d="M101 57v137" stroke="#e1c593" strokeWidth="5" />
          <path
            d="M8 72Q28 16 100 12q72 4 92 60-17-9-31 0-15-9-30 0-16-9-31 0-15-9-31 0-15-9-30 0-14-9-31 0Z"
            fill="#bda4f3"
            stroke="#eee1ff"
            strokeWidth="3"
          />
          <path
            d="M100 13Q69 35 69 72q15-9 31 0V13Zm0 0q45 23 61 59 15-9 31 0-24-57-92-59Z"
            fill="#ffd5e5"
          />
          <path d="M100 7v7" stroke="#d5e5ae" strokeWidth="5" />
        </>
      )}
      {kind === 'bucket' && (
        <>
          <path
            d="M47 75Q39 12 101 12q61 0 53 65"
            stroke="#ffe0a4"
            strokeWidth="7"
          />
          <path
            d="m31 75 16 108q51 17 107 0l16-108"
            fill="#a1b5fa"
            stroke="#e3edff"
            strokeWidth="4"
          />
          <ellipse
            cx="100"
            cy="75"
            rx="69"
            ry="16"
            fill="#c5ebd0"
            stroke="#e5f5d6"
            strokeWidth="4"
          />
          <ellipse cx="100" cy="76" rx="55" ry="8" fill="#ffe0a7" />
          <path d="m82 130 19-17 19 17-19 21Z" fill="#e6edb8" />
        </>
      )}
      {kind === 'shovel' && (
        <>
          <path d="M96 55v85" stroke="#e3bf8b" strokeWidth="13" />
          <path
            d="M92 60V25q-23-1-24-13h56q-1 12-24 13v35"
            fill="#a9d59e"
            stroke="#d8edb7"
            strokeWidth="5"
          />
          <path
            d="m60 131 75-1-7 45-30 23-33-23Z"
            fill="#a8d89f"
            stroke="#dbefbd"
            strokeWidth="4"
          />
        </>
      )}
      {kind === 'shell' && (
        <>
          <path
            d="m38 158-26-63Q5 77 24 63q3-22 27-27 10-23 35-18 17-15 34-1 27-4 36 21 25 5 26 28 21 17 7 37l-32 57-17 23H59Z"
            fill={color === '#b6add9' ? '#cebef1' : '#ffc4b7'}
            stroke="#ffe8d0"
            strokeWidth="3"
          />
          {[30, 65, 100, 135, 170].map((x) => (
            <path
              key={x}
              d={`M${x} ${40 + Math.abs(x - 100) * 0.3}Q${x} 115 100 173`}
              stroke="#fff0d8"
              strokeWidth="4"
            />
          ))}
          <path
            d="M59 172h81l-7 17H66Z"
            fill="#f4d0bd"
            stroke="#ffe6c9"
            strokeWidth="2"
          />
        </>
      )}
      {kind === 'ball' && (
        <>
          <circle
            cx="100"
            cy="100"
            r="89"
            fill="#ffe6a7"
            stroke="#fff0c6"
            strokeWidth="3"
          />
          <path
            d="M100 12q-80 80 0 176-70-10-88-78Q7 40 100 12Z"
            fill="#86d8cc"
          />
          <path
            d="M100 12q80 80 0 176 70-10 88-78 5-70-88-98Z"
            fill="#ffb49e"
          />
          <circle cx="100" cy="24" r="12" fill="#fff1ca" />
        </>
      )}
      {kind === 'driftwood' && (
        <>
          <path
            d="m9 102 12-35 43-3 44-20 19 12 51 9 15 35-24 39-59-6-48 15-43-16Z"
            fill="#e1c59b"
            stroke="#f7dfb2"
            strokeWidth="3"
          />
          <path
            d="M30 93q43 4 74-19m-66 48 65-5 54-14"
            stroke="#eecfa4"
            strokeWidth="4"
          />
        </>
      )}
      <PropDetails kind={kind} variant={variant} />
    </svg>
  );
});

export function MillRotor() {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a} 160 160)`}>
          <path
            d="M156 159V15h7v144"
            fill="#c8ac80"
            stroke="#f5e5bf"
            strokeWidth="1.6"
          />
          <path
            d="M165 18q16-4 29 0l-1 101-28 4Z"
            fill="#fff9e9"
            stroke="#d8c3a0"
            strokeWidth="1.6"
          />
          {[44, 71, 98].map((y) => (
            <path
              key={y}
              d={`M165 ${y}h29`}
              stroke="#dcc8a7"
              strokeWidth="1.4"
            />
          ))}
          <path d="M179 18v102m-21 3 8 23" stroke="#dbc8a8" strokeWidth="1.4" />
        </g>
      ))}
      <circle
        cx="160"
        cy="160"
        r="16"
        fill="#f2dfb8"
        stroke="#d0b085"
        strokeWidth="2"
      />
      <circle
        cx="160"
        cy="160"
        r="8"
        fill="#bfa178"
        stroke="#fff0cd"
        strokeWidth="2"
      />
      <circle cx="158" cy="157" r="2" fill="#fff9e9" />
    </svg>
  );
}

export function WorldBackdrop({
  scene,
  height: h,
}: {
  scene: CoreScene;
  height: number;
}) {
  const id = useId().replace(/:/g, '');
  if (scene === 'burrow') return <BurrowBackdrop height={h} />;
  if (scene === 'cloud-room') return <CloudRoomBackdrop height={h} />;
  if (scene === 'sky') return <SkyBackdrop height={h} />;
  if (scene === 'pond') return <PondBackdrop height={h} />;
  if (scene === 'raft') return <RaftBackdrop height={h} />;
  const floor = h - groundDepth;
  return (
    <svg className="core-backdrop" viewBox={`0 0 1000 ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x2=".15" y2="1">
          <stop stopColor="#a7e9ff" stopOpacity=".13" />
          <stop offset=".55" stopColor="#c2faf1" stopOpacity=".035" />
          <stop offset="1" stopColor="#d4ffe5" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M0 0H1000V${h}H0Z`} fill={`url(#${id}-sky)`} />
      <path
        d={`M-70 ${h * 0.17}Q180 ${h * 0.04} 420 ${h * 0.15}T1070 ${h * 0.1}`}
        stroke="#e0fff8"
        strokeWidth="18"
        opacity=".035"
        fill="none"
      />
      {scene === 'meadow' ? (
        <>
          <path
            className="core-low-ripple"
            d={`M-80 ${floor - 42}Q125 ${floor - 102} 327 ${floor - 46}T790 ${floor - 60}T1080 ${floor - 33}V${h}H-80Z`}
            fill="#c7e5a4"
            opacity=".17"
          />
          <path
            className="core-low-ripple ripple-front"
            d={`M-70 ${floor - 14}Q185 ${floor - 63} 400 ${floor - 18}T805 ${floor - 30}T1080 ${floor - 18}V${h}H-70Z`}
            fill="#c6e3b3"
            opacity=".23"
          />
          <path
            d={`M63 ${floor - 12}q71-9 135-1m552-18q64-9 129-3`}
            stroke="#e5f2c4"
            opacity=".2"
            strokeWidth="1.5"
            fill="none"
          />
        </>
      ) : (
        <>
          <path
            className="core-low-ripple"
            d={`M-80 ${floor - 47}Q135 ${floor - 78} 353 ${floor - 40}T810 ${floor - 61}T1080 ${floor - 42}V${h}H-80Z`}
            fill="#a4d9f1"
            opacity=".18"
          />
          <path
            className="core-low-ripple ripple-front"
            d={`M-70 ${floor - 17}Q170 ${floor - 57} 390 ${floor - 23}T830 ${floor - 35}T1080 ${floor - 12}V${h}H-70Z`}
            fill="#f4d9ad"
            opacity=".22"
          />
          <path
            className="core-sea-wave"
            d={`M-30 ${floor - 21}q84-6 168 0t168 0 168 0 168 0 168 0 168 0 168 0`}
            stroke="#e7f6ff"
            strokeWidth="2"
            opacity=".26"
            fill="none"
          />
          <path
            d={`M90 ${floor - 7}q35-3 74 0m628-5q28-4 64 0`}
            stroke="#f6f0cc"
            strokeWidth="2"
            opacity=".35"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}

export function WorldForeground({
  scene,
  height: h,
}: {
  scene: CoreScene;
  height: number;
}) {
  const id = useId().replace(/:/g, ''),
    floor = h - groundDepth;
  if (scene === 'burrow') return <BurrowFloor height={h} />;
  if (scene === 'sky') return null;
  if (scene === 'cloud-room') return null;
  if (scene === 'raft') return null;
  if (scene === 'pond') return <PondForeground height={h} />;
  return (
    <svg
      className="core-foreground"
      viewBox={`0 0 1000 ${h}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-ground`} x2="0" y2="1">
          <stop
            stopColor={scene === 'meadow' ? '#d2e8ae' : '#f1d397'}
            stopOpacity={scene === 'meadow' ? '.4' : '.65'}
          />
          <stop
            offset="1"
            stopColor={scene === 'meadow' ? '#b1d9a2' : '#e9c58b'}
            stopOpacity={scene === 'meadow' ? '.36' : '.5'}
          />
        </linearGradient>
      </defs>
      <path d={`M0 ${floor}H1000V${h}H0Z`} fill={`url(#${id}-ground)`} />
      <path
        d={`M0 ${floor + 0.5}H1000`}
        stroke={scene === 'meadow' ? '#e9f3bd' : '#ffecbe'}
        strokeWidth="1"
        opacity=".65"
      />
      {Array.from({ length: 32 }, (_, n) => (
        <path
          key={n}
          d={`M${14 + n * 31} ${floor + 5}h${n % 3 ? 2 : 4}`}
          stroke={
            scene === 'meadow'
              ? n % 4 === 0
                ? '#e5edaf'
                : '#f7f6c7'
              : n % 4 === 0
                ? '#dcb984'
                : '#fff0ce'
          }
          strokeWidth="1"
          opacity=".55"
        />
      ))}
      {scene === 'meadow'
        ? [239, 676, 947].map((x, n) => (
            <path
              key={x}
              className="core-grass-tuft"
              d={`M${x} ${floor + 1}q-3-7-2-11m3 11q0-7 3-9`}
              stroke={n % 2 ? '#cce7a1' : '#b3d39c'}
              strokeWidth="1.5"
              fill="none"
            />
          ))
        : [72, 287, 775, 939].map((x, n) => (
            <g key={x} fill={n % 2 ? '#d9dab0' : '#f7edc5'} opacity=".65">
              <ellipse cx={x} cy={floor + 8} rx="2.5" ry=".8" />
              <circle cx={x + 6} cy={floor + 4} r=".8" />
            </g>
          ))}
    </svg>
  );
}
