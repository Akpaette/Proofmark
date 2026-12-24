import React from 'react';

interface ProofmarkLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  inverted?: boolean;
}

export const ProofmarkLogo: React.FC<ProofmarkLogoProps> = ({
  size = 'md',
  showTagline = false,
  inverted = false,
}) => {
  const iconSizes = { sm: 24, md: 32, lg: 44 };
  const textSizes = { sm: 'text-base', md: 'text-xl', lg: 'text-2xl' };

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg width={iconSizes[size]} height={iconSizes[size]} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M18 3L30 8.2V17.4C30 25.1 24.9 31.6 18 33.5C11.1 31.6 6 25.1 6 17.4V8.2L18 3Z"
          fill={inverted ? '#FFFFFF' : '#0B57D0'}
        />
        <path
          d="M13.2 18.2L16.5 21.5L23.2 14.8"
          stroke={inverted ? '#0B57D0' : '#FFFFFF'}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <span className={`block font-bold tracking-tight ${textSizes[size]} ${inverted ? 'text-white' : 'text-surface-ink'}`}>
          Proofmark
        </span>
        {showTagline && (
          <span className={`block text-xs ${inverted ? 'text-white/80' : 'text-surface-muted'}`}>
            Every Purchase. Properly Documented.
          </span>
        )}
      </div>
    </div>
  );
};
