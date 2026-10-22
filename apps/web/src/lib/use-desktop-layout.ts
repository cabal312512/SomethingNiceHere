import { useLayoutEffect } from 'react';
import { desktopLayout } from './desktop-layout';

/** One resize subscription publishes presentation sizes; simulations own their units. */
export function useDesktopLayout() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const { active, scale, frameWidth, frameHeight } = desktopLayout(
        innerWidth,
        innerHeight,
      );
      if (!active) {
        delete root.dataset.desktopLayout;
        root.style.removeProperty('--desktop-scale');
        root.style.removeProperty('--desktop-frame-width');
        root.style.removeProperty('--desktop-frame-height');
      } else {
        root.dataset.desktopLayout = 'expanded';
        root.style.setProperty('--desktop-scale', String(scale));
        root.style.setProperty('--desktop-frame-width', `${frameWidth}px`);
        root.style.setProperty('--desktop-frame-height', `${frameHeight}px`);
      }
    };
    update();
    addEventListener('resize', update);
    return () => {
      removeEventListener('resize', update);
      delete root.dataset.desktopLayout;
      root.style.removeProperty('--desktop-scale');
      root.style.removeProperty('--desktop-frame-width');
      root.style.removeProperty('--desktop-frame-height');
    };
  }, []);
}
