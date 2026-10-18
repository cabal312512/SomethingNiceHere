import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Locale } from '@snh/contracts';
import { journalText } from './copy';
export function EnergyMeter({
  value,
  onChange,
  disabled,
  locale,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled: boolean;
  locale: Locale;
}) {
  const t = journalText(locale),
    drag = useRef<number | null>(null),
    [burst, setBurst] = useState(0),
    [dragging, setDragging] = useState(false);
  const stops = [
    [0, 219, 142, 137],
    [25, 230, 186, 116],
    [58, 116, 205, 181],
    [80, 78, 222, 224],
    [100, 92, 247, 255],
  ];
  const upper = stops.findIndex((s) => s[0]! >= value),
    a = stops[Math.max(0, upper - 1)]!,
    b = stops[Math.max(0, upper)]!,
    ratio = (value - a[0]!) / (b[0]! - a[0]! || 1),
    color = `rgb(${[1, 2, 3].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * ratio)).join(' ')})`;
  function update(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    onChange(
      Math.round(
        Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) * 10,
      ) / 10,
    );
  }
  return (
    <div
      className={`j-charge ${dragging ? 'is-charging' : ''} ${disabled ? 'is-disabled' : ''} ${value >= 80 ? 'is-high' : ''} ${value >= 95 ? 'is-full' : ''}`}
      style={
        {
          '--charge-level': `${value}%`,
          '--charge-color': color,
        } as CSSProperties
      }
    >
      <div
        className="j-charge-body"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={t.energy}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value}%`}
        aria-disabled={disabled}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0 || drag.current !== null) return;
          drag.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          setBurst((v) => v + 1);
          update(e);
          e.preventDefault();
        }}
        onPointerMove={(e) => {
          if (drag.current === e.pointerId) update(e);
        }}
        onPointerUp={(e) => {
          if (drag.current === e.pointerId) {
            update(e);
            drag.current = null;
            setDragging(false);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          const step = e.shiftKey ? 10 : 1;
          let next = value;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next -= step;
          else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next += step;
          else if (e.key === 'Home') next = 0;
          else if (e.key === 'End') next = 100;
          else return;
          e.preventDefault();
          onChange(Math.max(0, Math.min(100, next)));
        }}
      >
        <span className="j-charge-fluid">
          <i />
          <i />
          <i />
        </span>
        <span className="j-charge-aura" aria-hidden="true" />
        {value >= 80 && (
          <span className="j-charge-sparkles" aria-hidden="true">
            {Array.from({ length: value >= 95 ? 18 : 12 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    '--spark-x': `${7 + ((i * 29) % 85)}%`,
                    '--spark-y': `${25 + ((i * 17) % 60)}%`,
                    '--spark-delay': `${-(i * 0.37)}s`,
                    '--spark-duration': `${1.8 + (i % 5) * 0.32}s`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
        <span className="j-charge-reflection" />
        <span className="j-charge-meniscus" />
        <svg className="j-charge-bolt" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m13 2-8 12h7l-1 8 8-12h-7l1-8Z" />
        </svg>
        <span className="j-charge-particles" key={burst} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <i className="j-charge-cap" aria-hidden="true" />
      {value >= 100 && (
        <span className="j-charge-radiance" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => {
            const angle = (i / 14) * Math.PI * 2;
            return (
              <i
                key={i}
                style={
                  {
                    '--mote-x': `${50 + Math.cos(angle) * 45}%`,
                    '--mote-y': `${50 + Math.sin(angle) * 38}%`,
                    '--mote-dx': `${Math.cos(angle) * (16 + (i % 3) * 7)}px`,
                    '--mote-dy': `${Math.sin(angle) * (22 + (i % 4) * 6)}px`,
                    '--mote-delay': `${-i * 0.29}s`,
                    '--mote-duration': `${2.1 + (i % 4) * 0.25}s`,
                  } as CSSProperties
                }
              />
            );
          })}
        </span>
      )}
    </div>
  );
}
