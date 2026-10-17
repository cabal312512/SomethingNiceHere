/** Measure tiny debris in CSS pixels, so Retina screens don't add cracks back. */
export function fragmentHidesCracks(entity, width, height, context, dpr = 1) {
  if (!entity.gen) return false;
  const transform = context.getTransform();
  const scale = Math.hypot(transform.a, transform.b) / Math.max(1, dpr);
  return (
    Math.min(width, height) * scale < 18 || width * height * scale * scale < 520
  );
}
