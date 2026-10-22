import { useId } from 'react';
import './loading-state.css';

export type LoadingKind =
  'sky' | 'story' | 'canvas' | 'journal' | 'pocket' | 'game' | 'garden';
/** One light, self-contained SVG language for page, card and inline waits. No timers or fake progress. */
export function LoadingMark({ kind = 'sky' }: { kind?: LoadingKind }) {
  const id = 'opening-' + useId().replaceAll(':', '');
  return (
    <svg
      className={`loading-mark loading-mark-${kind}`}
      viewBox="0 0 180 140"
      fill="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id={`${id}-aura`}>
          <stop stopColor="#d9fff5" stopOpacity=".8" />
          <stop offset="1" stopColor="#c7fff5" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-glass`} x2=".7" y2="1">
          <stop stopColor="#fff" stopOpacity=".9" />
          <stop offset="1" stopColor="#d6f8f4" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id={`${id}-marble`} cx=".3" cy=".25" r=".8">
          <stop stopColor="#f6fffc" />
          <stop offset=".35" stopColor="#b8ede3" />
          <stop offset="1" stopColor="#83cabe" />
        </radialGradient>
        <linearGradient id={`${id}-paper`} x2=".4" y2="1">
          <stop stopColor="#fff9db" />
          <stop offset="1" stopColor="#dcefe7" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="74" rx="82" ry="64" fill={`url(#${id}-aura)`} />
      <ellipse
        className="loading-ground"
        cx="90"
        cy="119"
        rx="35"
        ry="3.5"
        fill="#4c94a5"
        opacity=".12"
      />
      <g className="loading-orbit" stroke="#eafff4" strokeWidth="1.1">
        <ellipse
          cx="90"
          cy="70"
          rx="70"
          ry="34"
          transform="rotate(-18 90 70)"
          strokeDasharray="3 7"
          opacity=".8"
        />
        <circle cx="26" cy="80" r="3" fill="#f8e7af" />
        <path
          d="m149 45 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z"
          fill="#e1c5f4"
          stroke="#fcf3ff"
        />
      </g>
      <g className="loading-cargo" stroke="#f4fff8" strokeWidth="1.8">
        {kind === 'story' || kind === 'journal' ? (
          <>
            <path
              d="M89 48q-20-13-43-4v58q24-7 43 5 18-12 45-5V44q-26-9-45 4Z"
              fill={`url(#${id}-glass)`}
            />
            <path
              d="M90 49v57M55 54l24 7m-24 5 24 6m-24 6 19 5m27-21 23-7m-23 19 23-7m-23 19 17-5"
              stroke="#6ca4ad"
              strokeWidth="1.3"
              opacity=".75"
            />
            <path
              className="loading-page"
              d="M90 49q17-13 36-12v57q-22 0-36 13Z"
              fill={`url(#${id}-paper)`}
            />
            <path d="M112 42v24l6-5 6 3V38" fill="#accfc7" stroke="#e5fff0" />
          </>
        ) : kind === 'pocket' ? (
          <>
            <path
              d="M52 54q38 8 76 0l-3 41q-33 30-69 0Z"
              fill={`url(#${id}-glass)`}
            />
            <path d="M52 54q38-20 76 0-38 20-76 0Z" fill="#dcf8ee" />
            <g className="loading-ticket">
              <path
                d="m67 27 43 4-5 38-43-4 2-14q8 0 1-7Z"
                fill={`url(#${id}-paper)`}
              />
              <path
                d="m77 38 20 2m-21 7 15 1m-16 7 20 2"
                stroke="#8bb9b5"
                strokeWidth="1.4"
              />
            </g>
            <path
              d="M74 84q16 12 32 0M70 87q19 17 40 0"
              stroke="#82b4b5"
              strokeWidth="1.4"
            />
          </>
        ) : kind === 'canvas' ? (
          <>
            <rect
              x="48"
              y="41"
              width="83"
              height="65"
              rx="13"
              fill={`url(#${id}-glass)`}
            />
            <path
              className="loading-ink"
              d="M62 87q9-26 20-7t23-8"
              stroke="#80cdbb"
              strokeWidth="4"
            />
            <g className="loading-pencil">
              <path d="m108 32 11 6-32 52-12 7 1-14Z" fill="#ecd5a7" />
              <path d="m108 32 11 6-7 11-11-6Z" fill="#9bd4cf" />
              <path d="m75 97 2-10 7 5Z" fill="#6b9ba3" />
            </g>
          </>
        ) : kind === 'game' ? (
          <>
            <g className="loading-block-one">
              <circle cx="69" cy="80" r="24" fill={`url(#${id}-marble)`} />
              <path
                d="M52 73q2-12 15-13m-10 9 3-3"
                stroke="#fff"
                strokeWidth="2.3"
              />
              <path
                d="M51 90q17 12 34-1"
                stroke="#b4e8da"
                strokeWidth="1.3"
                opacity=".7"
              />
            </g>
            <g className="loading-block-two">
              <path
                d="M108 38q8-5 14 2l13 20q5 10-7 14l-29 4q-12 0-7-12Z"
                fill="#e8d5ed"
              />
              <path
                d="m109 45-9 20q13 3 25-2"
                stroke="#fff3ff"
                strokeWidth="1.6"
              />
            </g>
            <path d="M101 98q12-4 26 0l-2 9q-12 4-25 0Z" fill="#f5dfad" />
            <path d="M104 99h19" stroke="#fff5da" />
          </>
        ) : (
          <>
            <rect
              x="51"
              y="42"
              width="79"
              height="65"
              rx="17"
              fill={`url(#${id}-glass)`}
            />
            <path d="M57 54h67" stroke="#d8eee7" />
            <circle cx="61" cy="49" r="1.2" fill="#8bbeb4" />
            <circle cx="67" cy="49" r="1.2" fill="#e4ce9e" />
            <g className="loading-sprig">
              <path
                d="M90 93V74m0 8Q65 84 69 63q21 0 21 19m0-4q2-22 22-23-1 22-22 23"
                fill="#a0dccc"
                stroke="#e5fff2"
              />
              <path d="m74 69 16 13 16-20" stroke="#68b4a5" strokeWidth="1.2" />
            </g>
          </>
        )}
      </g>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <g
          key={n}
          className={`loading-mote loading-mote-${n}`}
          transform={`translate(${[33, 145, 43, 134, 77, 111][n]} ${[39, 94, 112, 25, 19, 119][n]})`}
        >
          {n % 2 ? (
            <path
              d="M0-3 1-1 3 0 1 1 0 3-1 1-3 0-1-1Z"
              fill={n % 3 ? '#f1dcab' : '#cfb5ed'}
            />
          ) : (
            <circle r="1.8" fill="#dcfff0" />
          )}
        </g>
      ))}
    </svg>
  );
}
export function LoadingState({
  label,
  kind = 'sky',
  inline = false,
  compact = false,
  className = '',
}: {
  label: string;
  kind?: LoadingKind;
  inline?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag
      className={`loading-state${inline ? ' loading-inline' : ''}${compact ? ' loading-compact' : ''}${className ? ` ${className}` : ''}`}
      role="status"
    >
      {inline ? (
        <svg
          className="loading-inline-mark"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeOpacity=".18"
            strokeWidth="1.4"
          />
          <g className="loading-inline-orbit">
            <path
              d="M4.2 7.5a9 9 0 0 1 14.2-2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle
              cx="19.8"
              cy="16.5"
              r="1.7"
              fill="#e4c77d"
              stroke="#fff8df"
              strokeWidth=".6"
            />
          </g>
          <path
            d="m12 7.8 1.1 3.1 3.1 1.1-3.1 1.1-1.1 3.1-1.1-3.1-3.1-1.1 3.1-1.1Z"
            fill="currentColor"
            opacity=".7"
          />
        </svg>
      ) : (
        <LoadingMark kind={kind} />
      )}
      {label && (
        <span className="loading-caption">
          <span className="loading-label">{label.replace(/[.…]+$/u, '')}</span>
          <span className="loading-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </span>
      )}
    </Tag>
  );
}
