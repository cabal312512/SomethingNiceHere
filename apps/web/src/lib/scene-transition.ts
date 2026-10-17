import { flushSync } from 'react-dom';

let queue: Promise<void> = Promise.resolve();

/** The same glass dissolve is used for room navigation and in-place cards. */
export function changeGlassScene(
  update: () => void,
  reduced = false,
  scope: 'scene' | 'cards' = 'scene',
) {
  const perform = async () => {
    const root = document.documentElement;
    const switching =
      scope === 'cards' ? 'scene-card-switching' : 'scene-switching';
    const fallback =
      scope === 'cards' ? 'scene-card-fallback' : 'scene-fallback';
    try {
      if (!reduced && typeof document.startViewTransition === 'function') {
        root.classList.add(switching);
        const transition = document.startViewTransition(() =>
          flushSync(update),
        );
        // A skipped animation must still finish its DOM update before the next one.
        await transition.updateCallbackDone;
        await transition.finished.catch(() => {});
      } else {
        if (!reduced) root.classList.add(fallback);
        flushSync(update);
        if (!reduced) await new Promise((resolve) => setTimeout(resolve, 320));
      }
    } finally {
      root.classList.remove(fallback, switching);
    }
  };
  const task = queue.then(perform);
  queue = task.catch(() => {});
  return task;
}
