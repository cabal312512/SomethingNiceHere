import type { JournalData } from '@snh/contracts/journal';
export function StickerArt({
  kind,
}: {
  kind: JournalData['stamps'][number]['kind'];
}) {
  return (
    <svg
      className="j-sticker-art"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <g strokeLinecap="round" strokeLinejoin="round">
        {kind === 'star' ? (
          <>
            <path
              d="m32 5 8 16 18 3-13 13 3 20-16-9-17 9 4-20L5 24l19-3 8-16Z"
              fill="#f4cf72"
              stroke="#fffdf0"
              strokeWidth="4"
            />
            <path d="m15 26 11-2 6-12" stroke="#fff3b9" strokeWidth="2" />
            <path
              d="M25 31v3m14-3v3m-13 5q6 5 12 0"
              stroke="#977947"
              strokeWidth="2"
            />
            <path d="m43 45 2 7" stroke="#dfb24d" strokeWidth="2" />
          </>
        ) : kind === 'heart' ? (
          <>
            <path
              d="M32 55 10 34C-4 18 18 4 32 19 46 4 68 18 54 34L32 55Z"
              fill="#eea4a5"
              stroke="#fff9ef"
              strokeWidth="4"
            />
            <path d="M12 24c0-7 8-10 13-6" stroke="#ffe4d8" strokeWidth="3" />
            <path d="m20 44 24-18" stroke="#e08590" strokeWidth="2" />
            <path
              d="m26 36 10-8 7 9-10 8-7-9Z"
              fill="#ffddae"
              stroke="#fff2d9"
            />
            <path d="m32 36 4-3m-2 6 4-3" stroke="#d0a67d" />
          </>
        ) : kind === 'flower' ? (
          <>
            <path
              d="M30 56q3-13 1-24m1 18q14-12 20-6-5 12-20 6"
              stroke="#83b296"
              strokeWidth="4"
            />
            <g fill="#d0b7e2" stroke="#fff9f2" strokeWidth="2.5">
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <ellipse
                  key={a}
                  cx="32"
                  cy="16"
                  rx="9"
                  ry="11"
                  transform={`rotate(${a} 32 29)`}
                />
              ))}
            </g>
            <circle
              cx="32"
              cy="29"
              r="10"
              fill="#f5d67d"
              stroke="#fff8dc"
              strokeWidth="2"
            />
            <path
              d="M28 27v1m8-1v1m-7 5q3 3 6 0"
              stroke="#a18a5d"
              strokeWidth="1.5"
            />
          </>
        ) : kind === 'leaf' ? (
          <>
            <path
              d="M10 51C-1 17 34 7 56 8c1 28-14 55-46 43Z"
              fill="#9dceb2"
              stroke="#fffdef"
              strokeWidth="4"
            />
            <path
              d="M9 56 44 20m-26 25 18-1M27 35l-2-11m10 3 8 1"
              stroke="#5f9d89"
              strokeWidth="2"
            />
            <path d="M16 32c1-8 8-13 15-15" stroke="#d4edc9" strokeWidth="3" />
            <path
              d="M44 35c-7 9-5 14 0 14s7-5 0-14Z"
              fill="#d5f4ed"
              stroke="#fff"
              strokeWidth="1.2"
            />
          </>
        ) : kind === 'moon' ? (
          <>
            <path
              d="M44 7C18-1 0 31 18 49c12 13 31 9 39-2C28 56 16 21 44 7Z"
              fill="#e8d28f"
              stroke="#fffdef"
              strokeWidth="4"
            />
            <path d="M15 28q-4 13 5 22" stroke="#f9e9b5" strokeWidth="2" />
            <path
              d="M22 33q3 4 7 0m-6 8q5 2 8-1"
              stroke="#9a8e64"
              strokeWidth="1.5"
            />
            <path
              d="m48 18 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z"
              fill="#d2c1e7"
              stroke="#fff8ed"
              strokeWidth="2"
            />
            <circle cx="58" cy="10" r="2" fill="#fff2b5" />
          </>
        ) : kind === 'cat' ? (
          <>
            <path
              d="M12 29 11 8l17 12h8L53 8l-1 21c13 31-53 31-40 0Z"
              fill="#e9bd89"
              stroke="#fff8ef"
              strokeWidth="4"
            />
            <path d="m16 24-1-9 9 8m16 0 9-8-1 10" fill="#edb3ab" />
            <path
              d="M23 34v2m18-2v2m-12 5 3 2 3-2m-3 2v4m-5 0q5 3 10 0M9 38l10 2m26 0 10-2M8 46l11-2m26 0 11 2"
              stroke="#9e794e"
              strokeWidth="1.7"
            />
            <path d="m27 20 1 6m8-6-1 6" stroke="#c79662" strokeWidth="2" />
            <ellipse cx="19" cy="41" rx="4" ry="2" fill="#eda5a0" />
            <ellipse cx="45" cy="41" rx="4" ry="2" fill="#eda5a0" />
          </>
        ) : kind === 'spark' ? (
          <>
            <path
              d="M31 6c3 17 8 21 24 25-16 3-21 8-24 26-4-18-9-23-24-26C22 27 27 23 31 6Z"
              fill="#a9dcd9"
              stroke="#fffdf1"
              strokeWidth="4"
            />
            <path d="M31 16v15l14 1-14 13V31H18l13-15Z" fill="#e5f4d8" />
            <path d="m51 5 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#f4d79a" />
          </>
        ) : (
          <>
            <path
              d="m7 13 47-4 3 13c-9 2-8 12 2 12l1 15-48 5-1-14c8-2 7-12-2-12L7 13Z"
              fill="#b5d7e4"
              stroke="#fffdf0"
              strokeWidth="4"
            />
            <path
              d="m43 12 4 36"
              stroke="#80afc2"
              strokeWidth="1.5"
              strokeDasharray="2 3"
            />
            <path
              d="m16 21 18-2m-17 6 12-1m-10 20 17-2"
              stroke="#6c9caf"
              strokeWidth="1.5"
            />
            <path
              d="m26 29 3 5 6 1-4 4 1 6-6-3-5 3 1-6-4-4 6-1 2-5Z"
              fill="#f6e0a9"
              stroke="#fff4d4"
            />
          </>
        )}
      </g>
    </svg>
  );
}
