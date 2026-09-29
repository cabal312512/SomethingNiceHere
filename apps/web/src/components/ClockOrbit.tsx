import { useEffect, useId, useRef, type CSSProperties } from 'react';

export function ClockOrbit() {
  const track = useRef<HTMLSpanElement>(null);
  const trailId = useId();
  useEffect(() => {
    const element = track.current;
    const button = element?.closest('button');
    if (!element || !button) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let orbit: Animation | undefined;
    let ramp = 0;
    const changeSpeed = () => {
      cancelAnimationFrame(ramp);
      if (!orbit) return;
      const animation = orbit;
      const startRate = animation.playbackRate;
      const targetRate = button.matches(':hover, :focus-visible') ? 0.45 : 1;
      const start = performance.now();
      const easeSpeed = (now: number) => {
        const progress = Math.min((now - start) / 650, 1);
        animation.updatePlaybackRate(
          startRate + (targetRate - startRate) * (1 - (1 - progress) ** 3),
        );
        if (progress < 1) ramp = requestAnimationFrame(easeSpeed);
      };
      ramp = requestAnimationFrame(easeSpeed);
    };
    const syncMotion = () => {
      cancelAnimationFrame(ramp);
      orbit?.cancel();
      orbit = undefined;
      if (motion.matches) return;
      orbit = element.animate(
        [{ transform: 'rotate(38deg)' }, { transform: 'rotate(398deg)' }],
        {
          duration: 6500,
          iterations: Infinity,
          easing: 'linear',
        },
      );
      changeSpeed();
    };
    syncMotion();
    const events = [
      'pointerenter',
      'pointerleave',
      'focusin',
      'focusout',
    ] as const;
    events.forEach((event) => button.addEventListener(event, changeSpeed));
    motion.addEventListener('change', syncMotion);
    return () => {
      cancelAnimationFrame(ramp);
      orbit?.cancel();
      events.forEach((event) => button.removeEventListener(event, changeSpeed));
      motion.removeEventListener('change', syncMotion);
    };
  }, []);
  return (
    <span className="clock-orb-track" ref={track}>
      <span className="clock-orb-dust">
        <svg className="clock-orb-tail" viewBox="0 0 200 200" fill="none">
          <defs>
            <linearGradient
              id={trailId}
              gradientUnits="userSpaceOnUse"
              x1="49"
              y1="30"
              x2="100"
              y2="13"
            >
              <stop stopColor="#70eab4" stopOpacity="0" />
              <stop offset="1" stopColor="#a5ffd6" stopOpacity=".8" />
            </linearGradient>
          </defs>
          <path
            d="M49 30A87 87 0 0 1 100 13"
            stroke={'url(#' + trailId + ')'}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        {Array.from({ length: 16 }, (_, index) => (
          <span
            className="clock-dust-orbit"
            key={index}
            style={
              {
                transform: `rotate(${-2 - index * 2.2}deg)`,
                '--dust-delay': `${-index * 0.137}s`,
                '--dust-drift': `${((index % 5) - 2) * 9}px`,
                '--dust-size': `${index % 3 === 0 ? 4 : 3}px`,
              } as CSSProperties
            }
          >
            <i />
          </span>
        ))}
      </span>
      <span className="clock-glint" />
    </span>
  );
}
