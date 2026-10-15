import { useId } from 'react';
import { Icon } from '../../components/Icon';
import './canvas-entry.css';

/** An illustrated invitation, independent of the contents of the public canvas. */
export function CanvasEntry({
  title,
  onOpen,
}: {
  title: string;
  onOpen: () => void;
}) {
  const id = 'canvas-entry-' + useId().replaceAll(':', '');
  return (
    <section
      className="plaza-card plaza-canvas canvas-entry"
      aria-labelledby={id}
    >
      <button
        className="canvas-entry-open"
        aria-labelledby={id}
        onClick={onOpen}
      />
      <div className="canvas-entry-heading">
        <h2 id={id}>{title}</h2>
        <span className="canvas-entry-arrow" aria-hidden="true">
          <Icon name="arrow" size={17} />
        </span>
      </div>
      <div className="canvas-entry-scene" aria-hidden="true">
        <svg className="canvas-entry-art" viewBox="0 0 300 156" fill="none">
          <defs>
            <linearGradient
              id={`${id}-paper`}
              x1="0"
              y1="0"
              x2="69"
              y2="80"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#fff7d9" stopOpacity=".94" />
              <stop offset="1" stopColor="#f2e5b8" stopOpacity=".76" />
            </linearGradient>
            <linearGradient
              id={`${id}-handle`}
              x1="-3"
              y1="-84"
              x2="12"
              y2="-29"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#d9f3dc" />
              <stop offset=".45" stopColor="#93d2c0" />
              <stop offset="1" stopColor="#61b6b0" />
            </linearGradient>
            <linearGradient
              id={`${id}-leaf`}
              x1="0"
              y1="2"
              x2="35"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#e1efb4" />
              <stop offset="1" stopColor="#8fc5a3" />
            </linearGradient>
            <linearGradient
              id={`${id}-paint`}
              x1="49"
              y1="108"
              x2="214"
              y2="82"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#55bbc8" />
              <stop offset=".38" stopColor="#79d8d1" />
              <stop offset=".73" stopColor="#89b6e1" />
              <stop offset="1" stopColor="#b3a4e2" />
            </linearGradient>
          </defs>
          <path
            className="canvas-entry-orbit"
            d="M32 102c-17 33 95 44 151 21s93-29 78-49"
            stroke="#e6fff2"
            strokeOpacity=".45"
            strokeDasharray="1 7"
            strokeLinecap="round"
          />
          <g className="canvas-entry-water" transform="translate(247 32)">
            <path
              d="m4 8 2 26c1 7 20 7 21 0l2-26"
              fill="#c6f3eb"
              fillOpacity=".44"
              stroke="#e7fff5"
              strokeWidth="1.1"
            />
            <ellipse
              cx="16.5"
              cy="8"
              rx="12.5"
              ry="4.3"
              fill="#ceede8"
              fillOpacity=".52"
              stroke="#edfff8"
            />
            <path
              d="m12 17-4-20m12 20 5-17"
              stroke="#e5ce9f"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="m12 17-4-20m12 20 5-17"
              stroke="#fff2ce"
              strokeWidth=".7"
              strokeLinecap="round"
            />
            <path
              d="M6 23c5-3 16-3 22-1l-1 12c-1 5-20 5-21 0V23Z"
              fill="#7bc9c8"
              fillOpacity=".68"
            />
            <ellipse
              className="canvas-entry-water-ring"
              cx="17"
              cy="23"
              rx="10"
              ry="2.8"
              stroke="#ecfff3"
              strokeWidth=".9"
            />
            <path
              d="m10 12 1 17"
              stroke="#f2fffa"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M13 34c4 2 7 1 9 0"
              stroke="#c2eee1"
              strokeWidth=".7"
              strokeLinecap="round"
            />
          </g>
          <g transform="translate(44 31) rotate(-12 34 41)">
            <g className="canvas-entry-note">
              <path
                d="m3 5 57-2 9 13v61a4 4 0 0 1-4 4L5 79a4 4 0 0 1-4-4V9a4 4 0 0 1 2-4Z"
                fill="#4b918f"
                fillOpacity=".1"
                transform="translate(1 3)"
              />
              <path
                d="M4 1h51l13 14v59a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z"
                fill={`url(#${id}-paper)`}
                stroke="#fffbe5"
                strokeWidth="1.2"
              />
              <path
                d="M55 1v11a3 3 0 0 0 3 3h10"
                fill="#eacb92"
                fillOpacity=".7"
                stroke="#fff6d6"
              />
              <path
                d="m16-3 29 1-2 11-30-1 3-11Z"
                fill="#efcf7b"
                fillOpacity=".83"
              />
              <path
                d="m20 0-1 5m6-5-1 6m6-5-1 6m6-5-1 5"
                stroke="#fff4c2"
                strokeWidth=".9"
              />
              <path
                d="M14 27h29m-29 8h20"
                stroke="#9eae8c"
                strokeOpacity=".7"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="m32 47 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"
                fill="#e5bd65"
                stroke="#fdf3c3"
                strokeWidth=".8"
              />
              <path
                d="m49 58 3 3m-40-9 3-2"
                stroke="#a0c9b6"
                strokeLinecap="round"
              />
            </g>
          </g>
          <path
            d="M49 117c12-20 21-22 33-12"
            stroke="#ffe3a1"
            strokeOpacity=".85"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M52 109c30-43 55 35 84-3s43-41 76-23"
            stroke="#e6fff4"
            strokeOpacity=".3"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            className="canvas-entry-paint"
            pathLength="1"
            d="M52 109c30-43 55 35 84-3s43-41 76-23"
            stroke={`url(#${id}-paint)`}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            className="canvas-entry-paint-edge"
            pathLength="1"
            d="M52 107c30-43 55 35 84-3s43-41 76-23"
            stroke="#e9fff6"
            strokeOpacity=".62"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <g transform="translate(235 101) rotate(8)">
            <g className="canvas-entry-leaf">
              <path
                d="M0 29C-3 9 10-3 35 1c0 20-12 31-35 28Z"
                fill={`url(#${id}-leaf)`}
                stroke="#dff7d0"
                strokeWidth=".9"
              />
              <path
                d="M-5 34 30 5M5 24 4 14m8 3 1-11m-1 11 12 2m-5-9 9 1"
                stroke="#6aa085"
                strokeOpacity=".8"
                strokeWidth=".8"
                strokeLinecap="round"
              />
              <path
                d="M4 27c-2-13 8-23 26-24"
                stroke="#f5ffe6"
                strokeOpacity=".6"
                strokeWidth=".8"
              />
            </g>
          </g>
          <g className="canvas-entry-pigments">
            <path
              d="M108 131c0-9 15-14 29-12 17 2 31 9 29 17-1 7-18 9-29 6-5-2-4-7-8-8-5-2-8 6-14 4-4-1-7-4-7-7Z"
              fill="#e6d9b6"
              fillOpacity=".9"
              stroke="#fff4d6"
              strokeWidth="1.2"
            />
            <path
              d="M111 129c7-8 22-9 34-4"
              stroke="#fff7db"
              strokeOpacity=".7"
              strokeLinecap="round"
            />
            <ellipse
              cx="117"
              cy="130"
              rx="3"
              ry="2.2"
              fill="#659f99"
              fillOpacity=".65"
              transform="rotate(-20 117 130)"
            />
            <g className="canvas-entry-pigment pigment-one">
              <circle
                cx="123"
                cy="133"
                r="5"
                fill="#ed9f96"
                stroke="#fff0d4"
                strokeWidth="1.2"
              />
              <path d="m121 131 2-1" stroke="#fff2de" strokeLinecap="round" />
            </g>
            <g className="canvas-entry-pigment pigment-two">
              <circle cx="140" cy="136" r="4" fill="#edcd74" stroke="#fff5ce" />
              <path d="m139 134 1-1" stroke="#fff6dc" strokeLinecap="round" />
            </g>
            <g className="canvas-entry-pigment pigment-three">
              <circle
                cx="155"
                cy="132"
                r="3.5"
                fill="#9ed8bd"
                stroke="#f2ffdc"
              />
            </g>
          </g>
          <g
            className="canvas-entry-tube"
            transform="translate(38 134) rotate(-18)"
          >
            <path d="M0 0h25l-3 11H2L0 0Z" fill="#eef2df" stroke="#fff5dc" />
            <path d="M6 0h10l-1 11H7L6 0Z" fill="#dca9c4" />
            <path
              d="M23 2h6v6h-6"
              fill="#a9cebd"
              stroke="#e8ffec"
              strokeWidth=".8"
            />
            <path
              d="M2 2h2m-2 2h2m-1 2h1m5-3h4"
              stroke="#fff6e5"
              strokeWidth=".7"
              strokeLinecap="round"
            />
          </g>
          <g
            className="canvas-entry-spark spark-one"
            stroke="#fff0b7"
            strokeWidth="1.1"
            strokeLinecap="round"
          >
            <path d="M164 37v10m-5-5h10m-8-3 6 6m0-6-6 6" />
          </g>
          <g className="canvas-entry-spark spark-two" fill="#fff2c1">
            <path d="m272 55 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" />
          </g>
          <circle
            className="canvas-entry-spark spark-three"
            cx="26"
            cy="72"
            r="2"
            fill="#f4ffe5"
          />
          <g transform="translate(224 80)" className="canvas-entry-splashes">
            <path
              className="canvas-entry-splash splash-one"
              d="m0-5 3-5"
              stroke="#c6afe8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              className="canvas-entry-splash splash-two"
              d="m7 0 5-1"
              stroke="#a3e3d2"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle
              className="canvas-entry-splash splash-three"
              cx="6"
              cy="8"
              r="2"
              fill="#ffe0a1"
            />
          </g>
          <g className="canvas-entry-brush">
            <g transform="rotate(21)">
              <path
                d="m-3-29 1-49a5 5 0 0 1 10 0l1 49H-3Z"
                fill={`url(#${id}-handle)`}
                stroke="#ecffdf"
                strokeWidth="1.1"
              />
              <path
                d="M1-73 0-37"
                stroke="#f0ffe7"
                strokeOpacity=".7"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <path
                d="M-5-30h16l-1 14H-4l-1-14Z"
                fill="#e3e8d2"
                stroke="#f9ffe8"
                strokeWidth=".9"
              />
              <path d="M-3-25h11m-11 5h10" stroke="#90b9b1" strokeWidth=".8" />
              <path
                d="M-4-16h14c0 10-5 13-10 16-2-6-8-8-4-16Z"
                fill="#be956c"
                stroke="#fff0ce"
                strokeWidth=".8"
              />
              <path
                d="M-4-7C0-4 3-5 6-8 5-3 2-1 0 0c-1-3-3-5-4-7Z"
                fill="#92c6da"
                stroke="#b0e4e3"
                strokeWidth=".7"
              />
              <path
                d="m0-15 1 8m4-7-2 8"
                stroke="#f6d8a4"
                strokeWidth=".7"
                strokeLinecap="round"
              />
              <path
                d="M2-82h2"
                stroke="#e7fff0"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
      </div>
    </section>
  );
}
