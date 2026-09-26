import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { Game } from './core/game';
export type GravityVector = { x: number; y: number };
type MotionStatus = 'manual' | 'waiting' | 'active' | 'unavailable' | 'denied';
type SensorAPI = { requestPermission?: () => Promise<string> };
export function useGravity(game: RefObject<Game | null>, suspended: boolean) {
  const [vector, setVector] = useState<GravityVector>({ x: 0, y: 0.5 });
  const [status, setStatus] = useState<MotionStatus>('manual');
  const [touch, setTouch] = useState(false);
  const sensor = useRef<AbortController | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = useRef(0);
  const blocked = useRef(suspended);
  const manual = useRef<GravityVector>({ x: 0, y: 0.5 });
  blocked.current = suspended;
  const stop = useCallback(() => {
    generation.current++;
    sensor.current?.abort();
    sensor.current = null;
    clearTimeout(timeout.current);
  }, []);
  const change = useCallback(
    (next: GravityVector) => {
      stop();
      const length = Math.hypot(next.x, next.y);
      const clamped =
        length > 1 ? { x: next.x / length, y: next.y / length } : next;
      manual.current = clamped;
      setVector(clamped);
      setStatus('manual');
      game.current?.setGravity(clamped.x * 1700, clamped.y * 1700);
    },
    [game, stop],
  );
  const enable = useCallback(
    async (startup = false) => {
      stop();
      const token = generation.current;
      const orientation = window.DeviceOrientationEvent as
        SensorAPI | undefined;
      const motion = window.DeviceMotionEvent as SensorAPI | undefined;
      const api = orientation || motion;
      if (!window.isSecureContext || !api) {
        setStatus('unavailable');
        return;
      }
      try {
        if (api.requestPermission) {
          if (startup) return;
          const permission = await api.requestPermission();
          if (token !== generation.current) return;
          if (permission !== 'granted') {
            setStatus('denied');
            return;
          }
        }
        if (token !== generation.current) return;
        sensor.current = new AbortController();
        let filter = { ...manual.current };
        let seen = false;
        let lastUI = 0;
        const accept = (x: number, y: number) => {
          if (blocked.current || !Number.isFinite(x + y)) return;
          const legacy = window as Window & { orientation?: number };
          const angle =
            ((screen.orientation?.angle ?? legacy.orientation ?? 0) * Math.PI) /
            180;
          const tx = x * Math.cos(angle) + y * Math.sin(angle);
          const ty = -x * Math.sin(angle) + y * Math.cos(angle);
          filter = {
            x: filter.x * 0.78 + tx * 0.22,
            y: filter.y * 0.78 + ty * 0.22,
          };
          game.current?.setGravity(filter.x * 1700, filter.y * 1700);
          if (!seen) {
            seen = true;
            setStatus('active');
            clearTimeout(timeout.current);
          }
          // The physics receives every sample; React only paints the small indicator at 15 Hz.
          if (performance.now() - lastUI > 66) {
            setVector({ ...filter });
            lastUI = performance.now();
          }
        };
        if (orientation)
          window.addEventListener(
            'deviceorientation',
            (event) => {
              if (event.beta === null || event.gamma === null) return;
              const beta = (event.beta * Math.PI) / 180,
                gamma = (event.gamma * Math.PI) / 180;
              accept(
                Math.sin(gamma) * Math.cos(beta) * 0.5,
                Math.sin(beta) * 0.5,
              );
            },
            { signal: sensor.current.signal, passive: true },
          );
        else
          window.addEventListener(
            'devicemotion',
            (event) => {
              const acceleration = event.accelerationIncludingGravity;
              if (acceleration?.x == null || acceleration.y == null) return;
              accept(-acceleration.x / 19.62, acceleration.y / 19.62);
            },
            { signal: sensor.current.signal, passive: true },
          );
        setStatus('waiting');
        timeout.current = setTimeout(() => {
          if (token !== generation.current || seen) return;
          stop();
          setStatus('unavailable');
          setVector(manual.current);
          game.current?.setGravity(
            manual.current.x * 1700,
            manual.current.y * 1700,
          );
        }, 4000);
      } catch {
        if (token === generation.current) {
          stop();
          setStatus('denied');
        }
      }
    },
    [game, stop],
  );
  useEffect(() => {
    const mobile = matchMedia('(pointer: coarse)').matches;
    setTouch(mobile);
    if (mobile) void enable(true);
    return stop;
  }, [enable, stop]);
  return {
    vector,
    status,
    touch,
    change,
    enable,
    manual: () => change(manual.current),
  };
}
