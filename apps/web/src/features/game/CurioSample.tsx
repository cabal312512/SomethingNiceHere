import { useLayoutEffect, useRef } from 'react';
import { paintCurio, type CurioKind } from './core/curio-paint.js';

export function CurioSample({ name }: { name: CurioKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = 80 * dpr;
    canvas.height = 64 * dpr;
    ctx.scale(dpr, dpr);
    paintCurio(
      ctx,
      {
        body: { x: 40, y: name === 'jellyfish' ? 27 : 31, angle: 0 },
        curio: { kind: name, radius: 25, phase: 0.8, energy: 0.5 },
      },
      0.8,
    );
  }, [name]);
  return <canvas ref={ref} className="workshop-sample" aria-hidden="true" />;
}
