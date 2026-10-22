/** CSS viewport units, independent of devicePixelRatio and operating-system scaling. */
export function desktopLayout(width: number, height: number) {
  // Keep the established 1080p / 125% desktop and all smaller viewports unchanged.
  const active =
    (width > 1600 && height > 900) || (width > 1100 && height > 1100);
  const scale = active
    ? Math.max(1, Math.min(width / 1600, height / 900, 1.6))
    : 1;
  const breadth = Math.max(1, Math.min(1.25, width / height / (16 / 9)));
  return {
    active,
    scale,
    frameWidth: 1440 * scale * breadth,
    frameHeight: Math.min(height, 900 * scale),
  };
}

export function desktopPresentationScale() {
  return typeof window === 'undefined'
    ? 1
    : desktopLayout(window.innerWidth, window.innerHeight).scale;
}
