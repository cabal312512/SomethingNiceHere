import { config } from './config.js';

// Both views run the same game. A profile changes budgets and scale, not mechanics.
export const gameProfiles = {
  workshop: {
    initialScene: 'welcome',
    floorInset: 15,
    gravity: 850,
    ceiling: 36,
    maxPixelRatio: 2,
    limits: {
      entities: config.maxEntities,
      bodies: config.maxPhysicsBodies,
      softBodies: config.maxSoftBodies,
      particles: config.maxParticles,
    },
    tools: config.tools.map(({ id }) => id).concat('spawn'),
    collisionDamage: true,
    permanentActors: false,
    bomb: { radius: 17, fuse: 1.45, power: 1, count: 4 },
  },
  entry: {
    initialScene: 'entry',
    floorInset: 6,
    gravity: 480,
    ceiling: 5,
    maxPixelRatio: 3,
    limits: { entities: 18, bodies: 50, softBodies: 0, particles: 60 },
    tools: ['hand', 'bomb'],
    collisionDamage: false,
    permanentActors: true,
    bomb: { radius: 9, fuse: 0.8, power: 0.55, count: 3 },
  },
};
