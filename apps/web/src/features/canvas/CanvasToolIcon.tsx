export function CanvasToolIcon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    help: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v6M12 7h.01" />
      </>
    ),
    rotateLeft: <path d="M8 3 3 8l5 4M3 8h10a7 7 0 1 1-6 12" />,
    rotateRight: <path d="m16 3 5 5-5 4m5-4h-10a7 7 0 1 0 6 12" />,
    ink: (
      <>
        <path d="m6 18 3-8 8-7 4 4-8 8-7 3Zm3-8 4 5M5 20l4-1" />
        <path d="m12 9 3 3" />
      </>
    ),
    pencil: (
      <>
        <path d="m4 20 2-7L16 3l5 5L11 18l-7 2Zm2-7 5 5M14 5l5 5M4 20l3-1" />
      </>
    ),
    marker: (
      <>
        <path d="m5 17 4-9 8-5 4 6-8 5-8 3Zm4-9 4 6M4 20h11" />
      </>
    ),
    line: <path d="m4 20 16-16M4 17v3h3M17 4h3v3" />,
    arrow: <path d="M4 19 20 4m-9 0h9v9" />,
    rectangle: <rect x="4" y="5" width="16" height="14" rx="2" />,
    ellipse: <ellipse cx="12" cy="12" rx="9" ry="7" />,
    ribbon: (
      <>
        <path d="M4 16C7 3 13 24 20 6M4 12C7-1 13 20 20 2" strokeWidth="2.8" />
        <path d="M5 20c4-10 9 4 15-9" opacity=".5" />
      </>
    ),
    bubbles: (
      <>
        <circle cx="8" cy="15" r="5" />
        <circle cx="17" cy="7" r="4" />
        <path d="m6 12 1-1m8-6 1-1" />
      </>
    ),
    garden: (
      <>
        <path d="M12 21V10m0 7-5-3m5 1 5-3" />
        <path d="M11 5C7-1 3 6 8 8c-5 5 3 9 5 3 5 4 9-3 3-5 1-5-6-6-5-1Z" />
        <circle cx="12" cy="7" r="2" />
      </>
    ),
    constellation: (
      <>
        <path d="m5 18 5-12 9 7-14 5" opacity=".5" />
        <path d="m9 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Zm10 8 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" />
        <circle cx="5" cy="18" r="2" />
      </>
    ),
    stitch: (
      <>
        <path d="M3 17 21 7m-16 4 4 8m1-11 4 8m1-12 4 8" />
      </>
    ),
    mosaic: (
      <>
        <rect
          x="3"
          y="12"
          width="7"
          height="7"
          rx="1"
          transform="rotate(-12 6 15)"
        />
        <rect
          x="13"
          y="3"
          width="7"
          height="7"
          rx="1"
          transform="rotate(17 16 6)"
        />
        <path d="m13 17 4-3 4 5-4 3Z" />
      </>
    ),
    cloud: <path d="M7 18c-7 0-7-9-1-9-1-7 10-9 11-2 8-1 9 11 1 11Z" />,
    ripple: (
      <>
        <ellipse cx="12" cy="15" rx="9" ry="4" />
        <ellipse cx="12" cy="15" rx="5" ry="2" />
        <path d="M12 3c-5 6 5 6 0 0Z" />
      </>
    ),
    firefly: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </>
    ),
    select: <path d="m5 3 2.6 17 4.1-6.3 7.5-3.1L5 3Zm6.7 10.7 4.2 6.1" />,
    hand: (
      <path d="M8 12V6a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-5a1.6 1.6 0 0 1 3.2 0v7-3a1.6 1.6 0 0 1 3.2 0v5.4a6.8 6.8 0 0 1-12.2 4.2L4 14.4a1.8 1.8 0 0 1 2.6-2.5L8 13.3" />
    ),
    erase: (
      <>
        <path d="m4.2 13.3 9-9a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11.1 20H7.8l-3.6-3.8a2 2 0 0 1 0-2.9Zm4-4 7 7M11 20h9" />
      </>
    ),
    undo: <path d="m8 5-5 5 5 5m-5-5h11a5.5 5.5 0 0 1 0 11h-2" />,
    note: (
      <>
        <path d="M4 4h16v11l-5 5H4V4Zm11 16v-5h5M8 9h8m-8 4h5" />
      </>
    ),
    planet: (
      <>
        <circle cx="12" cy="12" r="6" />
        <ellipse cx="12" cy="12" rx="11" ry="3" transform="rotate(-25 12 12)" />
      </>
    ),
    kite: (
      <>
        <path d="m12 2 7 9-7 6-7-6 7-9Zm0 0v15M5 11h14M12 17c-6 2 7 4 0 6" />
      </>
    ),
    sprout: (
      <>
        <path d="M12 22V9M12 13C2 14 2 3 4 3c9-1 9 7 8 10Zm0 4c9 0 11-8 8-9-8-1-8 6-8 9Z" />
      </>
    ),
    shell: (
      <>
        <path d="M5 18C-1 1 25-1 19 18c-6 5-8 5-14 0ZM12 3v17M7 5l3 15m7-15-3 15" />
      </>
    ),
    star: <path d="m12 2 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1 3-7Z" />,
    plane: (
      <>
        <path d="m2 9 21-7-8 21-4-10-9-4Zm9 4L23 2m-12 11-1 7 4-3" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.note}
    </svg>
  );
}
