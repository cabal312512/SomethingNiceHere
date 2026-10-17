/** The drawing, collision map and director share these room coordinates. */
export function burrowLayout(height: number) {
  const surface = height * 0.19;
  const ceiling = height * 0.26;
  const floor = height - 16;
  return {
    surface,
    ceiling,
    floor,
    entrance: { left: 142, right: 230, top: surfaceHeight(height, 142) },
    left: 30,
    right: 972,
  };
}
export function surfaceHeight(height: number, x: number) {
  return (
    height * 0.19 -
    17 * Math.exp(-(((x - 186) / 95) ** 2)) +
    (Math.sin(x * 0.0105) * 5 + Math.sin(x * 0.022 + 0.4) * 3) *
      (1 - Math.exp(-(((x - 186) / 80) ** 6)))
  );
}

export const pictureFrameBounds = { top: 13, height: 175 } as const;

export type BurrowProp =
  | 'map-board'
  | 'wall-picture'
  | 'wall-shelf'
  | 'book'
  | 'watering-can'
  | 'base-table'
  | 'base-plate'
  | 'jar'
  | 'bench'
  | 'shelf'
  | 'crate'
  | 'barrel'
  | 'seeds'
  | 'mushrooms'
  | 'hatch'
  | 'pendant'
  | 'pot'
  | 'glass';
export const burrowProps: readonly BurrowProp[] = [
  'map-board',
  'wall-picture',
  'wall-shelf',
  'book',
  'watering-can',
  'base-table',
  'base-plate',
  'jar',
  'bench',
  'shelf',
  'crate',
  'barrel',
  'seeds',
  'mushrooms',
  'hatch',
  'pendant',
  'pot',
  'glass',
];
export function isBurrowProp(kind: string): kind is BurrowProp {
  return (burrowProps as readonly string[]).includes(kind);
}
