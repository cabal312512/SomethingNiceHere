import type { Kind } from '@snh/contracts';
import { Icon } from './Icon';
import { DiscoveryGlass } from './DiscoveryGlass';
import { ClockOrbit } from './ClockOrbit';

// Decorative pieces move independently, leaving the title on the pixel grid.
export function CornerMotif({ kind }: { kind: Kind }) {
  if (kind === 'borrow')
    return (
      <div className="clock-motif" aria-hidden="true">
        <div className="clock-rim" />
        <svg className="clock-engraving" viewBox="0 0 200 200" fill="none">
          {Array.from({ length: 60 }, (_, i) => (
            <path
              key={i}
              d={i % 5 === 0 ? 'M100 15v6' : 'M100 16v2.5'}
              opacity={i % 5 === 0 ? 0.9 : 0.38}
              transform={`rotate(${i * 6} 100 100)`}
            />
          ))}
        </svg>
        <div className="clock-face">
          <span>10</span>
          <small>min</small>
        </div>
        <ClockOrbit />
      </div>
    );
  if (kind === 'found')
    return (
      <div className="discovery-motif" aria-hidden="true">
        <DiscoveryGlass />
      </div>
    );
  if (kind === 'patch')
    return (
      <div className="patch-motif" aria-hidden="true">
        <span className="patch-layer" />
        <span className="patch-front">
          <Icon name="plus" size={54} />
          <span className="patch-inlay" />
        </span>
      </div>
    );
  return (
    <div className="mail-motif" aria-hidden="true">
      <span className="mail-back" />
      <span className="mail-note">
        <i />
        <i />
        <i />
      </span>
      <span className="mail-front">
        <Icon name="letter" size={69} />
        <span className="mail-stamp">
          <Icon name="leaf" size={12} />
        </span>
      </span>
      <span className="mail-postmark">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}
