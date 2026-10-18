/** Shared underground-base soil palette and small, regular mineral grain. */
export function SoilDefs({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`${id}-earth`} x2=".15" y2="1">
        <stop stopColor="#bca58c" />
        <stop offset="1" stopColor="#a38b73" />
      </linearGradient>
      <pattern
        id={`${id}-grain`}
        width="78"
        height="51"
        patternUnits="userSpaceOnUse"
      >
        <g fill="#543d2c" opacity=".17">
          <ellipse cx="12" cy="13" rx="2.4" ry="1.3" />
          <ellipse cx="56" cy="36" rx="1.6" ry="1" />
          <circle cx="70" cy="8" r=".8" />
          <circle cx="28" cy="42" r="1" />
        </g>
        <g fill="#f8dfb9" opacity=".32">
          <ellipse cx="43" cy="18" rx="2.7" ry="1.2" />
          <ellipse cx="7" cy="40" rx="1.6" ry="1" />
        </g>
      </pattern>
    </>
  );
}
