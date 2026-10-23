import { math } from './config.js';

function relativeScale(game, entity, oldW, oldH) {
  entity.sizeReference ??= { width: oldW, height: oldH, scale: 1 };
  const reference = entity.sizeReference;
  const inset = game.world.ceiling + game.world.floorInset + 5;
  const next = Math.min(
    game.W / reference.width,
    (game.H - inset) / Math.max(1, reference.height - inset),
  );
  const factor = Math.max(0.05, next) / reference.scale;
  reference.scale = Math.max(0.05, next);
  return factor;
}

/** One proportional resize path for compound shapes, soft constraints and actors. */
export function resizeScene(game, oldW, oldH) {
  const scales = new Map();
  for (const entity of game.entities.values()) {
    if (entity.workshopActor) continue;
    const rigid =
      entity.kind === 'rigid' &&
      (entity.planet ||
        entity.ufo ||
        entity.curio ||
        entity.eggPart ||
        entity.buildDetail ||
        entity.sceneToy ||
        entity.detail === 'kit' ||
        game.preset === 'entry');
    const soft =
      entity.kind === 'soft' &&
      ['clay', 'moon', 'village-cloud'].includes(entity.sceneToy);
    if (!rigid && !soft) continue;
    const factor = relativeScale(game, entity, oldW, oldH);
    scales.set(entity.id, factor);
    if (rigid) {
      entity.body.scale(factor);
      game.world.contain(entity.body);
      if (entity.ufo) entity.ufo.radius *= factor;
      if (entity.curio) {
        entity.curio.radius *= factor;
        entity.curio.hoverY = entity.body.y;
      }
      if (entity.sceneMotor) {
        entity.sceneMotor.radius *= factor;
        entity.sceneMotor.unit *= factor;
      }
    } else {
      const body = entity.soft,
        center = body.center;
      for (const node of body.bodies) {
        node.x = center.x + (node.x - center.x) * factor;
        node.y = center.y + (node.y - center.y) * factor;
        node.scale(factor);
        game.world.contain(node);
      }
      body.radius *= factor;
      body.restArea *= factor ** 2;
      body.referenceArea *= factor ** 2;
      body.referenceReach *= factor;
      for (const link of body.links) {
        link.rest *= factor;
        if (link.reference !== undefined) link.reference *= factor;
      }
    }
  }
  for (const assembly of game.eggAssemblies || []) {
    const factor = scales.get(assembly.root.id) || 1;
    for (const link of assembly.links)
      for (const key of ['dx', 'dy', 'orbitDX', 'orbitDY', 'drop'])
        if (link[key] !== undefined) link[key] *= factor;
  }
  for (const link of game.sceneLinks || [])
    link.rest = math.dist(link.a.body, link.b.body);
  for (const entity of game.entities.values()) {
    if (entity.trail) entity.trail = [];
    if (entity.abduction) {
      const point = game.position(entity);
      entity.abduction.startX = math.clamp(point.x, 0, game.W);
      entity.abduction.startY = math.clamp(
        point.y,
        game.world.ceiling,
        game.H - game.world.floorInset,
      );
    }
  }
  game.actorWorld?.resize(oldW, oldH);
}
