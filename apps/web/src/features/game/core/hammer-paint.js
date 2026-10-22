/** Distinct material silhouettes for the light wooden mallet and heavy iron hammer. */
export function paintWorkshopHammer(ctx, point, progress) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(-0.65 + Math.sin(progress * Math.PI) * 0.45);
  if (point.heavy) {
    const metal = ctx.createLinearGradient(-32, -35, 30, 1);
    metal.addColorStop(0, '#e0ebef');
    metal.addColorStop(0.2, '#9bafb9');
    metal.addColorStop(0.42, '#f0f5f4');
    metal.addColorStop(0.56, '#a0b4c1');
    metal.addColorStop(1, '#657e90');
    ctx.fillStyle = '#536878';
    ctx.strokeStyle = '#364b5b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-5, -14, 10, 50, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#354d60';
    ctx.beginPath();
    ctx.roundRect(-6, 5, 12, 28, 3);
    ctx.fill();
    ctx.strokeStyle = '#90a8b19c';
    ctx.lineWidth = 1;
    for (let n = 0; n < 5; n++) {
      ctx.beginPath();
      ctx.moveTo(-4, 8 + n * 5);
      ctx.lineTo(4, 5 + n * 5);
      ctx.stroke();
    }
    ctx.fillStyle = '#b9cbd0';
    ctx.beginPath();
    ctx.roundRect(-7, 32, 14, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = metal;
    ctx.strokeStyle = '#566f80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-35, -30);
    ctx.lineTo(-29, -36);
    ctx.lineTo(29, -36);
    ctx.lineTo(35, -30);
    ctx.lineTo(35, -9);
    ctx.lineTo(29, -4);
    ctx.lineTo(-29, -4);
    ctx.lineTo(-35, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f0f9fa';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-29, -32);
    ctx.lineTo(27, -32);
    ctx.lineTo(31, -28);
    ctx.stroke();
    ctx.strokeStyle = '#688190';
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 25, -29);
      ctx.lineTo(side * 25, -10);
      ctx.stroke();
    }
    ctx.fillStyle = '#dce9ec';
    for (const x of [-18, 18]) {
      ctx.beginPath();
      ctx.arc(x, -18, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#EFAD74';
    ctx.strokeStyle = '#683D46';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-5, -12, 10, 43, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE79A';
    ctx.strokeStyle = '#B48A56';
    ctx.beginPath();
    ctx.roundRect(-28, -29, 54, 24, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF5C';
    ctx.beginPath();
    ctx.roundRect(-22, -25, 39, 5, 2);
    ctx.fill();
  }
  ctx.restore();
}
