import { useId } from 'react';

/** A single scene keeps the shrinking notes and their final fold on one wind path. */
export function RelayEntryArt() {
  const id = useId().replaceAll(':', '');
  return (
    <svg
      className="relay-entry-art"
      viewBox="0 0 570 118"
      preserveAspectRatio="xMinYMid meet"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${id}-paper`}
          x1="0"
          y1="0"
          x2="56"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fcfff0" stopOpacity=".83" />
          <stop offset="1" stopColor="#b5ebd7" stopOpacity=".59" />
        </linearGradient>
        <linearGradient
          id={`${id}-wing`}
          x1="115"
          y1="45"
          x2="253"
          y2="145"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#f8ffff" stopOpacity=".92" />
          <stop offset="1" stopColor="#b0eee2" stopOpacity=".47" />
        </linearGradient>
        <linearGradient
          id={`${id}-fold`}
          x1="195"
          y1="90"
          x2="250"
          y2="144"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#d8ffc9" />
          <stop offset="1" stopColor="#65c9b3" />
        </linearGradient>
        <g id={`${id}-note`}>
          <path
            d="M4 1h43l9 10v48a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z"
            fill={`url(#${id}-paper)`}
            stroke="#f3ffff"
            strokeWidth="1.2"
          />
          <path
            d="M47 1v8a2 2 0 0 0 2 2h7"
            fill="#fff0be"
            fillOpacity=".8"
            stroke="#fff8dc"
            strokeWidth=".8"
          />
          <path
            d="M10 23h30m-30 9h25m-25 9h17"
            stroke="#72a99c"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity=".7"
          />
          <path
            d="M10 1h18"
            stroke="#efdda8"
            strokeWidth="4"
            strokeLinecap="round"
            opacity=".85"
          />
          <circle
            cx="42"
            cy="51"
            r="2.5"
            fill="#add8e4"
            stroke="#e8ffff"
            strokeWidth=".8"
          />
        </g>
      </defs>
      <path
        className="relay-notes-wind"
        d="M92 79c47 38 124 38 163-1 42-39 97-44 150-22"
        stroke="#eaffff"
        strokeOpacity=".65"
        strokeDasharray="2.5 6"
        strokeLinecap="round"
      />
      <g transform="translate(18 1) scale(1.25)">
        <g className="relay-wind-note note-anchor">
          <path
            d="M4 4h44l9 10v47a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"
            fill="#4b9d8d"
            opacity=".08"
          />
          <use href={`#${id}-note`} />
          <path
            className="relay-anchor-corner"
            d="M47 1v8a2 2 0 0 0 2 2h7l-9-10Z"
            fill="#fff1c8"
            stroke="#fffbdf"
            strokeWidth=".8"
          />
          <path
            d="M36 13V5a3 3 0 0 1 6 0v10a2 2 0 0 1-4 0V7"
            stroke="#d5e8df"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M36 13V5a3 3 0 0 1 6 0v10a2 2 0 0 1-4 0V7"
            stroke="#80b8ae"
            strokeWidth=".8"
            strokeLinecap="round"
          />
          <path
            d="m9 51 3 3 5-6"
            stroke="#93baa1"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 53h12"
            stroke="#91b9aa"
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity=".6"
          />
          <path
            d="M2.5 8v47"
            stroke="#fff"
            strokeOpacity=".45"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g transform="translate(63 15)">
        <g className="relay-wind-note note-origin">
          <use href={`#${id}-note`} />
        </g>
      </g>
      <g transform="translate(130 35) rotate(12 20 25) scale(.74)">
        <g className="relay-wind-note note-drifting">
          <use href={`#${id}-note`} />
        </g>
      </g>
      <g transform="translate(205 55) rotate(25 14 17) scale(.5)">
        <g className="relay-wind-note note-tumbling">
          <use href={`#${id}-note`} />
        </g>
      </g>
      <g transform="translate(261 57) rotate(42 10 12) scale(.33)">
        <g className="relay-wind-note note-folding">
          <use href={`#${id}-note`} />
          <path
            d="m3 5 48 48-31-6L3 5Z"
            fill="#d3f7e7"
            stroke="#f3ffff"
            strokeWidth="1.5"
          />
        </g>
      </g>
      <g transform="translate(304 48) rotate(23) scale(.24)">
        <g className="relay-wind-note note-last-fold">
          <path
            d="m0 3 56-3-15 53-12-29L0 3Z"
            fill="#d5f7e6"
            stroke="#f3ffff"
            strokeWidth="3"
          />
          <path
            d="m29 24 27-24-15 53-12-29Z"
            fill="#97d5c7"
            stroke="#f3ffff"
            strokeWidth="2"
          />
        </g>
      </g>
      <ellipse
        className="relay-entry-plane-shadow"
        cx="491"
        cy="111"
        rx="38"
        ry="3"
        fill="#428f9b"
        opacity=".09"
      />
      <g
        className="relay-entry-plane-placement"
        transform="translate(275 -7) scale(1.08)"
      >
        <g className="relay-entry-plane-float">
          <g className="relay-folded-plane">
            <path
              d="m115 94 151-57-55 111-36-37-60-17Z"
              fill={`url(#${id}-wing)`}
              stroke="#f6ffff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="m175 111 91-74-69 90-22-16Z"
              fill="#8dcfd4"
              fillOpacity=".75"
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
              fill={`url(#${id}-fold)`}
              fillOpacity=".85"
              stroke="#efffff"
              strokeLinejoin="round"
            />
            <path
              className="relay-entry-wing-light"
              d="m116 94 150-57-55 111"
              stroke="#fff"
              strokeWidth="2"
              strokeDasharray="16 310"
              opacity="0"
            />
          </g>
        </g>
      </g>
      <path
        className="relay-entry-dust dust-one"
        d="m121 22 1.5 4.5L127 28l-4.5 1.5L121 34l-1.5-4.5L115 28l4.5-1.5L121 22Z"
        fill="#fff0b6"
      />
      <circle
        className="relay-entry-dust dust-two"
        cx="241"
        cy="27"
        r="2"
        fill="#eaffff"
      />
      <circle
        className="relay-entry-dust dust-three"
        cx="371"
        cy="87"
        r="2.3"
        fill="#ffe3a9"
      />
    </svg>
  );
}
