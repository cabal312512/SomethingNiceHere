/** Only cache styles owned by the simulation. React still owns layout and SVG content. */
const styles = new WeakMap<HTMLElement, Record<string, string>>();

export function paintStyle(
  node: HTMLElement,
  key:
    | 'transform'
    | 'opacity'
    | 'visibility'
    | 'pointerEvents'
    | 'display'
    | 'width'
    | 'height',
  value: string,
) {
  let previous = styles.get(node);
  if (!previous) {
    previous = Object.create(null) as Record<string, string>;
    styles.set(node, previous);
  }
  if (previous[key] === value) return;
  node.style[key] = value;
  previous[key] = value;
}
export function resetPaintStyles(node: HTMLElement) {
  styles.delete(node);
}

// React may replace className during an expression/content render. The DOM is
// the source of truth for classes and attributes, so those changes are repaired.
export function paintClass(node: HTMLElement, name: string, active: boolean) {
  if (node.classList.contains(name) !== active)
    node.classList.toggle(name, active);
}
export function paintData(node: HTMLElement, name: string, value: string) {
  if (node.dataset[name] !== value) node.dataset[name] = value;
}
