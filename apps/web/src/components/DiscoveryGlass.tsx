import { useId } from 'react';
import { Icon } from './Icon';

export function DiscoveryGlass() {
  const leafFill = useId();
  return (
    <>
      <span className="lens lens-back" />
      <span className="lens lens-front">
        <svg
          width="54"
          height="54"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <defs>
            <linearGradient id={leafFill} x1="0" y1="0" x2="1" y2="1">
              <stop
                className="leaf-tint leaf-tint-light"
                stopColor="#e8ffd2"
                stopOpacity=".12"
              />
              <stop
                className="leaf-tint leaf-tint-green"
                offset=".52"
                stopColor="#70dfaa"
                stopOpacity=".08"
              />
              <stop
                className="leaf-tint leaf-tint-deep"
                offset="1"
                stopColor="#27a98b"
                stopOpacity=".06"
              />
            </linearGradient>
          </defs>
          <path
            d="M5 19C-1 7 11 3 21 3c0 11-6 20-16 16Z"
            fill={'url(#' + leafFill + ')'}
          />
          <path d="M5 19L16 8" />
        </svg>
      </span>
      <span className="glass-spark">
        <Icon name="spark" size={24} />
      </span>
      <span className="found-extra-spark found-extra-spark-one">
        <Icon name="spark" size={27} />
      </span>
      <span className="found-extra-spark found-extra-spark-two">
        <Icon name="spark" size={21} />
      </span>
    </>
  );
}
