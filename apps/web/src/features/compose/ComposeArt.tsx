import type { Kind } from '@snh/contracts';

export function ComposeArt({ kind }: { kind: Kind }) {
  return (
    <svg
      className={`compose-art art-${kind}`}
      viewBox="0 0 100 86"
      fill="none"
      aria-hidden="true"
    >
      {kind === 'borrow' ? (
        <>
          <path
            d="M27 19h46a5 5 0 0 1 5 5v11a7 7 0 0 0 0 14v11a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5V49a7 7 0 0 0 0-14V24a5 5 0 0 1 5-5Z"
            fill="#efffff55"
            stroke="#ffffffcc"
          />
          <path d="M75 24v36" stroke="#4f9ba36b" strokeDasharray="2 3" />
          <circle cx="50" cy="42" r="23" fill="#e7ffff7a" stroke="#fff" />
          <circle
            cx="50"
            cy="42"
            r="18"
            stroke="#58a2af80"
            strokeDasharray="1 5"
          />
          <path
            d="M50 31v11l8 5"
            stroke="#398699"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle
            className="compose-clock-dot"
            cx="50"
            cy="19"
            r="3"
            fill="#91e9d4"
            stroke="white"
          />
        </>
      ) : kind === 'found' ? (
        <>
          <rect
            x="21"
            y="17"
            width="56"
            height="54"
            rx="12"
            transform="rotate(-12 49 44)"
            fill="#e6fffa33"
            stroke="#ffffffa6"
          />
          <rect
            x="27"
            y="12"
            width="56"
            height="54"
            rx="12"
            transform="rotate(8 55 39)"
            fill="#efffff77"
            stroke="#fff"
          />
          <path
            className="compose-art-leaf"
            d="M40 48C31 27 53 24 69 25c-2 19-15 30-29 23Zm0 0 19-16"
            stroke="#408c96"
            strokeWidth="1.6"
            strokeLinejoin="round"
            fill="#8cdbc044"
          />
          <path
            className="compose-art-spark"
            d="M18 47c0 6 2 8 7 8-5 0-7 3-7 8 0-5-2-8-7-8 5 0 7-2 7-8Z"
            fill="#fff"
          />
          <circle cx="78" cy="72" r="2" fill="#f0fffa" />
        </>
      ) : kind === 'patch' ? (
        <>
          <path
            d="m27 19 52 13-14 38-51-14 13-37Z"
            fill="#e9fffa44"
            stroke="#ffffffb3"
          />
          <rect
            x="20"
            y="27"
            width="66"
            height="30"
            rx="12"
            transform="rotate(-24 53 42)"
            fill="#f4ffff99"
            stroke="#fff"
          />
          <rect
            x="40"
            y="28"
            width="26"
            height="28"
            rx="6"
            transform="rotate(-24 53 42)"
            fill="#9ce4d84d"
            stroke="#64aaa485"
            strokeDasharray="2 3"
          />
          <path
            className="compose-art-heart"
            d="M53 47c-3-4-10-6-8-11 2-4 6-2 7 0 3-6 10-3 8 1-1 4-5 7-7 10Z"
            stroke="#4a9391"
            strokeWidth="1.2"
          />
          <path
            d="M19 20v8m-4-4h8M80 65v6m-3-3h6"
            stroke="#fff"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="m20 32 32-21 30 21v36H20V32Z"
            fill="#ddfff244"
            stroke="#ffffffb3"
          />
          <rect
            x="29"
            y="18"
            width="45"
            height="42"
            rx="5"
            transform="rotate(5 51 39)"
            fill="#f5ffffa6"
            stroke="#fff"
          />
          <path
            d="m38 30 25 2m-26 6 24 2"
            stroke="#6fa9ab80"
            strokeLinecap="round"
          />
          <path
            d="M20 32 51 52 82 32v36H20V32Z"
            fill="#d5f9f29c"
            stroke="#f5ffff"
          />
          <path d="m20 68 23-21m39 21L60 47" stroke="#ffffffd9" />
          <circle
            className="compose-art-seal"
            cx="52"
            cy="53"
            r="7"
            fill="#b3e9d8"
            stroke="#effff6"
          />
          <path
            d="m49 53 2 2 4-4"
            stroke="#519591"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
