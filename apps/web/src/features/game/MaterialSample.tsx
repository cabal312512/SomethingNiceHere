import { useLayoutEffect, useRef } from 'react';
import type { Material } from './core/game';
import { materialStyles } from './core/material-style.js';
import { paintMaterialFinish } from './core/material-finish.js';
import { paintJelly } from './core/jelly-art.js';

/** Picker art uses the same finish and palette as the actual objects. */
export function MaterialSample({ name }: { name: Material }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = 80 * dpr;
    canvas.height = 64 * dpr;
    ctx.scale(dpr, dpr);
    ctx.translate(40, 32);
    const style = materialStyles[name],
      path = new Path2D();
    if (name === 'jelly') {
      const points = Array.from({ length: 20 }, (_, n) => ({
        x: Math.cos((n * Math.PI) / 10) * 24,
        y: Math.sin((n * Math.PI) / 10) * 24,
      }));
      paintJelly(
        { game: { fx: { low: true } }, face: () => {} },
        ctx,
        {
          material: 'jelly',
          color: style.colors[0]!,
          seed: 0.5,
          flash: 0,
          soft: { polygon: () => points, radius: 24 },
        },
        0,
      );
      return;
    }
    if (style.shape === 'circle') path.ellipse(0, 0, 23, 23, 0, 0, Math.PI * 2);
    else if (style.shape === 'hexagon') {
      for (let n = 0; n < 6; n++) {
        const a = (n * Math.PI) / 3,
          x = Math.cos(a) * 26,
          y = Math.sin(a) * 26;
        if (n) path.lineTo(x, y);
        else path.moveTo(x, y);
      }
      path.closePath();
    } else path.roundRect(-24, -22, 48, 44, name === 'foam' ? 6 : 3);
    paintMaterialFinish(
      ctx,
      { material: name, color: style.colors[0]! },
      { path, w: 48, h: 48 },
    );
  }, [name]);
  return <canvas ref={ref} className="workshop-sample" aria-hidden="true" />;
}
