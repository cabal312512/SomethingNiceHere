import type { HabitatObject } from '@snh/contracts/companions';
export function HabitatArt({
  object,
  palette,
}: {
  object: Pick<HabitatObject, 'kind' | 'source' | 'part'>;
  palette?: readonly string[];
}) {
  const { kind, source, part } = object;
  if (kind === 'piece') {
    if (source === 'machine')
      return (
        <svg viewBox="0 0 60 50" fill="none" aria-hidden="true">
          {part < 2 ? (
            <path
              d={
                part === 0
                  ? 'M5 43Q4 9 31 5Q56 8 54 42Z'
                  : 'M6 7h48v28Q31 47 6 35Z'
              }
              fill="#bde8df88"
              stroke="#eaffec"
              strokeWidth="2"
            />
          ) : part === 4 ? (
            <>
              <circle
                cx="30"
                cy="25"
                r="20"
                fill="#cfe0b7"
                stroke="#f9f7d2"
                strokeWidth="2"
              />
              <path
                d="M17 25h26"
                stroke="#f5e8b5"
                strokeWidth="7"
                strokeLinecap="round"
              />
            </>
          ) : (
            <path
              d={part % 2 ? 'M7 8h46l-4 33H11Z' : 'M6 8h48v33H6Z'}
              fill={part % 3 ? '#aacaac' : '#dce8c3'}
              stroke="#f0ffe0"
              strokeWidth="2"
            />
          )}
          <path d="m15 13 20-2" stroke="#fff" strokeWidth="2" opacity=".45" />
        </svg>
      );
    const colors =
      palette ??
      (source === 'house'
        ? ['#f1c9a6', '#ec9f8b', '#acdce2', '#f1c9a6', '#deae93', '#ec9f8b']
        : source === 'tree'
          ? ['#8bc39a', '#abd3a2', '#8bc39a', '#c9a382', '#8bc39a']
          : ['#efbb9b', '#f5d59f', '#abd3a2', '#e5b76b']);
    return (
      <svg viewBox="0 0 60 50" aria-hidden="true">
        <path
          d={
            source === 'house' && part === 1
              ? 'M4 44 30 5l26 39Z'
              : source === 'tree' && part < 3
                ? 'M10 7h37l7 34H5Z'
                : 'M6 7h48v34H6Z'
          }
          fill={colors[part % colors.length]}
          stroke="#f6ffeb"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M13 13h28" stroke="#fff" strokeWidth="2" opacity=".35" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 110" fill="none" aria-hidden="true">
      {kind === 'house' ? (
        <>
          <path
            d="M20 44h62v56H20Z"
            fill="#f1c9a6"
            stroke="#fff0d6"
            strokeWidth="2"
          />
          <path
            d="m12 46 39-32 39 32-6 8-33-26-33 26Z"
            fill="#ec9f8b"
            stroke="#fff4df"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M68 29V13h10v25"
            fill="#deae93"
            stroke="#ffe6cb"
            strokeWidth="2"
          />
          <rect
            x="44"
            y="65"
            width="21"
            height="35"
            rx="10"
            fill="#94b9bd"
            stroke="#f6ead1"
            strokeWidth="2"
          />
          <circle cx="59" cy="83" r="1.5" fill="#fff4c4" />
          <rect
            x="26"
            y="57"
            width="14"
            height="17"
            rx="3"
            fill="#acdce2"
            stroke="#fff2d0"
            strokeWidth="2"
          />
          <path d="M33 58v15m-7-7h14" stroke="#fff2d0" />
          <path
            d="M17 100h68"
            stroke="#e8d6ab"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="m30 35 20-16 22 17" stroke="#ffdbb8" strokeWidth="1.5" />
        </>
      ) : kind === 'tree' ? (
        <>
          <path
            d="m43 63-3 40h23l-5-47Z"
            fill="#c9a382"
            stroke="#e9dcc0"
            strokeWidth="2"
          />
          <path
            d="m48 82 7-10m-6 17-3-3"
            stroke="#ad8e75"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M20 63C4 52 15 34 26 33C19 15 42 8 50 18C66 3 83 18 77 32C95 36 92 55 80 58C84 78 62 84 53 74C38 85 20 80 20 63Z"
            fill="#8bc39a"
            stroke="#e1f5c9"
            strokeWidth="2"
          />
          <path
            d="M22 46q-1-7 8-9m7-12q4-5 11-1m22 30q5-2 7-7m-43 20q6 3 11-1"
            stroke="#c4e7b7"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="67" cy="41" r="4" fill="#e7bd8e" />
          <circle cx="32" cy="59" r="3.5" fill="#e9c092" />
        </>
      ) : (
        <>
          <path
            d="M50 48v53m0-20Q30 61 25 76q5 14 25 11m0-14q21-19 23-5-3 15-23 12"
            stroke="#85b78e"
            fill="#abd3a2"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {Array.from({ length: 7 }, (_, i) => (
            <ellipse
              key={i}
              cx="50"
              cy="28"
              rx="11"
              ry="18"
              fill={i % 2 ? '#f5d59f' : '#efbb9b'}
              stroke="#fff4d0"
              strokeWidth="1.3"
              transform={`rotate(${(i * 360) / 7} 50 43)`}
            />
          ))}
          <circle
            cx="50"
            cy="43"
            r="11"
            fill="#e5b76b"
            stroke="#fff0c9"
            strokeWidth="2"
          />
          <circle cx="47" cy="40" r="2" fill="#fce6a4" />
          <path
            d="M32 102h36"
            stroke="#b9cc9d"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
export function CapsuleShell({ color = '#a6d9d5' }: { color?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient
          id={`shell-${color.slice(1)}`}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop stopColor="#f3fff5" stopOpacity=".9" />
          <stop offset=".4" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity=".7" />
        </linearGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={`url(#shell-${color.slice(1)})`}
        stroke="#f8fff0"
        strokeWidth="2"
      />
      <path d="M5 31q27 8 54 0" stroke="#fffbe6" strokeWidth="2" />
      <path
        d="M13 25q3-11 14-13"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".7"
      />
      <rect
        x="27"
        y="28"
        width="10"
        height="8"
        rx="3"
        fill="#e9fff1"
        stroke="#e6fff6"
      />
    </svg>
  );
}
