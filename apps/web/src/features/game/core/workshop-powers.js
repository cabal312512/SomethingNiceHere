/** The full workshop and its entry card use the same forces and damage path. */
export function bloom(game, point, effectLimit = 12) {
  game.explode(point.x, point.y, 1.8);
  game.fx.bloom(
    point.x,
    point.y,
    Math.max(85, Math.min(220, Math.min(game.W, game.H) * 0.65)),
    effectLimit,
  );
}

export function storm(game, point, dt) {
  for (const entity of game.entities?.values() ?? []) {
    const p = game.position(entity);
    if (Math.hypot(p.x - point.x, p.y - point.y) < 270)
      game.wakeStructure(entity);
  }
  for (const body of game.world.bodies) {
    const dx = body.x - point.x,
      dy = body.y - point.y,
      distance = Math.max(25, Math.hypot(dx, dy));
    if (distance < 270)
      body.force(
        ((-dy / distance) * 2600 - dx * 5 - body.vx * 0.8) * body.mass,
        ((dx / distance) * 2600 - dy * 5 - body.vy * 0.8 - 500) * body.mass,
      );
  }
  // Time-based emission is shared by manual dragging and the automated route.
  game.stormEmission = (game.stormEmission ?? 0) + dt;
  if (game.stormEmission >= 1 / 30) {
    game.stormEmission %= 1 / 30;
    game.fx.wind(
      point.x,
      point.y,
      Math.min(110, Math.max(34, game.H * 0.4)),
      game.time,
    );
  }
}
