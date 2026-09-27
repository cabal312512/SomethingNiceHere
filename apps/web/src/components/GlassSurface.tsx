import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type MotionStyle,
} from 'motion/react';
import { useEffect, type ReactNode } from 'react';
export function GlassSurface({
  children,
  className,
  label,
  focused,
  resting,
  index,
}: {
  children: ReactNode;
  className: string;
  label: string;
  focused: boolean;
  resting: boolean;
  index: number;
}) {
  const reduced = useReducedMotion();
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 110, damping: 24 });
  const rotateY = useSpring(tiltY, { stiffness: 110, damping: 24 });
  const lightX = useMotionValue('35%');
  const lightY = useMotionValue('0%');
  useEffect(() => {
    tiltX.set(0);
    tiltY.set(0);
  }, [focused, resting, tiltX, tiltY]);
  const surfaceStyle = {
    rotateX,
    rotateY,
    transformPerspective: 1200,
    '--light-x': lightX,
    '--light-y': lightY,
  } satisfies MotionStyle & Record<`--${string}`, unknown>;
  return (
    <motion.section
      layout={reduced ? false : 'position'}
      className={className}
      aria-label={label}
      initial={{ opacity: 0, y: reduced ? 0 : 28 }}
      animate={{ opacity: resting ? 0.78 : 1, y: 0 }}
      transition={{
        layout: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
        opacity: { duration: 0.35 },
        y: { duration: 0.38, delay: index * 0.035 },
      }}
      onPointerMove={(event) => {
        if (reduced || focused || resting || event.pointerType !== 'mouse')
          return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        tiltX.set((0.5 - y) * 3);
        tiltY.set((x - 0.5) * 7);
        lightX.set(`${x * 100}%`);
        lightY.set(`${y * 100}%`);
      }}
      onPointerLeave={() => {
        tiltX.set(0);
        tiltY.set(0);
        lightX.set('35%');
        lightY.set('0%');
      }}
    >
      <motion.div
        className="glass-shell"
        style={surfaceStyle}
        aria-hidden="true"
      >
        <div className="glass-reflection" />
      </motion.div>
      {children}
    </motion.section>
  );
}
