import type { Tool } from './core/game';
import { useId } from 'react';
export type WorkshopIconName =
  | Tool
  | 'tilt'
  | 'sound'
  | 'mute'
  | 'clear'
  | 'gravity'
  | 'shape'
  | 'random'
  | 'automatic'
  | 'slow'
  | 'surprises'
  | 'center';
const paths: Record<WorkshopIconName, string> = {
  hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-3 6-6 6h-2c-3 0-4-2-6-4l-3-4a1.5 1.5 0 0 1 2-2l3 3',
  knife: 'm16 3 5 5-11 9-4-4L16 3ZM6 13l4 4-5 5-3-3 4-6Zm5-1 5-5',
  hammer: 'm8 4 8-2 5 5-5 5-8-8Zm4 5L3 19l2 2 10-9',
  bomb: 'M19 14a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM13 7c0-3 2-3 3-4m2-1v3m2 0-2 2M8 12c-1 1-1 3 0 4',
  laser: 'm4 19 7-7m-4 9-4-4m12-7 6-6M14 3l1 4m6 5-4-1m-5 2 2-5 3 3-5 2Z',
  vortex:
    'M12 12c4 0 4-5 1-6-5-2-9 4-6 9 4 6 12 3 14-2M11 2C2 2-1 13 5 19m8 3c5 0 9-4 9-9',
  megabomb:
    'M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Zm7 1-2 3M3 19l3-2',
  storm: 'M3 8h12a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-3 3M5 16h5a3 3 0 1 1-3 3',
  crusher: 'M4 4h16v7H4V4Zm6 7v10h4V11M2 15l3-1m17 1-3-1',
  press: 'M4 4v16m16-16v16M2 4h4M2 20h4M18 4h4M18 20h4M8 9l3 3-3 3m8-6-3 3 3 3',
  tilt: 'm9 3 9 3-5 15-9-3L9 3Zm0 12 2 1M3 4 1 8m20 8 2-4',
  sound: 'M3 9h4l5-4v14l-5-4H3V9Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3V9Zm13 0 6 6m0-6-6 6',
  clear: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  gravity: 'M12 3v14m-5-5 5 5 5-5M5 21h14',
  shape: 'M12 3 22 20H2L12 3Z',
  random:
    'M3 6h3c4 0 8 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-5c1-2 2-3 4-3h3m-4-4 4 4-4 4',
  automatic:
    'M12 12c-2-3-4-5-6-5a5 5 0 0 0 0 10c3 0 4-3 6-5s4-5 6-5a5 5 0 0 1 0 10c-3 0-4-3-6-5Z',
  slow: 'M4 15c0-4 3-7 7-7s7 3 7 7H4Zm3 0v3m7-3v3m4-7c3 0 4 2 4 4h-4M9 8V5m5 3V5',
  surprises:
    'M12 3c0 5 4 9 9 9-5 0-9 4-9 9 0-5-4-9-9-9 5 0 9-4 9-9Zm7 0v4m-2-2h4',
  center:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 1v4m0 14v4M1 12h4m14 0h4M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
};
export function WorkshopIcon({
  name,
  size = 22,
}: {
  name: WorkshopIconName;
  size?: number;
}) {
  if (name === 'crusher') return <IronHammerIcon size={size} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
      {name === 'megabomb' && (
        <>
          <path
            d="M4 4l2 2m12 12 2 2M5 10l-2 1m16 3 2-1M10 4l1-2m3 18 1 2"
            strokeWidth=".8"
            opacity=".65"
          />
          <circle cx="4" cy="16" r=".65" fill="currentColor" stroke="none" />
          <circle cx="20" cy="8" r=".65" fill="currentColor" stroke="none" />
        </>
      )}
      {name === 'storm' && (
        <>
          <path d="M4 5h3m-5 9h2m14 7h3" strokeWidth=".75" opacity=".6" />
          <path
            d="m19 4 .5-1 .5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5Z"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
    </svg>
  );
}
function IronHammerIcon({ size }: { size: number }) {
  const id = `iron-${useId().replaceAll(':', '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".5" y2="1">
          <stop stopColor="#eaf4f5" />
          <stop offset=".3" stopColor="#adbec7" />
          <stop offset=".5" stopColor="#f0f6f4" />
          <stop offset="1" stopColor="#6b8698" />
        </linearGradient>
      </defs>
      <g transform="rotate(-32 12 12)">
        <path
          d="M10.7 9h3v12h-3z"
          fill="#67818d"
          stroke="#4d687a"
          strokeWidth=".8"
        />
        <path d="M10.5 15h3.4v6h-3.4z" fill="#405e72" />
        <path d="m11 17 2-.7m-2 2.7 2-.7" stroke="#a4b9be" strokeWidth=".65" />
        <path
          d="m4 3 1.6-1h13L20 3v7l-1.4 1h-13L4 10V3Z"
          fill={`url(#${id})`}
          stroke="#607c8e"
          strokeWidth=".9"
        />
        <path
          d="M6 3.5h11.5m-11 1v4.5m11-4.5v4.5"
          stroke="#f3fbf9"
          strokeWidth=".8"
        />
        <path d="M8 4.5v4m8-4v4" stroke="#6d8796" strokeWidth=".8" />
      </g>
    </svg>
  );
}
