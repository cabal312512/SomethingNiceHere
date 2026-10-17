/** Cloud sleep is a behaviour state, separate from the physics engine's resting bodies. */
export type CloudMotion = {
  mode: 'sleep' | 'float' | 'land';
  until: number;
  x: number;
  y: number;
};

export function cloudMotion(x: number, y: number, asleep = false): CloudMotion {
  return { mode: asleep ? 'sleep' : 'float', until: 0, x, y };
}

export function wakeCloud(state: CloudMotion, time: number) {
  state.mode = 'float';
  state.until = time + 3500;
}

export function chooseCloudMotion(
  state: CloudMotion,
  time: number,
  width: number,
  height: number,
  random: () => number = Math.random,
) {
  if (state.mode === 'sleep' || time < state.until) return;
  const choice = random();
  state.mode = choice < 0.07 ? 'sleep' : choice < 0.2 ? 'land' : 'float';
  if (state.mode === 'float') {
    state.x = width * (0.18 + random() * 0.62);
    state.y = height * (0.18 + random() * 0.3);
  }
  state.until = time + 6000 + random() * 6000;
}
