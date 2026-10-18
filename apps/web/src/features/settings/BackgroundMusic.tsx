import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { MusicController, musicStorageKey } from './music-controller';
import { backgroundMusic, statementMusic } from './music-track';

const MusicContext = createContext<MusicController | null>(null);
export function BackgroundMusicProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(
    () =>
      new MusicController(
        backgroundMusic,
        undefined,
        (value) => localStorage.setItem(musicStorageKey, value),
        { interlude: statementMusic, startDelayMs: 15000, initialFadeMs: 4500 },
      ),
  );
  useEffect(() => {
    // The effect owns the player, including Strict Mode's setup/cleanup cycle.
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(musicStorageKey);
    } catch {
      /* No persistent storage. */
    }
    controller.restore(saved);
    const visibility = () => controller.setVisible(!document.hidden);
    const storage = (event: StorageEvent) => {
      if (event.key === musicStorageKey) controller.restore(event.newValue);
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('pointerdown', controller.resume);
    document.addEventListener('keydown', controller.resume);
    window.addEventListener('storage', storage);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerdown', controller.resume);
      document.removeEventListener('keydown', controller.resume);
      window.removeEventListener('storage', storage);
      controller.dispose();
    };
  }, [controller]);
  return (
    <MusicContext.Provider value={controller}>{children}</MusicContext.Provider>
  );
}
export function useBackgroundMusic() {
  const controller = useContext(MusicContext);
  if (!controller) throw new Error('BackgroundMusicProvider is required');
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  return {
    ...snapshot,
    setPreferences: controller.setPreferences.bind(controller),
    playInterlude: controller.playInterlude,
  };
}
