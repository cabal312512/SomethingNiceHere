/** Seconds spent beyond a cord's elastic allowance. Relaxing releases strain twice as fast. */
export function updateCordStrain(
  previous: number,
  length: number,
  restLength: number,
  allowance: number,
  dt: number,
) {
  return length > restLength + allowance
    ? previous + dt
    : Math.max(0, previous - dt * 2);
}
