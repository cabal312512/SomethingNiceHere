import type { JournalData } from '@snh/contracts/journal';
import { JournalDrawing } from './JournalDrawing';
import { StickerArt } from './StickerArt';
import { BlockArt } from './JournalBlocks';
export function JournalSnapshot({ data }: { data: JournalData }) {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <JournalDrawing strokes={data.strokes} />
      {data.stamps.map((s) => (
        <g key={s.id} transform={`translate(${s.x} ${s.y}) rotate(${s.angle})`}>
          <svg x="-60" y="-60" width="120" height="120">
            <StickerArt kind={s.kind} />
          </svg>
        </g>
      ))}
      {data.blocks?.map((b) => (
        <g key={b.id} transform={`translate(${b.x} ${b.y}) rotate(${b.angle})`}>
          <svg
            x={b.kind === 'plank' ? -126 : -70}
            y={b.kind === 'plank' ? -34 : -70}
            width={b.kind === 'plank' ? 252 : 140}
            height={b.kind === 'plank' ? 68 : 140}
          >
            <BlockArt kind={b.kind} color={b.color} mood={data.mood} />
          </svg>
        </g>
      ))}
    </svg>
  );
}
