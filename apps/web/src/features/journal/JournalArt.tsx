import { useId } from 'react';
import type { JournalData } from '@snh/contracts/journal';
import { moodColors } from '@snh/contracts/journal';
export function MoodFace({
  mood,
  large = false,
}: {
  mood: JournalData['mood'];
  large?: boolean;
}) {
  const id = useId().replaceAll(':', '');
  return (
    <svg
      className={`j-mood-face ${large ? 'is-large' : ''}`}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id} cx=".32" cy=".24" r=".9">
          <stop stopColor="#fffef2" />
          <stop offset=".48" stopColor={moodColors[mood]} stopOpacity=".92" />
          <stop offset="1" stopColor={moodColors[mood]} />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="89" rx="25" ry="3.5" fill="#397e8720" />
      <g className="j-face-body">
        <circle
          cx="50"
          cy="48"
          r="36"
          fill={`url(#${id})`}
          stroke="#faffed"
          strokeWidth="1.8"
        />
        <path
          d="M25 36c2-9 9-15 17-17"
          stroke="#fff"
          opacity=".75"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <g
          className="j-face-features"
          stroke="#366a75"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {mood === 'bright' ? (
            <>
              <path d="m31 42 5-4 5 4m18 0 5-4 5 4" />
              <path d="M37 53q13 18 26 0Z" fill="#bd795e" />
              <path d="M42 56h16" stroke="#fff6dd" />
            </>
          ) : mood === 'calm' ? (
            <>
              <path d="M31 42q5 6 10 0m18 0q5 6 10 0M41 56q9 7 18 0" />
            </>
          ) : mood === 'tired' ? (
            <>
              <path d="m31 43 11 2m17 0 10-2M44 57q6-3 12 0" />
              <path d="m65 26 5-2-3 6 5-2" strokeWidth="1.5" />
            </>
          ) : mood === 'low' ? (
            <>
              <path d="m31 39 10 4m18 0 10-4M40 59q10-9 20 0" />
              <circle cx="36" cy="47" r="1" />
              <circle cx="64" cy="47" r="1" />
            </>
          ) : mood === 'tense' ? (
            <>
              <path d="m31 38 10 5m18 0 10-5M39 58l6-3 5 3 5-3 6 3" />
              <path d="m71 24 4-4m1 8 5-1" strokeWidth="1.5" />
            </>
          ) : (
            <>
              <path d="M36 42v3m28-3v3M42 57h16" />
            </>
          )}
        </g>
        <ellipse cx="29" cy="52" rx="5" ry="2.5" fill="#ed968b" opacity=".35" />
        <ellipse cx="71" cy="52" rx="5" ry="2.5" fill="#ed968b" opacity=".35" />
      </g>
    </svg>
  );
}
const paths: Record<string, string> = {
  rubber:
    'm4 13 8-9q2-2 4 0l5 5q2 2 0 4l-7 8H9l-5-4q-2-2 0-4Zm2-2 10 9M4 22h17',
  pencil: 'm4 17 12-14 5 4L9 21l-6 1 1-5Zm10-12 5 4M4 17l5 4m-2-4 9-10',
  marker: 'm5 15 7-12 9 5-7 12-9-5Zm0 0-2 6 5-3m3-12 8 5',
  eraser: 'm3 14 10-11 9 8-10 11H9l-6-8Zm5-5 9 8M12 22h10',
  line: 'M3 21 21 3M3 17v4h4M17 3h4v4',
  rect: 'M4 4h16v16H4V4Z',
  ellipse: 'M21 12a9 7 0 1 1-18 0 9 7 0 0 1 18 0Z',
  blocks:
    'M3 12h9v9H3v-9Zm11-1 4-8 5 8h-9ZM3 5a4 4 0 1 0 8 0 4 4 0 0 0-8 0Zm12 10h7v7h-7v-7Z',
  rotate: 'M4 8V3m0 5h5m-5 0a9 9 0 1 1-1 9',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  cloud: 'M6 18h13a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0-2 10Z',
  rain: 'M5 14h14a4 4 0 0 0-1-8 5 5 0 0 0-9 0 4 4 0 0 0-4 8ZM7 18l-1 3m7-3-1 3m7-3-1 3',
  wind: 'M2 7h13c6 0 4-7 0-4M2 12h17c5 0 3 6 0 4M2 17h8c5 0 3 6 0 4',
  storm: 'M5 14a4 4 0 0 1 2-8c3-7 13-3 12 2a3 3 0 0 1 0 6M13 11l-4 6h5l-3 6',
  rainbow:
    'M2 20v-4a10 10 0 0 1 20 0v4M6 20v-4a6 6 0 0 1 12 0v4M10 20v-4a2 2 0 0 1 4 0v4',
  rest: 'M3 9h18v9H3V9Zm2 0V5h6v4m2 0V5h6v4M3 18v3m18-3v3',
  food: 'M4 2v8m3-8v8m3-8v8M4 7h6m-3 3v12M18 2c-5 5-5 10 0 10V2Zm0 10v10',
  walk: 'M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 8 4-5 4 1 4 5M11 10l-1 7-5 5m6-7 5 7',
  work: 'M3 7h18v13H3V7Zm5 0V3h8v4M3 12q9 4 18 0M10 12v3h4v-3',
  friends:
    'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 21v-3c0-6 12-6 12 0v3m1-7c4 0 7 1 7 5v2',
  music:
    'M9 17V5l12-3v12M9 7l12-3M3 17a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm12-3a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
  game: 'M7 7h10c5 0 7 13 3 13-2 0-4-4-5-4H9c-1 0-3 4-5 4C0 20 2 7 7 7Zm-2 5h6m-3-3v6m8-4v.1m3 3v.1',
  outside: 'M12 2v20M7 3H3v18h4m5-18 9 2v14l-9 3m4-10h.1',
  star: 'm12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1 3-6Z',
  heart: 'M12 21 3 12C-3 5 6-1 12 6c6-7 15-1 9 6l-9 9Z',
  flower:
    'M12 8C3-5-3 8 8 12-5 21 8 27 12 16c9 13 15 0 4-4 13-9 0-15-4-4Zm0 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  leaf: 'M4 20C-3 6 12 2 22 2c0 12-7 23-18 18ZM4 20 17 7',
  moon: 'M18 3a10 10 0 1 0 3 15C10 22 5 7 18 3Z',
  cat: 'M4 10V2l7 5h3l6-5v8c8 15-25 15-16 0Zm3 4h.1m10 0h.1m-7 3 2 1 2-1M1 15l4 1m14 0 4-1',
  spark: 'M12 1c1 8 3 10 11 11-8 1-10 3-11 11-1-8-3-10-11-11 8-1 10-3 11-11Z',
  ticket: 'M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6V5Zm13 0v3m0 3v2m0 3v3',
  pen: 'm4 17 12-14 5 4L9 21l-6 1 1-5Zm10-12 5 4M4 17l5 4',
  move: 'M12 2v20M2 12h20m-14-6 4-4 4 4m-8 12 4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4',
  undo: 'M8 3 2 9l6 6M2 9h12a7 7 0 0 1 0 14',
  trash: 'M3 6h18M9 6V2h6v4M5 6l1 16h12l1-16m-9 4v8m4-8v8',
  lock: 'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4V10Zm8 5v3',
};
export function JournalGlyph({
  name,
  size = 24,
}: {
  name: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? paths.spark} />
    </svg>
  );
}
export function Stamp({
  kind,
}: {
  kind: JournalData['stamps'][number]['kind'];
}) {
  return <JournalGlyph name={kind} size={40} />;
}
