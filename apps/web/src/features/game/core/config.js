// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.
export const config = {
  maxEntities: 180,
  maxPhysicsBodies: 420,
  maxSoftBodies: 16,
  maxParticles: 400,
  maxFragmentsPerEvent: 9,
  fragmentLife: 14,
  fixedStep: 0.008333333333333333,
  maxSteps: 6,
  palette: [
    '#FF658F',
    '#FFAE42',
    '#FFD83D',
    '#93E552',
    '#38DCA8',
    '#38D7E8',
    '#419DFF',
    '#727CFF',
    '#B67AFF',
    '#F078D2',
    '#FF7856',
    '#69E3CB',
  ],
  materials: {
    candy: {
      density: 1,
      bounce: 0.24,
      friction: 0.42,
      toughness: 1.1,
      impact: 330,
    },
    glass: {
      density: 0.86,
      bounce: 0.18,
      friction: 0.24,
      toughness: 0.58,
      impact: 230,
    },
    rubber: {
      density: 0.78,
      bounce: 0.98,
      friction: 0.08,
      toughness: 5,
      impact: 1400,
    },
    wood: {
      density: 0.85,
      bounce: 0.16,
      friction: 0.5,
      toughness: 1.5,
      impact: 410,
    },
    jelly: {
      density: 0.5,
      bounce: 0.6,
      friction: 0.16,
      toughness: 5,
      impact: 1800,
      soft: true,
    },
    clay: {
      density: 0.7,
      bounce: 0.08,
      friction: 0.65,
      toughness: 8,
      impact: 2000,
      soft: true,
      plastic: true,
    },
    foam: {
      density: 0.2,
      bounce: 0.35,
      friction: 0.4,
      toughness: 6,
      impact: 1800,
      soft: true,
    },
    superball: {
      density: 1.2,
      bounce: 1,
      friction: 0.03,
      toughness: 9,
      impact: 2000,
      round: true,
    },
    ice: {
      density: 0.9,
      bounce: 0.4,
      friction: 0.04,
      toughness: 1.3,
      impact: 430,
    },
  },
  tools: [
    {
      id: 'hand',
    },
    {
      id: 'knife',
    },
    {
      id: 'hammer',
    },
    {
      id: 'bomb',
    },
    {
      id: 'laser',
    },
    {
      id: 'vortex',
    },
    {
      id: 'megabomb',
    },
    {
      id: 'storm',
    },
    {
      id: 'crusher',
    },
    {
      id: 'press',
    },
  ],
};
export const math = {
  clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
  rand: (a, b) => a + Math.random() * (b - a),
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  lerp: (a, b, t) => a + (b - a) * t,
};
