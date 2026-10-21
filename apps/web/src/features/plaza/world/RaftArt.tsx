import { useId } from 'react';
import { raftLayout, type RaftProp } from './raft-layout';

export function RaftPropArt({ kind }: { kind: RaftProp }) {
  const id = 'sea-wood-' + useId().replaceAll(':', '');
  if (kind === 'sea-sail')
    return (
      <svg
        viewBox="0 0 180 240"
        fill="none"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient id={id} x2="1" y2=".5">
            <stop stopColor="#fff9dc" />
            <stop offset=".56" stopColor="#f3e7c8" />
            <stop offset="1" stopColor="#e1cda7" />
          </linearGradient>
          <linearGradient id={`${id}-mast`} x2="1">
            <stop stopColor="#f4dcaf" />
            <stop offset=".48" stopColor="#d4ae7e" />
            <stop offset="1" stopColor="#b58b62" />
          </linearGradient>
        </defs>
        <path
          d="M45 231 43 13q0-5 4-5t4 5l2 218"
          fill={`url(#${id}-mast)`}
          stroke="#fae9c5"
          strokeWidth="1.4"
        />
        <path
          d="M53 24q56 39 111 159-56-14-109-1 12-80-2-158Z"
          fill={`url(#${id})`}
          stroke="#fff9e3"
          strokeWidth="2"
        />
        <path
          d="M57 47q42 35 77 108M58 160q37-5 80 9M60 39q3 62-1 128"
          stroke="#ccb68e"
          strokeOpacity=".5"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <path d="M59 101q29 7 52 28-20-2-49-8" fill="#9ed8cb" opacity=".8" />
        <path
          d="M69 95q3-16 17-20-3 15-17 20m0 0q-11-10-10-19 12 1 10 19"
          fill="#8ec9b4"
        />
        <path d="M43 24h14M45 183l119 1" stroke="#b89369" strokeWidth="4" />
        <path d="m47 27 5 153" stroke="#eee4c3" strokeWidth="1.3" />
        {[27, 181, 222].map((y) => (
          <g key={y} stroke="#f3e3ba" strokeWidth="2">
            <path d={`M42 ${y}h11m-11 3h11m-10 3h10`} />
          </g>
        ))}
        <path d="m51 14 28 4-15 10-13-3" fill="#9edbd0" stroke="#e1fff0" />
      </svg>
    );
  if (kind === 'sea-rail')
    return (
      <svg
        viewBox="0 0 78 75"
        fill="none"
        aria-hidden="true"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient id={id} x2="1" y2=".2">
            <stop stopColor="#f4d9b0" />
            <stop offset="1" stopColor="#cba578" />
          </linearGradient>
        </defs>
        {[12, 65].map((x) => (
          <g key={x}>
            <path
              d={`M${x - 4} 70V6q4-6 8 0v64Z`}
              fill={`url(#${id})`}
              stroke="#fff0d3"
              strokeWidth="1.5"
            />
            <ellipse cx={x} cy="6" rx="4" ry="2.5" fill="#f6e3bf" />
            <path d={`M${x - 1} 15v31`} stroke="#af8b67" strokeOpacity=".4" />
          </g>
        ))}
        <path
          d="M5 16q34-4 67 0v7q-34-3-67 0Zm2 26q31-2 64 0v6q-32-2-64 1Z"
          fill={`url(#${id})`}
          stroke="#f7e6c7"
          strokeWidth="1.3"
        />
        {[12, 65].map((x) => (
          <g key={x} stroke="#f9edcf" strokeWidth="1.4">
            <path d={`m${x - 5} 14 10 12m-10-9 10 12m-10 12 10 9m-10-5 10 9`} />
          </g>
        ))}
      </svg>
    );
  return (
    <svg
      viewBox="0 0 650 90"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#f5dfb9" />
          <stop offset=".45" stopColor="#e5c497" />
          <stop offset="1" stopColor="#c49c70" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x2="0" y2="1">
          <stop stopColor="#dfb88d" />
          <stop offset="1" stopColor="#ac805a" />
        </linearGradient>
      </defs>
      <path
        d="M26 34q-15 1-17 17t17 25h591q23-6 24-21t-22-21Z"
        fill={`url(#${id}-edge)`}
        stroke="#edd4ae"
        strokeWidth="2"
      />
      {Array.from({ length: 10 }, (_, n) => (
        <g key={n}>
          <path
            d={`M${17 + n * 62} 19q28-5 58 0l5 32q-31 9-67 0Z`}
            fill={`url(#${id})`}
            stroke="#fff0d3"
            strokeWidth="1.4"
          />
          <ellipse
            cx={42 + n * 62}
            cy="60"
            rx="29"
            ry="12"
            fill="#d3ab7e"
            stroke="#f1d6ad"
            strokeWidth="1.3"
          />
          <ellipse
            cx={42 + n * 62}
            cy="60"
            rx="19"
            ry="7"
            stroke="#b28d67"
            strokeOpacity=".6"
          />
          <path
            d={`M${28 + n * 62} 31q13-4 30-1m-27 9q11-3 25-1m-20-12 2 16`}
            stroke="#bb986f"
            strokeOpacity=".48"
            strokeWidth=".9"
          />
          <ellipse
            cx={49 + n * 62}
            cy={40 - (n % 3) * 3}
            rx="4.5"
            ry="2.2"
            stroke="#a78b69"
            strokeWidth=".65"
            opacity=".55"
          />
          <path
            d={`M${32 + n * 62} 57q10-8 20 0t-20 3q8-3 14 0m-17 8q12 3 25-1`}
            stroke="#ac865f"
            strokeWidth=".65"
            opacity=".5"
          />
          <path
            d={`M${20 + n * 62} 22q22-3 46 0`}
            stroke="#fff5db"
            strokeWidth="1.4"
          />
        </g>
      ))}
      {[102, 540].map((x) => (
        <g key={x} strokeLinecap="round">
          <path
            d={`M${x} 17q-3 17 0 52m6-52q-3 17 0 52m6-52q-3 17 0 52`}
            stroke="#b7976d"
            strokeWidth="3.5"
          />
          <path
            d={`M${x} 17q-3 17 0 52m6-52q-3 17 0 52m6-52q-3 17 0 52`}
            stroke="#f3e1b9"
            strokeWidth="1.4"
          />
          <path
            d={`m${x - 4} 21 19 12m-18-8 17 12m-16 12 15 10m-14-6 13 10`}
            stroke="#b79a71"
            strokeWidth="1.4"
          />
          <path
            d={`M${x + 6} 52c-17-12-22 4-8 6s15-6 10-10m-2 6c16-11 23 5 8 6s-15-7-10-11m0 8-7 15m8-15 8 14`}
            stroke="#efdfb7"
            strokeWidth="2.1"
          />
        </g>
      ))}
      <path d="M339 19v-7h15v7" fill="#c09c72" stroke="#f8e6c6" />
      <g transform="translate(468 33)" stroke="#b49a73" strokeWidth="1.8">
        {[0, 1, 2, 3].map((n) => (
          <ellipse key={n} rx={13 + n * 3} ry={4 + n * 1.8} />
        ))}
        <path d="M21 0q18-5 24 2" stroke="#e8d9b7" />
      </g>
      <path
        d="m64 24 2 3m-2 13 2-3m513-7 2 2m-2 12 2-2"
        stroke="#997c5e"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function RaftBackdrop({ height: h }: { height: number }) {
  const id = 'open-sea-' + useId().replaceAll(':', ''),
    p = raftLayout(h),
    depth = h - p.water;
  return (
    <svg
      className="core-backdrop raft-backdrop"
      viewBox={`0 0 1000 ${h}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x2=".15" y2="1">
          <stop stopColor="#59baf0" />
          <stop offset=".7" stopColor="#8bd8ed" />
          <stop offset="1" stopColor="#c2e9e3" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x2=".25" y2="1">
          <stop stopColor="#c2f5e9" stopOpacity=".4" />
          <stop offset=".55" stopColor="#7bd4dd" stopOpacity=".48" />
          <stop offset="1" stopColor="#55b6ca" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id={`${id}-sand`} x2=".1" y2="1">
          <stop stopColor="#f6e4bb" />
          <stop offset="1" stopColor="#dbbe96" />
        </linearGradient>
        <linearGradient id={`${id}-storm`} x2=".2" y2="1">
          <stop stopColor="#304b73" stopOpacity=".7" />
          <stop offset="1" stopColor="#3a617b" stopOpacity=".38" />
        </linearGradient>
        <linearGradient id={`${id}-kelp`} x2="1" y2=".5">
          <stop stopColor="#98dfb3" />
          <stop offset="1" stopColor="#419d9d" />
        </linearGradient>
      </defs>
      <rect width="1000" height={h} fill={`url(#${id}-sky)`} />
      <path d={`M0 ${p.water + 8}H1000V${h}H0Z`} fill={`url(#${id}-water)`} />
      {[76, 225, 405, 690, 877].map((x, n) => (
        <path
          key={x}
          d={`m${x} ${p.water + 10} -${30 + n * 5} ${depth - 20}h${42 + n * 4}l55-${depth - 20}`}
          fill="#d1fff3"
          opacity=".025"
        />
      ))}
      <path
        d={`M0 ${p.sand + 2}q80-6 165-2t170 1 180-1 160 1 185-1 140 1V${h}H0Z`}
        fill={`url(#${id}-sand)`}
        stroke="#fff0cc"
        strokeWidth="1.3"
      />
      {Array.from({ length: 75 }, (_, n) => (
        <ellipse
          key={n}
          cx={(n * 53.7) % 1000}
          cy={p.sand + 4 + ((n * 17.3) % 10)}
          rx={n % 3 === 0 ? 1.9 : 0.9}
          ry=".65"
          fill={n % 3 ? '#bda685' : '#fff4d7'}
          opacity=".6"
        />
      ))}
      <rect
        width="1000"
        height={h}
        fill={`url(#${id}-storm)`}
        style={{ opacity: 'var(--raft-darkness, 0)' }}
      />
    </svg>
  );
}
