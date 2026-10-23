import type { Material, Shape } from './game';
export const materialStyles: Record<
  Material,
  { shape: Shape; colors: string[] }
>;
export function materialColor(material: string, random?: () => number): string;
