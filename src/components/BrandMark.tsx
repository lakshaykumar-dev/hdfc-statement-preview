import React from "react";

export function BrandMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brand-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b3e29" />
          <stop offset="100%" stopColor="#051d14" />
        </linearGradient>
        <linearGradient id="brand-pocket" x1="12" y1="24" x2="52" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#89e0ab" />
          <stop offset="55%" stopColor="#38bd82" />
          <stop offset="100%" stopColor="#189b64" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#brand-bg)" />
      <rect x="35" y="17" width="15" height="10" rx="3" fill="#20a770" />
      <rect x="12" y="21" width="40" height="28" rx="6.5" fill="#168658" />
      <g transform="rotate(-4 30 24)">
        <rect x="17" y="14.5" width="23" height="15" rx="3" fill="#f7f4eb" />
        <rect x="20.5" y="17.8" width="6.5" height="2" rx="1" fill="#d92d3a" />
        <rect x="28.5" y="17.8" width="8.5" height="2" rx="1" fill="#0a7d46" />
      </g>
      <rect
        x="12"
        y="23.5"
        width="40"
        height="27.5"
        rx="6.5"
        fill="url(#brand-pocket)"
        stroke="#b6f4ce"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      <g stroke="#062317" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1="26.5" y1="30.5" x2="37.5" y2="30.5" />
        <line x1="26.5" y1="34.8" x2="37.5" y2="34.8" />
        <path d="M29.8 30.5 C34.8 30.5 34.8 38.8 29.2 38.8 L26.8 38.8 L34.8 45.2" />
      </g>
    </svg>
  );
}
