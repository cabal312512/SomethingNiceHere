export function paintJelly(
  renderer: {
    game: { fx: { low?: boolean } };
    face: (...args: unknown[]) => void;
  },
  ctx: CanvasRenderingContext2D,
  entity: {
    material: string;
    color: string;
    seed: number;
    flash: number;
    soft: { polygon: () => { x: number; y: number }[]; radius: number };
  },
  time: number,
): void;
