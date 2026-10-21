export type RaftProp = 'sea-raft' | 'sea-sail' | 'sea-rail';
export const isRaftProp = (kind: string): kind is RaftProp =>
  kind === 'sea-raft' || kind === 'sea-sail' || kind === 'sea-rail';
export const raftTiming = {
  thunder: 6200,
  flee: 6900,
  rain: 9200,
  sail: 9800,
  arrival: 17200,
  shelter: 23000,
  celebrate: 26000,
  finish: 30000,
  dryDelay: 15000,
  clear: 6800,
} as const;
export function raftLayout(height: number) {
  const scale = Math.max(0.72, Math.min(1.12, height / 700));
  return {
    scale,
    water: height * 0.7,
    sand: height - 15,
    width: 650 * scale,
    hull: 90 * scale,
    sun: { x: 895, y: height * 0.14 },
    covers: [
      { x: 500, y: height * 0.28, w: 365 * scale, h: 146 * scale, variant: 3 },
      { x: 190, y: height * 0.36, w: 300 * scale, h: 117 * scale, variant: 0 },
      { x: 720, y: height * 0.34, w: 248 * scale, h: 120 * scale, variant: 2 },
      { x: 388, y: height * 0.39, w: 230 * scale, h: 105 * scale, variant: 1 },
      { x: 606, y: height * 0.39, w: 218 * scale, h: 104 * scale, variant: 0 },
    ],
  };
}
