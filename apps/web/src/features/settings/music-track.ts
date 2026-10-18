import type { MusicTrack } from './music-controller';

const license = {
  license: 'CC0 1.0 Universal',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

// Playback and credits share the same metadata.
export const backgroundMusic: MusicTrack = {
  src: '/music/first-light-particles.opus',
  title: 'First Light Particles',
  artist: 'Yoiyami',
  source: 'https://opengameart.org/node/182244',
  ...license,
};
export const statementMusic: MusicTrack = {
  src: '/music/vaporware.mp3',
  title: 'Calm Piano 1 (Vaporware)',
  artist: 'The Cynic Project',
  source: 'https://opengameart.org/content/calm-piano-1-vaporware',
  attribution: 'cynicmusic.com · pixelsphere.org',
  ...license,
};
export const musicCredits = [backgroundMusic, statementMusic];
