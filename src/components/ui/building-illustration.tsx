import { useId } from "react";

/**
 * Residential-building illustration used in the dashboard hero and the
 * sidebar's condominium card — vector so it stays crisp and needs no asset.
 */
export function BuildingIllustration({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const floors = [ 0, 1, 2, 3, 4, 5 ];

  return (
    <svg viewBox="0 0 240 150" className={className} aria-hidden>
      <defs>
        <clipPath id={`${id}-blob`}>
          <path d="M18 34C30 10 70 4 112 6c46 2 92 2 112 22 14 14 16 40 14 70-2 28-4 46-30 50H30C10 148 2 132 2 108 2 78 6 56 18 34Z" />
        </clipPath>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d8e9f2" />
          <stop offset="1" stopColor="#f3f8fb" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7fa9bd" />
          <stop offset="1" stopColor="#3e6577" />
        </linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e3eaee" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${id}-blob)`}>
        <rect width="240" height="150" fill={`url(#${id}-sky)`} />

        {/* Back tower */}
        <rect x="150" y="16" width="62" height="134" fill="#dfe7ec" />
        <rect x="150" y="16" width="62" height="5" fill="#c9d5dc" />
        {floors.map((floor) => (
          <g key={`b-${floor}`}>
            <rect x="156" y={26 + floor * 19} width="22" height="12" rx="1.5" fill={`url(#${id}-glass)`} opacity="0.85" />
            <rect x="184" y={26 + floor * 19} width="22" height="12" rx="1.5" fill={`url(#${id}-glass)`} opacity="0.85" />
          </g>
        ))}

        {/* Main tower */}
        <rect x="74" y="30" width="86" height="120" fill={`url(#${id}-wall)`} />
        <rect x="70" y="26" width="94" height="6" rx="1.5" fill="#cfd9df" />
        {floors.map((floor) => (
          <g key={`m-${floor}`}>
            <rect x="80" y={38 + floor * 18} width="22" height="12" rx="1.5" fill={`url(#${id}-glass)`} />
            <rect x="106" y={38 + floor * 18} width="22" height="12" rx="1.5" fill={`url(#${id}-glass)`} />
            <rect x="132" y={38 + floor * 18} width="22" height="12" rx="1.5" fill={`url(#${id}-glass)`} />
            <rect x="78" y={50 + floor * 18} width="78" height="2" fill="#d5dee3" />
          </g>
        ))}
        <rect x="104" y="128" width="26" height="22" rx="2" fill="#2e5e70" opacity="0.85" />

        {/* Low wing */}
        <rect x="30" y="86" width="48" height="64" fill="#eef3f6" />
        {[ 0, 1, 2 ].map((floor) => (
          <rect key={`l-${floor}`} x="36" y={94 + floor * 17} width="36" height="10" rx="1.5" fill={`url(#${id}-glass)`} opacity="0.9" />
        ))}

        {/* Trees */}
        <ellipse cx="34" cy="110" rx="22" ry="26" fill="#6f9e6a" />
        <ellipse cx="22" cy="122" rx="16" ry="20" fill="#5a8a58" />
        <ellipse cx="208" cy="112" rx="22" ry="28" fill="#6f9e6a" />
        <ellipse cx="224" cy="126" rx="16" ry="20" fill="#5a8a58" />
        <rect x="0" y="140" width="240" height="10" fill="#7fa77a" />
      </g>
    </svg>
  );
}
