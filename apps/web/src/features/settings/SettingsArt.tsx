import { useId } from 'react';

export function SettingsGear() {
  const id = 'gear-' + useId().replaceAll(':', '');
  return (
    <svg
      className="settings-gear-art"
      viewBox="0 0 120 140"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={id}
          x1="30"
          y1="22"
          x2="86"
          y2="105"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#f3fff9" />
          <stop offset=".47" stopColor="#b4eddf" />
          <stop offset="1" stopColor="#72bccc" />
        </linearGradient>
        <radialGradient id={`${id}-core`}>
          <stop stopColor="#ecfff4" stopOpacity=".8" />
          <stop offset="1" stopColor="#7dbcc7" stopOpacity=".2" />
        </radialGradient>
      </defs>
      <ellipse
        cx="60"
        cy="69"
        rx="49"
        ry="50"
        stroke="#eafff4"
        strokeOpacity=".45"
        strokeDasharray="1 5"
      />
      <path
        d="M16 83c-4-33 17-55 47-55M101 56c14 28-3 58-30 63"
        stroke="#effff4"
        strokeOpacity=".64"
        strokeLinecap="round"
      />
      <g className="settings-main-gear">
        <path
          d="m53 29 14 0 3 10 7 3 10-4 10 10-4 10 3 7 10 3v14l-10 3-3 7 4 10-10 10-10-4-7 3-3 10H53l-3-10-7-3-10 4-10-10 4-10-3-7-10-3V68l10-3 3-7-4-10 10-10 10 4 7-3 3-10Z"
          transform="translate(0 -6)"
          fill={`url(#${id})`}
          stroke="#f3fff6"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle
          cx="60"
          cy="69"
          r="22"
          fill={`url(#${id}-core)`}
          stroke="#f4fff6"
          strokeWidth="2"
        />
        <circle cx="60" cy="69" r="15" stroke="#6baeb7" strokeOpacity=".5" />
        <path
          d="M34 56c5-11 13-16 23-17"
          stroke="#fff"
          strokeOpacity=".8"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          cx="60"
          cy="69"
          r="5"
          fill="#e5fff1"
          fillOpacity=".8"
          stroke="#c4f0dc"
        />
      </g>
      <g
        className="settings-small-gear"
        transform="translate(88 110)"
        stroke="#e8fff6"
        strokeWidth="1.4"
      >
        <circle r="9" fill="#c6c6ef" fillOpacity=".65" />
        <circle r="3" />
        <path d="M0-12v3m0 18v3M-12 0h3m18 0h3m-19-8 2 2m12 12 2 2m0-16-2 2M-7 7l-2 2" />
      </g>
      <circle
        className="settings-mote mote-a"
        cx="25"
        cy="113"
        r="3"
        fill="#ffe5a6"
      />
      <circle
        className="settings-mote mote-b"
        cx="92"
        cy="23"
        r="2"
        fill="#ecfff5"
      />
      <path
        className="settings-mote mote-c"
        d="m28 25 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z"
        fill="#e5e0ff"
        fillOpacity=".85"
      />
    </svg>
  );
}

export function ContactIcon({ name }: { name: 'x' | 'github' | 'mail' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      aria-hidden="true"
    >
      {name === 'x' ? (
        <path
          d="M4 3h4.5L20 21h-4.5L4 3Zm.5 18L19.5 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ) : name === 'github' ? (
        <path
          fill="currentColor"
          d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a4 4 0 0 1 1-2.8c-.1-.3-.4-1.3.1-2.7 0 0 .9-.3 2.8 1a9.7 9.7 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a4 4 0 0 1 1 2.8c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"
        />
      ) : (
        <>
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="m4 7 8 6 8-6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
