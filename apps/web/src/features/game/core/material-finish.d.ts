export function paintMaterialFinish(
  ctx: CanvasRenderingContext2D,
  entity: { material: string; color: string; gen?: number; detail?: string },
  shape: { path: Path2D; w: number; h: number; left?: number; top?: number },
): void;
