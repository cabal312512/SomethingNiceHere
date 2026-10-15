import { useEffect, useRef } from 'react';
import type { CanvasBody } from '@snh/contracts/canvas';
import { drawObject, objectBounds } from './render';

/** Tool thumbnails use the same artwork as the shared canvas. */
export function CanvasArtPreview({
  body,
  paper = false,
}: {
  body: CanvasBody;
  paper?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const draw = () => {
      const ctx = canvas.getContext('2d')!,
        ratio = Math.min(devicePixelRatio || 1, 2),
        width = paper ? canvas.clientWidth : 64,
        height = paper ? canvas.clientHeight : 52,
        displayedBody =
          paper && body.kind === 'note'
            ? { ...body, width: width * 1.4, height: height * 1.4 }
            : body,
        object = { id: 'preview', x: 0, y: 0, body: displayedBody },
        bounds =
          displayedBody.kind === 'stroke'
            ? {
                x: -22,
                y: -34,
                width: Math.max(...displayedBody.points.map((p) => p[0])) + 44,
                height: Math.max(...displayedBody.points.map((p) => p[1])) + 48,
              }
            : objectBounds(object),
        scale = Math.min(
          (width - 4) / bounds.width,
          (height - 4) / bounds.height,
        );
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.translate(
        (width - bounds.width * scale) / 2 - bounds.x * scale,
        (height - bounds.height * scale) / 2 - bounds.y * scale,
      );
      ctx.scale(scale, scale);
      drawObject(ctx, object);
    };
    draw();
    if (!paper) return;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [body, paper]);
  return (
    <canvas
      ref={ref}
      className={paper ? 'canvas-editor-paper' : 'canvas-art-preview'}
      aria-hidden="true"
    />
  );
}
