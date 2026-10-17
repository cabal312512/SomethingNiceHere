export const isHeld = (game, entity) =>
  [...game.grips.values()].some((grip) => grip.entity === entity);

/** Count owned bodies, including objects temporarily held inside a saucer. */
export class EntityBudget {
  constructor(game) {
    this.game = game;
  }
  measure() {
    let bodies = 0,
      softBodies = 0;
    for (const entity of this.game.entities.values()) {
      bodies += this.game.bodies(entity).length;
      if (entity.kind === 'soft') softBodies++;
    }
    return { entities: this.game.entities.size, bodies, softBodies };
  }
  fits(request) {
    const used = this.measure(),
      limits = this.game.limits;
    return Object.keys(used).every(
      (key) => used[key] + (request[key] || 0) <= limits[key],
    );
  }
  reserve(request, replaceWhole = false) {
    const game = this.game;
    if (Object.keys(request).some((key) => request[key] > game.limits[key]))
      return false;
    while (!this.fits(request)) {
      const candidates = [...game.entities.values()].filter(
        (entity) =>
          !entity.workshopActor &&
          !entity.abduction &&
          !isHeld(game, entity) &&
          (replaceWhole || entity.gen > 0),
      );
      const softFull =
        request.softBodies &&
        this.measure().softBodies + request.softBodies > game.limits.softBodies;
      const entity = softFull
        ? candidates.find((e) => e.kind === 'soft')
        : candidates[0];
      if (!entity) return false;
      if (replaceWhole) game.crowdPop(entity);
      else game.remove(entity);
    }
    return true;
  }
}
