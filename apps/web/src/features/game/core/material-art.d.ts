import type { Body } from './physics';
type MaterialPiece = {
  body: Body;
  material: string;
  color: string;
  hp: number;
  maxHp: number;
  gen: number;
  seed: number;
  face?: boolean;
  detail?: string;
  villagePart?: string;
};
export function paintRigidMaterial(
  renderer: {
    face: (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      strain: number,
      blink: boolean,
    ) => void;
  },
  ctx: CanvasRenderingContext2D,
  piece: MaterialPiece,
  time: number,
): void;
