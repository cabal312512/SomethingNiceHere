type WeaponPose = { angle: number; at: number; until: number };
export const calculatorWeaponRadius = 0.87;
export const calculatorWeaponScale = 1.8;
const poses = new WeakMap<object, WeaponPose>();
const mounts = new WeakMap<HTMLElement, SVGElement>();

/** Follow the shortest arc at a bounded speed, easing into the new bearing. */
export function turnCalculatorWeapon(
  angle: number,
  target: number,
  dt: number,
) {
  const delta = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  const step = delta * (1 - Math.exp(-Math.max(0, dt) * 18));
  const maximum = Math.max(0, dt) * 12;
  return angle + Math.max(-maximum, Math.min(maximum, step));
}

/** Skills publish one local entity's weapon pose; every artwork adapter renders the same SVG mount. */
export function aimCalculatorWeapon(
  entity: object,
  angle: number,
  now: number,
  until: number,
) {
  let pose = poses.get(entity);
  if (!pose) {
    pose = { angle, at: now, until };
    poses.set(entity, pose);
  } else {
    pose.angle = turnCalculatorWeapon(
      pose.angle,
      angle,
      Math.min(0.05, (now - pose.at) / 1000),
    );
    pose.at = now;
    pose.until = until;
  }
  return pose.angle;
}
export function clearCalculatorWeapon(entity: object) {
  poses.delete(entity);
}
export function syncCalculatorWeapon(
  node: HTMLElement,
  entity: object,
  now: number,
  bodyAngle = 0,
) {
  let mount = mounts.get(node);
  if (!mount || !node.contains(mount)) {
    mount = node.querySelector<SVGElement>('.calculator-weapon') ?? undefined;
    if (!mount) return;
    mounts.set(node, mount);
  }
  const pose = poses.get(entity),
    active = !!pose && now <= pose.until;
  const state = String(active);
  if (mount.dataset.active !== state) mount.dataset.active = state;
  if (active)
    mount.setAttribute(
      'transform',
      `translate(50 55) rotate(${((pose.angle - bodyAngle) * 180) / Math.PI})`,
    );
}
