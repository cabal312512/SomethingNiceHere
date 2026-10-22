export function sproutOrbitPose(now: number, plane: number, size: number) {
  return {
    radius: size * (1.15 + plane * 0.07),
    squash: 0.38 + (Math.sin(now * 0.0008 + plane * 1.6) + 1) * 0.12,
    spin: now * (plane % 2 ? -0.0006 : 0.00045) + plane * 1.1,
    camera: size * 7,
  };
}
/** The projected minor axis stays open; depth shading provides 3D without an edge-on solid line. */
export function projectSproutOrbit(
  pose: ReturnType<typeof sproutOrbitPose>,
  angle: number,
) {
  const x = Math.cos(angle) * pose.radius,
    y = Math.sin(angle) * pose.radius * pose.squash,
    z = Math.sin(angle) * pose.radius * Math.sqrt(1 - pose.squash ** 2),
    perspective = 1 / (1 - z / pose.camera);
  return {
    x: (x * Math.cos(pose.spin) - y * Math.sin(pose.spin)) * perspective,
    y: (x * Math.sin(pose.spin) + y * Math.cos(pose.spin)) * perspective,
    z,
  };
}
