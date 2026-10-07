import { useId } from 'react';

export function OriginIllustration() {
  const id = 'origin-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      className="pocket-location-art"
      viewBox="0 0 148 132"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={id}
          x1="30"
          y1="23"
          x2="117"
          y2="114"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="white" stopOpacity=".78" />
          <stop offset="1" stopColor="#c6fbe8" stopOpacity=".28" />
        </linearGradient>
        <linearGradient
          id={id + '-pin'}
          x1="67"
          y1="38"
          x2="87"
          y2="77"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#b3f4d7" stopOpacity=".95" />
          <stop offset="1" stopColor="#64b4b1" stopOpacity=".75" />
        </linearGradient>
      </defs>
      <path
        className="location-back"
        d="M35 31q0-9 9-9h67q8 0 8 8v66q0 8-8 8H44q-9 0-9-9Z"
        fill="#d7fff2"
        fillOpacity=".16"
        stroke="white"
        strokeOpacity=".7"
      />
      <g className="location-map">
        <path
          d="M24 35q0-9 9-9h68q9 0 9 9v68q0 9-9 9H33q-9 0-9-9Z"
          fill={`url(#${id})`}
          stroke="white"
          strokeWidth="1.4"
        />
        <path d="M49 27v84m34-84v84" stroke="white" strokeOpacity=".48" />
        <path
          d="M25 89c16-28 31-3 48-25s22-22 37-14"
          stroke="#8ecbbb"
          strokeOpacity=".42"
          strokeWidth="10"
        />
        <path
          d="M28 88c17-28 30-3 46-24s21-21 32-15"
          stroke="white"
          strokeOpacity=".75"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="m31 40 9-3m48 61 11-4"
          stroke="white"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
      <ellipse
        className="location-shadow"
        cx="73"
        cy="85"
        rx="14"
        ry="4"
        fill="#4e9b99"
        opacity=".15"
      />
      <g className="location-pin">
        <path
          d="M73 36c-11 0-18 8-18 18 0 13 18 28 18 28s18-15 18-28c0-10-7-18-18-18Z"
          fill={`url(#${id}-pin)`}
          stroke="#effff8"
          strokeWidth="1.7"
        />
        <circle
          cx="73"
          cy="54"
          r="6"
          fill="#eefff7"
          fillOpacity=".8"
          stroke="#539b99"
          strokeOpacity=".55"
        />
        <path
          d="M62 49q2-6 8-7"
          stroke="white"
          strokeOpacity=".8"
          strokeLinecap="round"
        />
      </g>
      <path
        className="location-spark"
        d="M122 68q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8Z"
        fill="white"
        fillOpacity=".8"
      />
    </svg>
  );
}
