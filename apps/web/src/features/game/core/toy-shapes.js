const TAU = Math.PI * 2;
export const sceneColors = [
  '#38D7E8',
  '#B67AFF',
  '#FF658F',
  '#38DCA8',
  '#FFD43B',
];

export function shapePoints(x, y, size, shape) {
  return Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * TAU - Math.PI / 2;
    if (shape === 'heart')
      return {
        x: x + Math.sin(a) ** 3 * size,
        y:
          y -
          ((13 * Math.cos(a) -
            5 * Math.cos(2 * a) -
            2 * Math.cos(3 * a) -
            Math.cos(4 * a)) *
            size) /
            17,
      };
    let r = 1;
    if (shape === 'flower') r = 0.88 + 0.18 * Math.cos(5 * (a + Math.PI / 2));
    if (shape === 'star') r = 0.84 + 0.2 * Math.cos(5 * (a + Math.PI / 2));
    if (shape === 'cloud')
      r = Math.sin(a) < 0 ? 0.94 + 0.13 * Math.cos(6 * a) : 0.84;
    if (shape === 'cat') {
      const ear = (angle) =>
        Math.exp(
          -((Math.atan2(Math.sin(a - angle), Math.cos(a - angle)) / 0.3) ** 2),
        );
      r = 0.85 + 0.62 * (ear(-2.25) + ear(-0.89));
    }
    if (shape === 'drop') r = 0.87 - 0.25 * Math.sin(a);
    if (shape === 'pillow')
      r = 0.82 / Math.max(0.72, Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return {
      x: x + Math.cos(a) * size * r,
      y: y + Math.sin(a) * size * r * (shape === 'cloud' ? 0.68 : 0.88),
    };
  });
}
