import type { JournalData } from '@snh/contracts/journal';
import { useId, type ReactNode } from 'react';
export function JournalDrawing({
  strokes,
}: {
  strokes: JournalData['strokes'];
}) {
  const id = useId().replaceAll(':', '');
  // Each eraser masks only earlier ink. New marks can be drawn over an erased area.
  if (strokes.some((s) => s.tool === 'rubber')) {
    let drawing: ReactNode = null;
    let start = 0;
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i]!;
      if (s.tool !== 'rubber') continue;
      const mask = `${id}-erase-${i}`;
      const a = s.points[0]!;
      const points = s.points.length === 1 ? [a, [a[0] + 0.1, a[1]]] : s.points;
      drawing = (
        <>
          <defs>
            <mask
              id={mask}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="1000"
              height="1000"
              style={{ maskType: 'luminance' }}
            >
              <rect width="1000" height="1000" fill="white" />
              <polyline
                points={points.map((p) => p.join(',')).join(' ')}
                stroke="black"
                strokeWidth={(s.width ?? 7) * 3}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </mask>
          </defs>
          <g mask={`url(#${mask})`}>
            {drawing}
            <JournalDrawing strokes={strokes.slice(start, i)} />
          </g>
        </>
      );
      start = i + 1;
    }
    return (
      <>
        {drawing}
        <JournalDrawing strokes={strokes.slice(start)} />
      </>
    );
  }
  return (
    <>
      {strokes.map((s, i) => {
        const a = s.points[0]!,
          b = s.points.at(-1)!,
          width =
            s.width ?? (s.tool === 'marker' ? 28 : s.tool === 'pencil' ? 4 : 7),
          props = {
            stroke: s.color,
            strokeWidth: width,
            fill: 'none',
            strokeLinecap: 'round' as const,
            strokeLinejoin: 'round' as const,
            opacity:
              s.tool === 'marker' ? 0.32 : s.tool === 'pencil' ? 0.78 : 1,
          };
        if (s.tool === 'rect')
          return (
            <rect
              key={i}
              {...props}
              x={Math.min(a[0], b[0])}
              y={Math.min(a[1], b[1])}
              width={Math.abs(b[0] - a[0])}
              height={Math.abs(b[1] - a[1])}
              rx="3"
            />
          );
        if (s.tool === 'ellipse')
          return (
            <ellipse
              key={i}
              {...props}
              cx={(a[0] + b[0]) / 2}
              cy={(a[1] + b[1]) / 2}
              rx={Math.abs(b[0] - a[0]) / 2}
              ry={Math.abs(b[1] - a[1]) / 2}
            />
          );
        return (
          <polyline
            key={i}
            {...props}
            strokeDasharray={s.tool === 'pencil' ? '1 2' : undefined}
            points={(s.points.length === 1 ? [a, [a[0] + 0.1, a[1]]] : s.points)
              .map((p) => p.join(','))
              .join(' ')}
          />
        );
      })}
    </>
  );
}
