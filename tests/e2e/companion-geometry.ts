/** Browser-side solid envelope; transparent sprite padding is intentionally excluded. */
export function solidCompanionBounds(node: Element) {
  const points = [
    ...node.querySelectorAll<SVGGraphicsElement>('[data-companion-solid]'),
  ].flatMap((solid) => {
    const b = solid.getBBox(),
      m = solid.getScreenCTM()!;
    return [
      new DOMPoint(b.x, b.y),
      new DOMPoint(b.x + b.width, b.y),
      new DOMPoint(b.x, b.y + b.height),
      new DOMPoint(b.x + b.width, b.y + b.height),
    ].map((p) => p.matrixTransform(m));
  });
  return {
    left: Math.min(...points.map((p) => p.x)),
    right: Math.max(...points.map((p) => p.x)),
    top: Math.min(...points.map((p) => p.y)),
    bottom: Math.max(...points.map((p) => p.y)),
  };
}
