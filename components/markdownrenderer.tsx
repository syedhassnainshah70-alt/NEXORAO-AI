import React from 'react';

interface NexoraoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const NexoraoLogo: React.FC<NexoraoLogoProps> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 48 : 34;

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="nexorao-ring" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#67E8F9" />
          </linearGradient>
          <linearGradient id="nexorao-core" x1="14" y1="12" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <radialGradient id="nexorao-bg" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#13254B" />
            <stop offset="100%" stopColor="#070D1D" />
          </radialGradient>
        </defs>

        {/* Rounded dark-navy core container */}
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="13"
          fill="url(#nexorao-bg)"
          stroke="url(#nexorao-ring)"
          strokeWidth="1.75"
        />

        {/* Orbital precision arc */}
        <path
          d="M11 24C11 16.8203 16.8203 11 24 11C28.4 11 32.3 13.18 34.65 16.52"
          stroke="#22D3EE"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M37 24C37 31.1797 31.1797 37 24 37C19.6 37 15.7 34.82 13.35 31.48"
          stroke="#3B82F6"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Stylized geometric N monogram */}
        <path
          d="M15.5 33V15.5L32.5 32.5V15"
          stroke="url(#nexorao-core)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Central crystalline node */}
        <circle cx="24" cy="24" r="2.6" fill="#E0F2FE" />
      </svg>

      {showWordmark && (
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span
            className={`font-display font-bold tracking-tight text-white ${
              size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-[17px]'
            }`}
          >
            NEXORAO
          </span>
          <span
            className={`font-display font-semibold tracking-wider text-cyan-400 ${
              size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-base' : 'text-xs'
            }`}
          >
            AI
          </span>
        </div>
      )}
    </div>
  );
};
