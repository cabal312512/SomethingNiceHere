export type IconName =
  | 'spark'
  | 'arrow'
  | 'close'
  | 'sun'
  | 'leaf'
  | 'patch'
  | 'letter'
  | 'plane'
  | 'pocket'
  | 'back'
  | 'check'
  | 'wave'
  | 'globe'
  | 'plus'
  | 'smile'
  | 'cat'
  | 'apple'
  | 'heart'
  | 'pause'
  | 'play'
  | 'clock'
  | 'tune'
  | 'refresh';
type Name = IconName;
const paths: Record<Name, string> = {
  spark: 'M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  close: 'm6 6 12 12M6 18 18 6',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z',
  leaf: 'M5 19C-1 7 11 3 21 3c0 11-6 20-16 16Zm0 0L16 8',
  patch: 'm9 3 12 12-6 6L3 9l6-6Zm0 6 6 6m-3-6-3 3m6 0-3 3',
  letter: 'M3 5h18v14H3V5Zm0 1 9 7 9-7M3 18l6-6m12 6-6-6',
  plane: 'm3 10 18-7-7 18-3-8-8-3Zm8 3L21 3M11 13v6l3-3',
  pocket: 'M5 4h14v11c0 3-4 5-7 6-3-1-7-3-7-6V4Zm0 4h14',
  back: 'M20 12H5m6-6-6 6 6 6',
  check: 'm5 12 4 4L19 6',
  wave: 'M2 9c4-6 6 6 10 0s6 6 10 0M2 16c4-6 6 6 10 0s6 6 10 0',
  globe:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
  plus: 'M12 4v16M4 12h16',
  smile:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 9h.01M16 9h.01M7.5 14a5 5 0 0 0 9 0',
  cat: 'M5 10 4 3l6 4h4l6-4-1 7c4 8-2 11-7 11S1 18 5 10Zm3 3h.01M16 13h.01M11 16h2M2 14l4 1m12 0 4-1M2 18l4-1m12 0 4 1',
  apple:
    'M12 7c-8-6-12 5-6 12 3 4 4 1 6 1s3 3 6-1c6-7 2-18-6-12Zm0 0c0-4 2-5 5-5-1 4-3 4-5 5Z',
  heart: 'M12 21 3.5 12.5C-2 6 6 0 12 7c6-7 14-1 8.5 5.5L12 21Z',
  pause: 'M8 5v14M16 5v14',
  play: 'm8 4 12 8-12 8V4Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',
  tune: 'M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6',
  refresh: 'M20 7V3m0 4h-4M4 17v4m0-4h4M5 7a8 8 0 0 1 15 0M4 17a8 8 0 0 0 15 0',
};
export function Icon({
  name,
  size = 20,
  className = '',
}: {
  name: Name;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
