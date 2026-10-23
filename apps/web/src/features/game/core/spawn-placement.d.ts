type Bounds = { minX: number; minY: number; maxX: number; maxY: number };
export function findSpawnPosition(
  game: {
    W: number;
    H: number;
    world: {
      ceiling?: number;
      floorInset?: number;
      bodies: { aabb: Bounds }[];
      soft: { nodes: { aabb: Bounds }[] }[];
    };
  },
  item: { material: string; size: number; x: number; y: number },
): { x: number; y: number } | null;
