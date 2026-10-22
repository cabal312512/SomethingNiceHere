/** Convert viewport pointer coordinates into an element's unscaled layout space. */
export function elementPoint(
  element: HTMLElement,
  point: { clientX: number; clientY: number },
) {
  const rect = element.getBoundingClientRect();
  const scale = elementDisplayScale(element);
  return {
    x: (point.clientX - rect.left) / scale,
    y: (point.clientY - rect.top) / scale,
  };
}

/** Include fractional layout sizes while excluding the desktop presentation zoom. */
export function elementSize(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const zoom = elementDisplayScale(element);
  return { width: rect.width / zoom, height: rect.height / zoom };
}

export function elementDisplayScale(element: HTMLElement) {
  const garden = element.closest<HTMLElement>('.garden');
  return garden ? Number.parseFloat(getComputedStyle(garden).zoom) || 1 : 1;
}
