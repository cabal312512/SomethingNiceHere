export type CurioKind = 'snowglobe' | 'jellyfish';
export function paintCurio(
  ctx: CanvasRenderingContext2D,
  entity: {
    body: { x: number; y: number; angle: number };
    curio: {
      kind: CurioKind;
      radius: number;
      phase: number;
      energy: number;
      variant?: number;
      flare?: number;
    };
  },
  time: number,
): void;
